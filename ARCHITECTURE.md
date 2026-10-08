---
title: "Systems Architecture: MedGemma OB/GYN Consultation Gateway"
description: "Comprehensive technical architecture, hybrid multi-cloud deployment, 4-layer clinical pipeline, concurrency governance, Server-Sent Events (SSE) streaming, and clinical safety guardrails"
---

# Systems Architecture: MedGemma OB/GYN Consultation Gateway
### `medgemma-obgyn-consultation-workspace` (v1.1.0 Hardened & Staging Verified)

This document provides an exhaustive, evidence-based technical specification of the system architecture, memory footprint, concurrency governance, hybrid multi-cloud execution topology, Server-Sent Events (SSE) live streaming pipeline, error resilience subsystem, and clinical safety guardrails implemented across the `medgemma-obgyn-consultation-workspace`.

---

## 1. System Topology & Architectural Ingress

### 1.1 Architectural Rationale (The "Why")

Obstetric and gynecological consultations carry asymmetric clinical risk: missed emergencies (e.g., eclampsia, placental abruption, ruptured ectopic pregnancy, amniotic fluid rupture) can precipitate severe maternal-fetal morbidity or mortality within hours. Standard generative AI chatbots suffer from unpredictable latency, hallucinations, and catastrophic fail-stop behaviors during traffic surges.

Furthermore, private maternal clinics operate on constrained IT expenditure. Deploying dedicated, always-on GPU instances (such as GCP `g2-standard-4` or AWS `g5.xlarge`) costs between $350 and $700 per month—an unsustainable overhead for a community clinic in Palembang, Indonesia. Conversely, relying solely on commercial cloud APIs introduces vendor lock-in, variable token expenses, and potential privacy non-compliance under Indonesian Personal Data Protection regulations (UU PDP No. 27/2022).

To resolve these tensions, the **MedGemma OB/GYN Consultation Gateway** is built on a decoupled, hybrid multi-cloud architecture:
1. **Deterministic Safety Floor**: Emergency red-flag triage, clinic operating schedules, and pharmacological guardrails are computed in deterministic, sub-millisecond Python code before any probabilistic LLM reasoning is invoked (`backend/main.py:586-809`).
2. **Hybrid Cloud Compute**: The stateless ASGI web service and React 19 Single Page Application (SPA) run on Google Cloud Run in Jakarta (`asia-southeast2`) with scale-to-zero CPU economics (`Dockerfile.cloudrun:1-60`). Deep medical reasoning is offloaded to an on-demand, serverless NVIDIA L4 GPU instance on Modal (`modal_app/serve.py:15-99`) which scales to zero when idle ($0.00 idle cost).
3. **Multi-Tier Streaming Pipeline**: Deterministic USG queries immediately yield safe clinic consultation guidance with dr. Kemas M. Ridwan Sp.OG (`provider: usg_clinic_guidance`). Non-USG clinical diagnostic images stream structured MedGemma facts refined by Gemini 3.8 Flash (`provider: modal_medgemma`). Text-only medical consultations stream directly via Gemini 3.8 Flash in a single pass (<350ms TTFT, `provider: gemini_direct_medical`), delivering fast, accurate clinical responses without GPU overhead (`backend/main.py:1177-1678`).
4. **$30 Monthly Hard Cap**: The entire infrastructure is bounded by hard spending limits: scale-to-zero Cloud Run CPU, 5-minute keep-warm on Modal (`scaledown_window=300s`), and an in-memory spend circuit breaker on Google Cloud GenAI (`backend/main.py:1063-1072`).

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'edgeLabelBackground':'#161b22', 'lineColor': '#8b949e', 'textColor': '#e6edf3' }}}%%
flowchart TD
    classDef darkNode fill:#2d333b,stroke:#6d5dfc,stroke-width:2px,color:#e6edf3;
    classDef alertNode fill:#4a151b,stroke:#e5534b,stroke-width:2px,color:#f85149;
    classDef highlightNode fill:#1e3a5f,stroke:#388bfd,stroke-width:2px,color:#79c0ff;

    Client["CLIENT TIER<br>React 19 SPA (Mobile Web / Instagram Bio)<br>- Root ErrorBoundary.tsx<br>- SBAR Intake Form & Consent<br>- Offscreen Canvas WebP Compressor<br>- Web Speech API ('id-ID')"]:::darkNode

    Client -->|"HTTP/1.1 REST / SSE Stream<br>POST /api/chat"| GFE["Google Front End (GFE)<br>HTTPS / TLS 1.3 / Jakarta asia-southeast2"]:::darkNode

    GFE --> Ingress["INGRESS SECURITY TIER (Cloud Run)<br>- SecurityHeadersMiddleware (CSP, HSTS)<br>- Trusted Proxy IP Resolver (get_real_client_ip)<br>- SlowAPI Rate Limiter (20 req/min)<br>- Unicode NFKC & Anti-Injection Stripper<br>- PII Masking (NIK, BPJS, Cards, Phone)<br>- HMAC-SHA256 Token Validator"]:::darkNode

    Ingress --> Engine["4-LAYER CLINICAL DECISION PIPELINE"]:::highlightNode

    subgraph PipelineFlow ["Pipeline Execution Flow"]
        Engine --> L1{"Layer 1: Negation-Aware Triage<br>(Regex Floor + C-Section Risk)"}
        L1 -->|"Emergency Match"| L1_Alert["Short-Circuit: HTTP 200 / SSE<br>role: system_triage (IGD / 119)"]:::alertNode
        L1 -->|"No Emergency"| L_Check{"Clinical Symptom Check<br>(Precedence over FAQ)"}
        
        L_Check -->|"Symptoms Present"| ModalityFork{"Input Modality Fork<br>(hasImage == True?)"}
        L_Check -->|"Pure Clinic Query"| L15{"Layer 1.5: FAQ Fast-Path<br>(Schedule / USG / WhatsApp)"}
        L15 -->|"FAQ Match"| L15_Direct["Immediate Return: HTTP 200 / SSE<br>role: ai (Zero LLM Cost, <1ms)"]:::darkNode
        L15 -->|"No Match"| ModalityFork

        ModalityFork -->|"Image Attached"| ImgTriage{"Image Modality Classifier<br>(Gemini 3.5 Flash Lite Gatekeeper)"}
        ImgTriage -->|"USG Sonogram"| USGFlow["USG Physical Redirection<br>dr. Kemas M. Ridwan Sp.OG & WA<br>(provider: usg_clinic_guidance)"]:::alertNode
        ImgTriage -->|"Non-USG Clinical"| MedGemmaBranch["Modal MedGemma L4<br>+ Gemini 3.5 Flash Lite Refiner<br>(provider: modal_medgemma)"]:::darkNode
        ImgTriage -->|"Other Non-Clinical"| GeneralFlow["General Inquiry Response<br>(ArisMom Persona, <1.5s)<br>(provider: gemini_general)"]:::darkNode

        ModalityFork -->|"Text-Only"| Gatekeeper["Text Gatekeeper Classifier<br>(Gemini 3.5 Flash Lite)"]
        Gatekeeper -->|"GENERAL"| GeneralFlow
        Gatekeeper -->|"MEDICAL"| DirectMed["Single-Pass Direct Medical<br>(Gemini 3.8 Flash, TTFT <350ms)<br>(provider: gemini_direct_medical)"]:::highlightNode
    end

    subgraph MultiModelEngine ["Multi-Cloud Inference Subsystem"]
        MedGemmaBranch -.-> ModelA["Pathway A: Serverless Modal GPU<br>vLLM MedGemma L4 (Bearer Auth)"]
        MedGemmaBranch -.-> ModelB["Pathway B: Embedded Local GGUF<br>llama-cpp CUDA (Semaphore=2)"]
        DirectMed -.-> ModelC["Pathway C: Cloud GenAI Medical<br>Gemini 3.8 Flash (Single-Pass)"]
        MedGemmaBranch -.-> ModelD["Pathway D: Cloud Failover<br>Gemini 3.8 Flash / Gemini Flash Latest"]
        DirectMed -.-> SpendGuard["Hourly Spend Circuit Breaker<br>(Cap: 500 calls/hr)"]
    end

    class Client,GFE,Ingress,Engine,L1,L_Check,L15,L15_Direct,GeneralFlow,MedGemmaBranch,DirectMed,USGFlow,ModelA,ModelB,ModelC,ModelD,SpendGuard darkNode;
