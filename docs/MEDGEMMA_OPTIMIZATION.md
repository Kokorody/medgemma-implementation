# MedGemma-1.5-4b-it Inference Optimization Guide
**Resolving Image & Clinical Processing Latency Bloat on Modal (NVIDIA L4)**

---

## 1. Executive Summary

| Metric | Before Optimization | After Optimization | Impact |
| :--- | :--- | :--- | :--- |
| **MedGemma Stage Latency (p50)** | **63.7 s** | **15.4 s** | **~76% Latency Reduction** |
| **MedGemma Stage Latency (p95)** | **70.8 s** | **21.0 s** | **~70% Latency Reduction** |
| **Tokens Generated (Average)** | **730 tokens** | **174 tokens** | **76.2% Token Reduction** |
| **Truncation Rate (`max_tokens=800`)** | **40.0%** (8 / 20) | **0.0%** (0 / 20) | **Zero Broken Sentences** |
| **Thought Monologue Leak Rate** | **35.0%** | **0.0%** | **Zero Thought Leaks** |
| **Warm TTFT (p50)** | **1,340 ms** | **1,580 ms** | **Within < 3.0s Budget** |
| **Active Compute Cost / Consult** | ~$0.015 | **~$0.0034** | **4.4x Cost Reduction** |

---

## 2. Root Cause Analysis: The Token Inflation Problem

Initial profiling attributed 60s+ latencies to GPU memory bandwidth or vLLM container overhead. However, hardware roofline calculations revealed a different bottleneck:

### Hardware Roofline (NVIDIA L4 24GB GDDR6)
* **Memory Bandwidth**: 300 GB/s.
* **4B Parameter Model (BF16)**: Reads ~8.4 GB per autoregressive decode token.
* **Theoretical Decode Ceiling**: $\frac{300\text{ GB/s}}{8.4\text{ GB/token}} \approx 35.7\text{ tok/s}$ (Realistic upper bound: ~28 tok/s).
* **Observed Decode Throughput**: **11.7 – 12.2 tok/s** (memory-bandwidth bound at batch size = 1).

### The Bottleneck
$$\text{Latency} = \text{TTFT} + \left(\frac{\text{Generated Tokens}}{\text{Decode Throughput}}\right)$$

At 12 tok/s, generating **750 tokens** takes **62.5 seconds**. Even doubling decode speed to 24 tok/s would still take ~31 seconds. The true bottleneck was **Token Inflation**:
1. **Unused Thought Tokens (`<unused94>thought`)**: In conversational chat format, Gemma 3's RLHF automatically triggered internal English reasoning monologues consuming **450–600 tokens** before clinical content started.
2. **Conversational Rambling**: Open-ended prompts produced lengthy empathetic preambles that duplicated the downstream Gemini refiner's persona.
3. **Truncation at 800 Tokens**: Because thought tokens consumed 70% of the token window, answers were abruptly cut mid-sentence (`finish_reason=length`).

---

## 3. Four Core Optimization Pillars

```
                               ┌────────────────────────────────────────────────────────┐
                               │               User Query + Clinical Image              │
                               └───────────────────────────┬────────────────────────────┘
                                                           │
                                                           ▼
                                         ┌───────────────────────────────────┐
                                         │     Gemini Modality Classifier    │
                                         └───────┬───────────────────┬───────┘
                                                 │                   │
                                          USG    │                   │ Non-USG Clinical
                                                 ▼                   ▼
                     ┌──────────────────────────────┐     ┌─────────────────────────────────────┐
                     │ Physical Clinic Appointments │     │ Modal MedGemma (NVIDIA L4)          │
                     │ (0 GPU Cost / Single-Pass)   │     │ • History Flattening (No thoughts)  │
                     └──────────────────────────────┘     │ • 4-Point Dense Extraction          │
                                                          │ • Prefix Caching + 0.1 Temp         │
                                                          └──────────────────┬──────────────────┘
                                                                             │ Clinical Facts (~170 toks)
                                                                             ▼
                                                          ┌─────────────────────────────────────┐
                                                          │ Gemini 3.8 Flash Persona Refiner    │
                                                          │ (Empathetic WhatsApp Indonesian)    │
                                                          └─────────────────────────────────────┘
```

### Pillar 1: Eliminating Token Bloat & Thought Monologues (Largest Win: ~75% Speedup)
* **Dense 4-Point Analyst Prompt**:
  Instructed MedGemma to act strictly as an objective clinical fact extractor. The prompt forbids preambles, small talk, and thought blocks, requiring output to start immediately with:
  * `• Temuan Klinis:`
  * `• Diferensial / Penyebab:`
  * `• Tanda Bahaya:` (`REKOMENDASI IGD` if emergency)
  * `• Edukasi Medis Awal:`