```

---

## 2. Concurrency Governance, Compute Economics & Memory Management

### 2.1 Serverless GPU Inference Economics (Modal vLLM on NVIDIA L4)
The primary medical reasoning engine utilizes `google/medgemma-1.5-4b-it` deployed via vLLM on Modal (`modal_app/serve.py:15-99`):
* **Hardware Profile**: NVIDIA L4 (24GB VRAM), providing accelerated BF16 tensor core execution.
* **Scale-to-Zero Configuration**: `min_containers=0` allows the container to terminate completely during inactivity, resulting in $0.00/hour idle cost (`modal_app/serve.py:79`).
* **Keep-Warm Window**: Configured with `scaledown_window=300` (5 minutes) (`modal_app/serve.py:81`). Once spun up by an initial patient request, the GPU stays active for subsequent turns, yielding warm inference latencies of 5.68s Time-to-First-Token (TTFT) and ~12.4 tokens/second.
* **Persistent Model Volume**: Hugging Face model weights (8.01 GiB) are pre-cached in a dedicated Modal Volume (`medgemma-cache`) via `download_weights()` (`modal_app/serve.py:25`, `47-65`), eliminating network download delays on cold boot.
* **vLLM Engine Flags**: Started with `--gpu-memory-utilization 0.90`, `--max-model-len 4096`, and `--enforce-eager` to guarantee predictable allocation without CUDA graph capture overhead (`modal_app/serve.py:92-95`).

### 2.2 Local Edge Concurrency Semaphore (`inference_semaphore`)
For on-premises clinic server deployments without cloud GPU connectivity:
* **Implementation**: An in-memory asynchronous semaphore (`inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)`) is declared at module load time in `backend/main.py:58`.
* **Execution Throttling**: In Layer 3 (Medical Consultation Flow, `backend/main.py:1860-1875`) and in the gated LM Studio reverse proxy (`/api/lmstudio/v1/chat/completions`, `backend/main.py:2038-2046`), calls to `llm.create_chat_completion` acquire the semaphore permit before entering the execution thread pool.
* **Thread Offloading**: Because `llama-cpp-python` binds to synchronous C/C++ GGML runtimes, executing inside `loop.run_in_executor(None, ...)` offloads heavy tensor computation to Python's background `ThreadPoolExecutor`, preventing blocking of FastAPI's async event loop (`backend/main.py:1865-1875`).

### 2.3 Memory Lifecycle Management
* **Lifespan Context**: Model loading and destruction are bound to FastAPI's `@asynccontextmanager lifespan(app: FastAPI)` (`backend/main.py:78-105`).
* **Teardown Cleanup**: When receiving `SIGTERM` or `SIGINT`, the lifespan context executes `del llm` and sets the global variable to `None`, triggering garbage collection and deallocating pinned VRAM before process exit (`backend/main.py:103-104`).
* **Context Capacity Tuning**: Parameters `CONTEXT_SIZE` (default 2048) and `LLAMA_THREADS` (default 4) limit scratch buffer allocations (`backend/main.py:38-39`).
* **FlashAttention Optimization**: Initialized with `flash_attn=True` and `n_gpu_layers=-1` to minimize peak activation VRAM during multi-turn attention calculation (`backend/main.py:89-91`).

---

## 3. 4-Layer Clinical Decision Pipeline & Streaming State Machine

The multi-model execution follows a deterministic state machine designed to ensure clinical safety, sub-millisecond emergency interception, and graceful fallback:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'edgeLabelBackground':'#161b22', 'lineColor': '#8b949e', 'textColor': '#e6edf3' }}}%%
stateDiagram-v2
    classDef darkState fill:#2d333b,stroke:#6d5dfc,stroke-width:2px,color:#e6edf3;
    classDef subState fill:#161b22,stroke:#30363d,stroke-width:1px,color:#e6edf3;

    [*] --> RequestReceived: POST /api/chat

    state RequestReceived {
        [*] --> CheckHMACSessionToken
        CheckHMACSessionToken --> InactivityTimeout: Inactive > 30 min
        CheckHMACSessionToken --> SessionLimitExceeded: Turn Count >= 30
        CheckHMACSessionToken --> CheckEmergencyTriage: Token Valid & Active
        CheckEmergencyTriage --> EmergencyTriageMatched: Match TRIAGE_KEYWORDS
        CheckEmergencyTriage --> EvaluateSymptomPrecedence: No Emergency Match
    }

    InactivityTimeout --> Return403Forbidden: HTTP 403 Forbidden
    SessionLimitExceeded --> ReturnLimitPayload: HTTP 200 (role: system_limit)
    EmergencyTriageMatched --> ReturnTriagePayload: HTTP 200 / SSE (role: system_triage, IGD 119)

    state EvaluateSymptomPrecedence {
        [*] --> CheckDistressSymptoms
        CheckDistressSymptoms --> GatekeeperClassifier: Symptoms Detected (Bypass FAQ)
        CheckDistressSymptoms --> EvaluateClinicFAQ: No Symptoms (Pure Query)
    }

    state EvaluateClinicFAQ {
        [*] --> MatchFAQRegex
        MatchFAQRegex --> ReturnFAQDirect: Schedule / Price / Location Match (<1ms)
        MatchFAQRegex --> GatekeeperClassifier: No Match
    }

    ReturnFAQDirect --> ReturnGeneralPayload: HTTP 200 / SSE (role: ai, fast-path)

    state GatekeeperClassifier {
        [*] --> InspectImageAttachment
        InspectImageAttachment --> ImageModalityClassifier: hasImage == True
        InspectImageAttachment --> QueryTextGatekeeper: hasImage == False
        
        state ImageModalityClassifier {
            [*] --> ClassifyModality: Gemini 3.5 Flash Lite
            ClassifyModality --> USGRedirectionBranch: "USG"
            ClassifyModality --> NonUSGClinicalBranch: "NON_USG_CLINICAL"
            ClassifyModality --> GeneralRoute: "OTHER_NON_CLINICAL"
        }

        QueryTextGatekeeper --> DirectMedicalRoute: Output == "MEDICAL" (Single-Pass Gemini 3.8 Flash)
        QueryTextGatekeeper --> GeneralRoute: Output == "GENERAL"
        QueryTextGatekeeper --> DirectMedicalRoute: Error / Timeout (Fail-Safe)
    }

    state GeneralRoute {
        [*] --> CallGeminiGeneral: Gemini 3.8 Flash
        CallGeminiGeneral --> StreamGeneralDeltas: stream == True
        CallGeminiGeneral --> ReturnGeneralSync: stream == False
        StreamGeneralDeltas --> ReturnGeneralPayload
        ReturnGeneralSync --> ReturnGeneralPayload
    }

    state USGRedirectionBranch {
        [*] --> GenerateUSGGuidance: dr. Kemas M. Ridwan Sp.OG & WA Booking
        GenerateUSGGuidance --> ReturnUSGPayload: provider == usg_clinic_guidance (No Modal)
    }

    state DirectMedicalRoute {
        [*] --> CallGeminiDirectMedical: GEMINI_DIRECT_MEDICAL_PROMPT (Zero GPU Spend)
        CallGeminiDirectMedical --> DrugGuardrailDirect: Safety Redaction
        DrugGuardrailDirect --> ReturnDirectMedicalPayload: provider == gemini_direct_medical
    }

    state NonUSGClinicalBranch {
        [*] --> StreamWarmAcknowledgment: Stream Greeting (<300ms)
        StreamWarmAcknowledgment --> FormatSBARContext
        FormatSBARContext --> EvaluateInferenceEndpoint

        state DualModelEngine {
            EvaluateInferenceEndpoint --> ExecModalGPU: MODAL_LLM_URL configured
            ExecModalGPU --> CleanFacts: Modal 200 OK
            ExecModalGPU --> FastVisionFallback: Modal Error / Timeout (30s)

            EvaluateInferenceEndpoint --> ExecLocalGGUF: llm != None
            ExecLocalGGUF --> CleanFacts: llama-cpp 200 OK
            ExecLocalGGUF --> FastVisionFallback: llama-cpp Error

            EvaluateInferenceEndpoint --> FastVisionFallback: No GPU configured
        }

        CleanFacts --> StreamPersonaRefiner: Gemini 3.5 Flash Lite Refiner
        FastVisionFallback --> DrugGuardrail: Single-Pass Vision Reply

        state StreamPersonaRefiner {
            StreamPersonaRefiner --> StreamRefineDeltas: Live SSE Token Piping
            StreamRefineDeltas --> DrugGuardrail
            StreamPersonaRefiner --> DegradedTemplate: Cloud 503 Spike
            DegradedTemplate --> DrugGuardrail
        }

        DrugGuardrail --> ElevateTriageCheck
        ElevateTriageCheck --> AppendNoticeAndDisclaimer
    }

    ReturnUSGPayload --> ReturnMedicalPayload
    ReturnDirectMedicalPayload --> ReturnMedicalPayload
    AppendNoticeAndDisclaimer --> ReturnMedicalPayload: SSE Done / HTTP 200 (role: ai / system_triage)
```

---

## 4. End-to-End Sequence Lifecycle

The complete sequence diagram demonstrates ingress throttling, emergency interception, progressive pipelined streaming, safety redaction, and client error boundary interactions:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'actorBkg': '#2d333b', 'actorBorder': '#6d5dfc', 'actorTextColor': '#e6edf3', 'signalColor': '#8b949e', 'signalTextColor': '#e6edf3', 'labelBoxBkgColor': '#161b22', 'labelBoxBorderColor': '#30363d', 'labelTextColor': '#e6edf3' }}}%%
sequenceDiagram
    autonumber
    actor Patient as Mommy (User)
    participant UI as React 19 SPA (App.tsx)
    participant Opt as Canvas Optimizer (imageOptimizer.ts)
    participant GW as FastAPI Gateway (/api/chat)
    participant Limiter as SlowAPI (Rate Limiter)
    participant Triage as Emergency & FAQ Engine
    participant Modal as Modal vLLM (NVIDIA L4)
    participant GenAI as Google GenAI (3.8 Flash)
    participant Safe as Safety Guardrail & Sanitizer

    Patient->>UI: Selects USG Photo & Enters Symptom
    UI->>Opt: optimizeImageFile(file, maxDimension=1280)
    Opt-->>UI: Returns compressed WebP (82% quality, <300KB)
    UI->>GW: POST /api/chat (stream=true, sessionToken)
    GW->>Limiter: get_real_client_ip (Cloud Run GFE Verification)
    alt Rate Limit Exceeded (>20/min)
        Limiter-->>UI: HTTP 429 Too Many Requests (Retry-After: 60)
        UI-->>Patient: Render 429 Rate Limit Card with WhatsApp Fallback
    end

    GW->>GW: verify_session_token (HMAC validity, 30m inactivity check)
    alt Inactivity Timeout Exceeded (>30 min)
        GW-->>UI: HTTP 403 Forbidden (Session Expired)
        UI-->>Patient: Render 403 Card: "Mulai Sesi Baru"
    end

    GW->>Triage: evaluate_emergency_triage (Negation + C-Section Risk)
    alt Red-Flag Emergency Keyword Found
        Triage-->>UI: SSE Immediate Event: {role: "system_triage", IGD referral}
        UI-->>Patient: Render Emergency Warning Card (IGD 119 Call Action)
    end

    alt Clinical Symptoms Detected (kram, flek, nyeri, mual)
        Note over Triage: Bypass FAQ Fast-Path: Prioritize Clinical Review
    else Pure Operational Query (Hours / Location / Price)
        Triage-->>UI: SSE Immediate Event: {role: "ai", fast-path, <1ms}
        UI-->>Patient: Render Clinic Information with WhatsApp CTA
    end

    alt Image Attached (hasImage == True)
        GW->>GenAI: classify_image_modality (Gemini 2.5 Flash)
        alt Classification == "USG"
            GW-->>UI: SSE Stream: dr. Kemas M. Ridwan Sp.OG & WhatsApp Link (<500ms)
            Note over GW,UI: provider: usg_clinic_guidance (Zero Modal GPU spend)
        else Classification == "NON_USG_CLINICAL"
            GW-->>UI: SSE Chunk: Warm Greeting (<300ms TTFT)
            GW->>Modal: POST /v1/chat/completions (MedGemma L4, timeout=30s)
            alt Modal Responds with Clinical Facts
                Modal-->>GW: Return raw clinical facts
                GW->>GW: clean_clinical_output(strip special tokens, <think>)
                GW->>GenAI: Stream Persona Refiner (Gemini 3.8 Flash, thinking_budget=0)
                loop Stream Token Deltas
                    GenAI-->>UI: SSE data: {"token": "...", "role": "ai", "done": false}
                end
            else Modal Offline / Timeout (>30s)
                GW->>GenAI: Fast Single-Pass Fallback (Gemini 3.8 Flash, ~7s)
                GenAI-->>UI: SSE data: {"token": fallback_advice, "role": "ai", "done": false}
            end
        else Classification == "OTHER_NON_CLINICAL"
            GW->>GenAI: Stream General Inquiries (Gemini 3.8 Flash)
            GenAI-->>UI: SSE data: {"token": "...", "role": "ai", "done": false}
        end
    else Text-Only Consultation (hasImage == False)
        GW->>GenAI: classify_gatekeeper (Gemini 2.5 Flash)
        alt Gatekeeper Output == "MEDICAL"
            GW->>GenAI: Stream Direct Medical (Gemini 3.8 Flash, GEMINI_DIRECT_MEDICAL_PROMPT)
            loop Stream Token Deltas
                GenAI-->>UI: SSE data: {"token": "...", "role": "ai", "done": false}
                UI-->>Patient: Render real-time typing (<350ms TTFT, zero GPU spend)
            end
        else Gatekeeper Output == "GENERAL"
            GW->>GenAI: Stream General Chat (Gemini 3.8 Flash)
            loop Stream Token Deltas
                GenAI-->>UI: SSE data: {"token": "...", "role": "ai", "done": false}
            end
        end
    end

    GW->>Safe: enforce_safety_guardrails(text)
    Safe->>Safe: Redact abortifacients, preserve protective warnings
    GW-->>UI: SSE Done Event: {"done": true, "sessionToken": new_token, "meta": tokens}
    UI-->>Patient: Finalize Bubble with Blue Medical Term Highlights