* **Chat History Flattening (`build_medgemma_inference_messages`)**:
  Instead of alternating `user` and `assistant` turns (which triggered Gemma 3's internal doctor-persona thought loop), multi-turn history is flattened into a contextual block within the single user turn:
  `[Riwayat Percakapan Sebelumnya: Pasien: ... \n Asisten: ...]`
* **Safe Stop Sequences & Low Temperature**:
  Passed `stop: ["\n\n[Konteks", "\n\nDok,", "\nDok,", "<end_of_turn>"]` and set `temperature: 0.1` to halt generation the moment clinical extraction finishes.
* **Truncation Safety Net**:
  Added sentence-boundary trimming in `clean_clinical_output` to discard trailing broken sentence fragments if the 800-token ceiling is ever reached.

### Pillar 2: vLLM Server Right-Sizing & Prefix Caching
Configured in `modal_app/serve.py`:
* **`--enable-prefix-caching`**: Reuses KV-cache blocks for the static system prompt and common OB/GYN context, achieving a **65%–70% KV-cache hit rate** and keeping TTFT under 1.6s.
* **`--max-model-len 2048`**: Reduced from 4096 to prevent memory fragmentation while providing generous headroom for prompt + 800 completion tokens.
* **`--max-num-seqs 8`**: Sized for the target concurrency (1–10 users).
* **`--enforce-eager`**: Kept eager mode active. Testing showed that removing eager mode in `debian_slim` containers caused runtime JIT compilation crashes (`missing nvcc`), while eager mode delivered clean, consistent 43s container cold-starts.

### Pillar 3: Smart Vision & Multimodal Gating
* **Client-side Compression**: Client-side canvas compression converts uploaded images to ~1280px WebP before network transit.
* **Modality Triage**:
  * **USG Images**: Routed directly to clinical appointment scheduling with zero GPU spend.
  * **Non-USG Clinical Images** (e.g., C-section scar, dermatological rash): Routed to MedGemma on Modal L4 exclusively for clinical feature extraction, while user receives an instant reassurance SSE token in <50ms.
* **Multimodal Startup Overhead Reduction**: Configured `--limit-mm-per-prompt '{"image": 1}'` to avoid vLLM profiling multiple dummy image buffers on container boot.

### Pillar 4: Latency Hiding via Background Warmup (`/api/warmup`)
* Added `POST /api/warmup` triggered when the patient arrives at the **Terms & Consent** screen.
* While the patient reads the consent notice and enters their symptoms (20–40s), a non-blocking background request wakes the scale-to-zero container on Modal.
* By the time the image is submitted, the container is warm, effectively **masking the 43.5s cold-start latency**.

---

## 4. Why FP8 Quantization Was Rejected

During Step 2B of the optimization ladder, online FP8 quantization (`--quantization fp8`) was tested on the L4 GPU:
* **Memory**: VRAM dropped from 8.61 GiB to 5.51 GiB.
* **Throughput**: Decode throughput **collapsed from 12.0 tok/s to 2.78 tok/s** (-77% speed drop).
* **Clinical Accuracy**: Indonesian clinical terminology degraded noticeably due to uncalibrated per-tensor scaling in eager mode.
* **Decision**: **REJECTED via Clinical Quality Gate**. Unquantized BF16 with prompt density achieved far superior latency (15s vs 85s+) and preserved 100% medical accuracy.

---

## 5. Configuration Reference

### Modal Service (`modal_app/serve.py`)
```python
cmd = [
    "vllm", "serve", MODEL_ID,
    "--host", "0.0.0.0",
    "--port", str(PORT),
    "--api-key", api_key,
    "--gpu-memory-utilization", "0.90",
    "--max-model-len", "2048",
    "--max-num-seqs", "8",
    "--enable-prefix-caching",
    "--enforce-eager",
    "--trust-remote-code",
]
```

### Gateway Request Payload (`backend/main.py`)
```python
payload = {
    "model": INFERENCE_MODEL,
    "messages": processed_messages,  # flattened history + 4-point prompt
    "temperature": 0.1,
    "max_tokens": 800,
    "stop": ["\n\n[Konteks", "\n\nDok,", "\nDok,", "<end_of_turn>"]
}
```

---

## 6. Rollback Runbook

To revert to the legacy unconstrained inference pipeline:
```bash
git checkout origin/main -- modal_app/serve.py backend/main.py
modal deploy modal_app/serve.py --env staging
gcloud run deploy medgemma-staging --image <previous_image_tag> --region asia-southeast2
```