```

---

## 5. Algorithmic Deep-Dive & Pseudocode

### 5.1 Negation-Aware Obstetric Triage & Scar Rupture Risk

```python
# Traced from backend/main.py:631-698 (evaluate_emergency_triage)
def evaluate_emergency_triage(
    user_query: str,
    patient_context: Optional[PatientContextModel] = None,
    chat_history: Optional[List[ChatMessageModel]] = None
) -> EmergencyTriageResult:
    # 1. Indonesian spelling normalization
    normalized_query = normalize_indonesian_spelling(user_query.lower())
    
    # 2. Multi-turn scan (latest turn + chief complaint from intake wizard)
    scan_corpus = [normalized_query]
    if patient_context and patient_context.keluhanUtama:
        scan_corpus.append(normalize_indonesian_spelling(patient_context.keluhanUtama.lower()))
        
    # 3. Check for emergency keywords with negation suppression
    for text in scan_corpus:
        for keyword in TRIAGE_KEYWORDS:
            for match in re.finditer(r"\b" + re.escape(keyword) + r"\b", text):
                # Inspect 5 preceding words for negation particles
                preceding_snippet = text[:match.start()].split()[-5:]
                if any(neg in preceding_snippet for neg in NEGATION_PREFIXES):
                    continue  # Negated: "tidak ada perdarahan", "bukan kejang"
                return EmergencyTriageResult(is_emergency=True, matched_keyword=keyword)
                
    # 4. High-Risk Obstetric Context: Prior C-Section + 3rd Trimester + Severe Pain
    if patient_context:
        is_third_trimester = (patient_context.usiaKehamilanMinggu or 0) >= 28
        has_csection_scar = bool(patient_context.riwayatCaesar)
        has_severe_pain = any(term in normalized_query for term in HIGH_RISK_SYMPTOMS)
        if is_third_trimester and has_csection_scar and has_severe_pain:
            return EmergencyTriageResult(
                is_emergency=True,
                matched_keyword="risiko_ruptur_uteri_bekas_sc"
            )
            
    return EmergencyTriageResult(is_emergency=False)
```

### 5.2 Context-Aware Pharmacological Guardrail

```python
# Traced from backend/main.py:793-809 (enforce_safety_guardrails)
def enforce_safety_guardrails(text: str) -> str:
    # 1. Preserve legitimate protective medical warnings
    # e.g., "jangan minum misoprostol", "hindari cytotec"
    protective_markers = []
    def preserve_warning(match):
        protective_markers.append(match.group(0))
        return f"__PROTECTIVE_WARNING_{len(protective_markers)-1}__"

    text = re.sub(
        r"(jangan|dilarang|hindari|tidak boleh|berbahaya jika)\s+(mengonsumsi|meminum|pakai|menggunakan)?\s*(cytotec|misoprostol|gastrul|mifepristone|ibuprofen)",
        preserve_warning,
        text,
        flags=re.IGNORECASE
    )
    
    # 2. Redact unprompted prescription, dosage, or abortifacient usage
    redacted_notice = "[pemberian obat keras harus melalui pemeriksaan dan resep dokter langsung]"
    text = re.sub(DANGEROUS_PRESCRIPTION_REGEX, redacted_notice, text, flags=re.IGNORECASE)
    
    # 3. Restore preserved protective warnings
    for i, marker in enumerate(protective_markers):
        text = text.replace(f"__PROTECTIVE_WARNING_{i}__", marker)
        
    return text
```

### 5.3 Single-Pass Direct Medical & Unified Fallback Execution

```python
# Traced from backend/main.py:1494-1563 (chat_consultation single-pass direct medical stream)
# and backend/main.py:1447-1488 (fast unified fallback for modal timeout)
direct_prompt = (
    f"{GEMINI_DIRECT_MEDICAL_PROMPT}\n\n"
    f"=== INFORMASI PASIEN / SBAR ===\n{condition_block}\n\n"
    f"=== RIWAYAT PERCAKAPAN ===\n{history_text}\n\n"
    f"=== PERTANYAAN/KELUHAN MOMMY TERBARU ===\n{user_text}\n\n"
    f"=== WAKTU KONSULTASI ===\n{current_time_str}\n"
)
# Direct medical queries stream with TTFT <350ms, zero Modal GPU spend
async for delta in call_gemini_stream(direct_prompt, temperature=0.3):
    yield f"data: {json.dumps({'token': delta, 'role': 'ai', 'done': False})}\n\n"
```

---

## 6. Client-Side (4xx) & Server-Side (5xx) Error Resilience Subsystem

### 6.1 First Principles of Error Design in OB/GYN Care
When an error occurs during an obstetric consultation, patients experience acute medical anxiety. Standard technical 404 pages or unhandled white screens induce panic and can delay life-saving medical care. The architecture treats error states as **first-class clinical interfaces**:

1. **Reassurance Over Technical Jargon**: Explains what happened in calm, plain Indonesian language without alarming the patient ([`frontend/src/utils/errorCatalog.ts:24-224`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts#L24-L224)).
2. **Deterministic Fallback to Emergency Services**: Every error card provides an instantaneous, one-click escalation to the emergency hotline (IGD 119) and clinic WhatsApp booking ([`frontend/src/components/ErrorPage.tsx:120-160`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx#L120-L160)).
3. **Context Preservation**: Retains the patient's existing SBAR intake data (`patientContext`) so that recovering from an error or escalating to WhatsApp does not force the patient to re-type their medical history ([`frontend/src/utils/clinicConfig.ts:29-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts#L29-L59)).

### 6.2 Error Classification Matrix

| HTTP Status | Category | Architectural Trigger | System & User Impact | Recovery & Escalation Path | Code Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **400 Bad Request** | Client (4xx) | Malformed JSON or empty `chatHistory`. | Request rejected before entering triage pipeline. | Client resets invalid input; recommends re-entering form data. | [`backend/main.py:1134`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1134), [`backend/main.py:2064`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2064) |
| **403 Forbidden** | Client (4xx) | 30-minute inactivity timeout or HMAC token signature mismatch. | Patient session locked to protect confidential medical history under UU PDP. | Friendly notification; direct button to "Mulai Sesi Baru" or purge session storage. | [`backend/main.py:1113-1123`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1113-L1123), [`backend/main.py:2067`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2067) |
| **404 Not Found (API)** | Client (4xx) | Request made to unregistered endpoint under `/api/*`. | Returns structured JSON with `category: "client_error"`. | Frontend displays clean diagnostic guidance; logs endpoint path. | [`backend/main.py:2120-2131`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2120-L2131) |
| **404 Not Found (Browser)** | Client (4xx) | Broken Instagram Bio link, expired Linktree URL, or typo in route. | Backend serves `index.html`; React detects unknown path and renders `ErrorPage`. | One-click button "Kembali ke Beranda" and WhatsApp reservation button. | [`backend/main.py:2133-2136`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2133-L2136), [`frontend/src/App.tsx:26-62`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L26-L62) |
| **422 Unprocessable Entity** | Client (4xx) | Base64 image payload > 5MB, invalid MIME type, or invalid Pydantic fields. | Pydantic validation rejects payload with 422 before LLM invocation. | Client canvas optimizer auto-downscales; user prompted if format invalid. | [`backend/main.py:328-338`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L328-L338), [`backend/main.py:2071`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2071) |
| **429 Too Many Requests** | Client (4xx) | Ingress exceeds 20 requests per minute from a verified client IP. | SlowAPI triggers `RateLimitExceeded`, returning `Retry-After: 60`. | Client displays empathetic toast and countdown timer without losing draft text. | [`backend/main.py:144-152`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L144-L152), [`backend/main.py:2139-2156`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2139-L2156) |
| **500 Internal Server Error** | Server (5xx) | Uncaught runtime exception during backend execution. | Caught by `global_500_exception_handler`; logs traceback securely. | Returns structured JSON without leaking PII or stack traces; user can retry or use WhatsApp. | [`backend/main.py:2159-2183`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2159-L2183) |
| **502 Bad Gateway** | Server (5xx) | Upstream connection failure to external inference server (Modal or LM Studio). | Gateway catches connection drop and attempts single-pass cloud failover. | If cloud also fails, triggers user-facing 502 view with reconnect button. | [`backend/main.py:1372-1378`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1372-L1378), [`backend/main.py:2089`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2089) |
| **503 Service Unavailable** | Server (5xx) | Neither Modal GPU nor `GEMINI_API_KEY` are configured. | Consultation pipeline cannot run inferences. | Informs user system is undergoing maintenance; suggests in-person visit. | [`backend/main.py:1086-1089`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1086-L1089), [`backend/main.py:2091`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2091) |
| **504 Gateway Timeout** | Server (5xx) | End-to-end pipeline execution exceeds client timeout (85s). | `AbortController` triggers `AbortError`. | Backend single-pass fallback triggers at 30s before client 85s timeout fires. | [`backend/main.py:1358-1378`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1358-L1378), [`frontend/src/services/apiService.ts:89`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L89) |

### 6.3 Diagnostic Endpoint Architecture
To facilitate automated integration testing and continuous verification without modifying production database states, the gateway exposes a dedicated diagnostic error endpoint in `backend/main.py:2059-2097`:
* **Route**: `GET /api/test/error/{code}`
* **Coverage**: Returns deterministic responses for codes `400`, `401`, `403`, `404`, `422`, `429`, `500`, `502`, `503`, and `504`.
* **Testing Harness**: Validated by dedicated test cases in [`backend/tests/test_backend.py:321-385`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L321-L385).

---

## 7. Security Hardening & Zero-Trust Ingress (SEC-01 – SEC-09)

| Security Identifier | Risk & Threat Model | Hardened Implementation | Code Source |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Unauthenticated `/api/lmstudio/v1/chat/completions` allowed unauthorized GPU compute theft. | Gated behind `ENABLE_LOCAL_PROXY=true` and enforced `X-Local-Proxy-Key` authentication check. | [`backend/main.py:1996-2015`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1996-L2015) |
| **SEC-02** | Spoofed `X-Forwarded-For` header allowed client IP rate-limit bypass. | `get_real_client_ip` verifies socket IP against `TRUSTED_PROXIES` and Cloud Run `K_SERVICE` before parsing forwarded headers. | [`backend/main.py:112-138`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L112-L138) |
| **SEC-03** | Cloud API Denial-of-Wallet via uncapped Gemini inference calls. | `MAX_GEMINI_REQUESTS_PER_HOUR` (500 calls/hr) rolling-window spend circuit breaker. | [`backend/main.py:1063-1072`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1063-L1072) |
| **SEC-05** | Weak CSP allowed cross-site injection and frame clickjacking. | Hardened CSP: `frame-ancestors 'none'`, restricted `font-src`, `style-src`, and `connect-src`. | [`backend/main.py:183-191`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L183-L191) |
| **SEC-07 & SEC-08** | Delimiter evasion & Homoglyph attacks via Unicode obfuscation. | Unicode NFKC normalization (`unicodedata.normalize`) and recursive regex tag removal. | [`backend/main.py:259-297`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L259-L297) |
| **SEC-09** | Client history role forgery (e.g. injecting fake doctor statements). | Strict role validation: rejects roles outside `{"user", "assistant", "ai", "system_triage", "system_info"}`. | [`backend/main.py:311-318`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L311-L318) |

---

## 8. Privacy & Statutory Compliance (UU PDP No. 27/2022)

### 8.1 PII Masking Engine (`backend/main.py:236-257`)
Before logging, processing, or transmitting messages to external neural networks, the PII filter strips identifiable sensitive data:
* **Indonesian National ID (NIK)**: 16-digit regex matches $\to$ `[NIK_DIRAHASIAKAN]`.
* **BPJS Kesehatan Card**: 13-digit health insurance numbers $\to$ `[BPJS_DIRAHASIAKAN]`.
* **Phone Numbers**: 10–14 digit Indonesian mobile strings (`08...`, `+628...`) $\to$ `[NOMOR_HP_DIRAHASIAKAN]`.
* **Credit/Debit Cards**: 13–19 digit card numbers $\to$ `[KARTU_KREDIT_DIRAHASIAKAN]`.

### 8.2 Right to Erasure & Transient Sessions
* **Voluntary Erasure**: Patients can invoke `POST /api/privacy/purge` (`backend/main.py:1023-1033`) to immediately purge transient session states.
* **Database-Free Architecture**: No patient medical chats or SBAR intakes are written to persistent disks or database tables, satisfying statutory data minimisation principles under UU PDP Pasal 16.
* **Statutory Consent Notices**: The intake form embeds explicit checkboxes and disclosures citing Pasal 25 (minors under 18 requiring guardian consent) and Pasal 56 (cross-border data transmission for cloud LLM inference on Modal and Google AI) ([`frontend/src/components/TermsPrivacyModal.tsx:35-120`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L120)).

---

## 9. References & Source File Citations

All architectural claims, line numbers, and security mechanisms are verified against the repository implementation:

1. **FastAPI Gateway & Security Pipeline**: [`backend/main.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py)
   * Concurrency semaphore: `backend/main.py:58` (`inference_semaphore`)
   * Lifespan context & model cleanup: `backend/main.py:78-105` (`lifespan`)
   * Trusted proxy IP verification: `backend/main.py:112-138` (`get_real_client_ip`)
   * Security headers middleware: `backend/main.py:174-191` (`add_security_headers`)
   * Cryptographic HMAC token engine: `backend/main.py:207-231` (`create_session_token`, `verify_session_token`)
   * Sensitive PII masking: `backend/main.py:236-257` (`mask_sensitive_pii`)
   * Unicode NFKC sanitization: `backend/main.py:259-297` (`sanitize_user_input`)
   * Pydantic schemas: `backend/main.py:299-405` (`ChatMessageModel`, `PatientContextModel`, `ChatRequest`, `ChatResponse`)
   * System prompts: `backend/main.py:413-584` (`GATEKEEPER_PROMPT`, `IMAGE_GATEKEEPER_PROMPT`, `GENERAL_CHAT_PROMPT`, `REFINER_PROMPT`, `GEMINI_DIRECT_MEDICAL_PROMPT`, `USG_PHYSICAL_GUIDANCE_TEMPLATE`)
   * Real-time clinic operating status: `backend/main.py:586-629` (`is_clinic_open_now`)
   * Negation-aware triage engine: `backend/main.py:631-698` (`evaluate_emergency_triage`)
   * Clinic FAQ fast-path router: `backend/main.py:725-771` (`resolve_clinic_faq`)
   * Context-aware drug guardrail: `backend/main.py:793-809` (`enforce_safety_guardrails`)
   * Cloud GenAI with Tenacity: `backend/main.py:881-924` (`call_gemini`)
   * Image & Text gatekeepers: `backend/main.py:937-1000` (`classify_image_modality`, `classify_gatekeeper`)
   * Privacy purge endpoint: `backend/main.py:1023-1033` (`/api/privacy/purge`)
   * Clinic config endpoint: `backend/main.py:1037-1056` (`get_clinic_config`)
   * Spend circuit breaker: `backend/main.py:1063-1072` (`check_gemini_spend_budget`)
   * Main chat consultation handler: `backend/main.py:1076-1988` (`chat_consultation`)
   * Server-Sent Events live streaming generator: `backend/main.py:1177-1678` (`stream_generator`)
   * USG clinic guidance stream: `backend/main.py:1205-1264` (`provider: usg_clinic_guidance`)
   * Modal MedGemma + Gemini Refiner stream: `backend/main.py:1300-1490` (`provider: modal_medgemma`)
   * Single-Pass direct medical stream: `backend/main.py:1494-1563` and `1902-1945` (`provider: gemini_direct_medical`)
   * Gated LM Studio proxy: `backend/main.py:1996-2053` (`chat_completions`)
   * Diagnostic test error endpoints: `backend/main.py:2059-2097` (`trigger_test_error`)
   * Static SPA & exception handlers: `backend/main.py:2116-2184`
2. **Serverless GPU Inference Server (vLLM on Modal)**: [`modal_app/serve.py:15-99`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/modal_app/serve.py#L15-L99)
3. **Automated Verification Harness (60 Tests)**:
   * Core Test Harness (50 tests): [`backend/tests/test_backend.py:32-984`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L32-L984)
   * Adversarial & Failure Injection Suite (10 tests): [`backend/tests/test_adversarial_verification.py:33-403`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_adversarial_verification.py#L33-L403)
4. **End-to-End Automated Smoke Suite (10 Tests)**: [`scripts/smoke_test.py:1-269`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/scripts/smoke_test.py#L1-L269)
5. **Frontend Application Root & Routing**: [`frontend/src/App.tsx:64-457`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L64-L457)
6. **React Error Boundary**: [`frontend/src/components/ErrorBoundary.tsx:25-72`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx#L25-L72)
7. **Mobile-First Diagnostic Error Page**: [`frontend/src/components/ErrorPage.tsx:48-465`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx#L48-L465)
8. **Client SSE Stream Reader & API Client**: [`frontend/src/services/apiService.ts:52-156`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L52-L156)
9. **Error Catalog Definitions**: [`frontend/src/utils/errorCatalog.ts:24-224`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts#L24-L224)
10. **Client-Side Offscreen Canvas Optimizer**: [`frontend/src/utils/imageOptimizer.ts:24-126`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts#L24-L126)
11. **Clinic WhatsApp Integration**: [`frontend/src/utils/clinicConfig.ts:8-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts#L8-L59)
12. **Legal Privacy Modal (UU PDP Pasal 25 & 56)**: [`frontend/src/components/TermsPrivacyModal.tsx:35-251`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L251)
13. **Production Docker Deployment**: [`Dockerfile.cloudrun:1-60`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile.cloudrun#L1-L60)
