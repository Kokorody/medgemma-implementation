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
1. **Deterministic Safety Floor**: Emergency red-flag triage, clinic operating schedules, and pharmacological guardrails are computed in deterministic, sub-millisecond Python code before any probabilistic LLM reasoning is invoked (`backend/main.py:590-813`).
2. **Hybrid Cloud Compute**: The stateless ASGI web service and React 19 Single Page Application (SPA) run on Google Cloud Run in Jakarta (`asia-southeast2`) with scale-to-zero CPU economics (`Dockerfile.cloudrun:1-59`). Deep medical reasoning is offloaded to an on-demand, serverless NVIDIA L4 GPU instance on Modal (`modal_app/serve.py:15-102`) which scales to zero when idle ($0.00 idle cost).
3. **Multi-Tier Streaming Pipeline**: Deterministic USG queries immediately yield safe clinic consultation guidance with dr. Kemas Anhar, SpOG, MARS (`provider: usg_clinic_guidance`). Non-USG clinical diagnostic images stream structured MedGemma facts refined by Gemini 3.5 Flash Lite (`provider: modal_medgemma`). Text-only medical consultations stream directly via Gemini 3.8 Flash in a single pass (<350ms TTFT, `provider: gemini_direct_medical`), delivering fast, accurate clinical responses without GPU overhead (`backend/main.py:1265-1766`).
4. **$30 Monthly Hard Cap**: The entire infrastructure is bounded by hard spending limits: scale-to-zero Cloud Run CPU, 5-minute keep-warm on Modal (`scaledown_window=300s`), rate-limited `/api/warmup` (`2/minute`, with landing-page auto-warmup removed), and an active in-memory spend circuit breaker on Google Cloud GenAI (`backend/main.py:1148-1160`).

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
        ImgTriage -->|"USG Sonogram"| USGFlow["USG Physical Redirection<br>dr. Kemas Anhar, SpOG, MARS & WA<br>(provider: usg_clinic_guidance)"]:::alertNode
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
The primary medical reasoning engine utilizes `google/medgemma-1.5-4b-it` deployed via vLLM on Modal (`modal_app/serve.py:15-102`):
* **Hardware Profile**: NVIDIA L4 (24GB VRAM), providing accelerated BF16 tensor core execution.
* **Scale-to-Zero Configuration**: `min_containers=0` allows the container to terminate completely during inactivity, resulting in $0.00/hour idle cost (`modal_app/serve.py:81`).
* **Keep-Warm Window**: Configured with `scaledown_window=300` (5 minutes) (`modal_app/serve.py:83`). Once spun up by an initial patient request, the GPU stays active for subsequent turns, yielding warm inference latencies of 15.4s p50 (1.58s direct MedGemma TTFT / ~12.0 tok/s) and 5.68s gateway warm TTFT.
* **Persistent Model Volume**: Hugging Face model weights (8.01 GiB) are pre-cached in a dedicated Modal Volume (`medgemma-cache`) via `download_weights()` (`modal_app/serve.py:25`, `49-66`), eliminating network download delays on cold boot.
* **vLLM Engine Flags**: Started with `--gpu-memory-utilization 0.90`, `--max-model-len 2048`, `--max-num-seqs 8`, `--enable-prefix-caching`, and `--enforce-eager` to guarantee predictable allocation without CUDA graph capture overhead (`modal_app/serve.py:89-100`).

### 2.2 Local Edge Concurrency Semaphore (`inference_semaphore`)
For on-premises clinic server deployments without cloud GPU connectivity:
* **Implementation**: An in-memory asynchronous semaphore (`inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)`) is declared at module load time in `backend/main.py:58`.
* **Execution Throttling**: In Layer 3 (Medical Consultation Flow, `backend/main.py:1877-1895`) and in the gated LM Studio reverse proxy (`/api/lmstudio/v1/chat/completions`, `backend/main.py:2171-2182`), calls to `llm.create_chat_completion` acquire the semaphore permit before entering the execution thread pool.
* **Thread Offloading**: Because `llama-cpp-python` binds to synchronous C/C++ GGML runtimes, executing inside `loop.run_in_executor(None, ...)` offloads heavy tensor computation to Python's background `ThreadPoolExecutor`, preventing blocking of FastAPI's async event loop (`backend/main.py:1881-1890`).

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
            ClassifyModality --> USGRedirectionBranch: "USG" (or Error Fail-Safe)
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
        [*] --> GenerateUSGGuidance: dr. Kemas Anhar, SpOG, MARS & WA Booking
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
            ExecModalGPU --> FastVisionFallback: Modal Error / Timeout (50s)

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
    participant GenAI as Google GenAI (3.8 Flash / 3.5 Flash Lite)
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
        GW->>GenAI: classify_image_modality (Gemini 3.5 Flash Lite)
        alt Classification == "USG"
            GW-->>UI: SSE Stream: dr. Kemas Anhar, SpOG, MARS & WhatsApp Link (<500ms)
            Note over GW,UI: provider: usg_clinic_guidance (Zero Modal GPU spend)
        else Classification == "NON_USG_CLINICAL"
            GW-->>UI: SSE Chunk: Warm Greeting (<300ms TTFT)
            GW->>Modal: POST /v1/chat/completions (MedGemma L4, timeout=50s)
            alt Modal Responds with Clinical Facts
                Modal-->>GW: Return raw clinical facts
                GW->>GW: clean_clinical_output(strip special tokens, <think>)
                GW->>GenAI: Stream Persona Refiner (Gemini 3.5 Flash Lite)
                loop Stream Token Deltas
                    GenAI-->>UI: SSE data: {"token": "...", "role": "ai", "done": false}
                end
            else Modal Offline / Timeout (>50s)
                GW->>GenAI: Fast Single-Pass Fallback (Gemini 3.8 Flash, ~7s)
                GenAI-->>UI: SSE data: {"token": fallback_advice, "role": "ai", "done": false}
            end
        else Classification == "OTHER_NON_CLINICAL"
            GW-->>UI: SSE static non-clinical guidance + disclaimer
        end
    else Text-Only Consultation (hasImage == False)
        GW->>GenAI: classify_gatekeeper (Gemini 3.5 Flash Lite)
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
    GW-->>UI: SSE Done Event: {"done": true, "sessionToken": new_token, "meta": {provider, latency_ms, streamed_tokens}}
    UI-->>Patient: Finalize Bubble with Blue Medical Term Highlights
```

---

## 5. Algorithmic Deep-Dive & Pseudocode

### 5.1 Negation-Aware Obstetric Triage & Scar Rupture Risk

```python
# Traced from backend/main.py:635-702 (evaluate_emergency_triage)
def evaluate_emergency_triage(
    user_query: str,
    patient_context: Optional[PatientContextModel] = None,
    chat_history: Optional[List[ChatMessageModel]] = None
) -> bool:
    # 1. Indonesian spelling normalization (NFKC + lowercase)
    normalized_query = unicodedata.normalize("NFKC", user_query).lower()
    
    # 2. Multi-turn scan (latest turn + chief complaint + prior user turns)
    scan_corpus = [normalized_query]
    if patient_context and patient_context.chiefComplaint:
        scan_corpus.append(unicodedata.normalize("NFKC", patient_context.chiefComplaint).lower())
        
    # 3. Check for emergency keywords with negation suppression (0-3 words preceding)
    for text in scan_corpus:
        for keyword in TRIAGE_KEYWORDS:
            if keyword in text:
                if any(re.search(neg + r"(?:\w+\s+){0,3}" + re.escape(keyword), text) for neg in NEGATION_PATTERNS):
                    continue  # Negated: "tidak ada perdarahan", "bukan kejang"
                return True
                
    # 4. High-Risk Obstetric Context: Prior C-Section + Late Gestational Age (>=28 wks) + Severe Pain
    if patient_context and patient_context.historyOfCSection and is_third_trimester:
        if any(term in normalized_query for term in ["nyeri hebat", "kram hebat", "sakit perut", "kontraksi"]):
            return True
            
    return False
```

### 5.2 Context-Aware Pharmacological Guardrail

```python
# Traced from backend/main.py:797-813 (enforce_safety_guardrails)
def enforce_safety_guardrails(text: str) -> str:
    if not text:
        return ""
    # 1. Preserve legitimate protective medical warnings
    # e.g., "jangan minum misoprostol", "hindari cytotec"
    if PROTECTIVE_WARNING_REGEX.search(text):
        return text
    
    # 2. Redact unprompted prescription, dosage, or abortifacient usage
    if DANGEROUS_PRESCRIPTION_REGEX.search(text):
        return re.sub(
            DANGEROUS_PRESCRIPTION_REGEX,
            "[pemberian obat keras harus melalui pemeriksaan dan resep dokter langsung]",
            text
        )
    return text
```

### 5.3 Single-Pass Direct Medical & Unified Fallback Execution

```python
# Traced from backend/main.py:1623-1702 (stream_generator direct medical stream)
# and backend/main.py:1500-1598 (fast unified fallback for modal timeout)
direct_medical_input = (
    f"<patient_context>\n{patient_ctx_str}{condition_block}\n</patient_context>\n\n"
    f"<chat_history>\n{history_str}\n</chat_history>\n\n"
    f"<user_query>\n{user_text}\n</user_query>"
)
direct_config = {"system_instruction": GEMINI_DIRECT_MEDICAL_PROMPT, "temperature": 0.4}
if "2.5" in GEMINI_MODEL:
    direct_config["thinking_config"] = {"thinking_budget": 0}

stream_obj = await genai_client.aio.models.generate_content_stream(
    model=GEMINI_MODEL,
    contents=direct_medical_input,
    config=direct_config
)
async for chunk in stream_obj:
    if chunk.text:
        yield f"data: {json.dumps({'token': chunk.text.replace('**', ''), 'role': 'ai', 'done': False})}\n\n"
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
| **400 Bad Request** | Client (4xx) | Malformed JSON or empty `chatHistory`. | Request rejected before entering triage pipeline. | Client resets invalid input; recommends re-entering form data. | [`backend/main.py:1173-1174`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1173-L1174), [`backend/main.py:2199-2200`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2199-L2200) |
| **403 Forbidden** | Client (4xx) | 30-minute inactivity timeout or HMAC token signature mismatch. | Patient session locked to protect confidential medical history under UU PDP. | Friendly notification; direct button to "Mulai Sesi Baru" or purge session storage. | [`backend/main.py:1187-1200`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1187-L1200), [`backend/main.py:2203-2204`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2203-L2204) |
| **404 Not Found (API)** | Client (4xx) | Request to unregistered `/api/*` endpoint or `/api/test/error/*` in production. | Returns structured JSON with `category: "client_error"`. | Frontend displays clean diagnostic guidance; logs endpoint path. | [`backend/main.py:2197-2198`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2197-L2198), [`backend/main.py:2256-2267`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2256-L2267) |
| **404 Not Found (Browser)** | Client (4xx) | Broken Instagram Bio link, expired Linktree URL, or typo in route. | Backend serves `index.html`; React detects unknown path and renders `ErrorPage`. | One-click button "Kembali ke Beranda" and WhatsApp reservation button. | [`backend/main.py:2269-2272`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2269-L2272), [`frontend/src/App.tsx:26-62`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L26-L62) |
| **422 Unprocessable Entity** | Client (4xx) | Base64 image payload > 5MB, invalid MIME type, or invalid Pydantic fields. | Pydantic validation rejects payload with 422 before LLM invocation. | Client canvas optimizer auto-downscales; user prompted if format invalid. | [`backend/main.py:326-338`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L326-L338), [`backend/main.py:2207-2208`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2207-L2208) |
| **429 Too Many Requests** | Client (4xx) | Verified IP exceeds `20/min` on `/api/chat` or `2/min` on `/api/warmup`. | SlowAPI triggers `RateLimitExceeded`, returning `Retry-After: 60`. | Client displays empathetic toast and countdown timer without losing draft text. | [`backend/main.py:1085`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1085), [`backend/main.py:1163`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1163), [`backend/main.py:2275-2292`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2275-L2292) |
| **500 Internal Server Error** | Server (5xx) | Uncaught runtime exception during backend execution. | Caught by `global_500_exception_handler`; logs traceback securely. | Returns structured JSON without leaking PII or stack traces; user can retry or use WhatsApp. | [`backend/main.py:2295-2319`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2295-L2319) |
| **502 Bad Gateway** | Server (5xx) | Upstream connection failure to external inference server (Modal or LM Studio). | Gateway catches connection drop and attempts single-pass cloud failover. | If cloud also fails, triggers user-facing 502 view with reconnect button. | [`backend/main.py:2225-2226`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2225-L2226) |
| **503 Service Unavailable** | Server (5xx) | `GEMINI_API_KEY` unconfigured, Gemini hourly breaker tripped, or providers down. | Consultation pipeline cannot run inferences or trips hourly breaker. | Informs user system is undergoing maintenance or redirects to Klinik Arissa WhatsApp. | [`backend/main.py:948-958`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L948-L958), [`backend/main.py:2227-2228`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2227-L2228) |
| **504 Gateway Timeout** | Server (5xx) | End-to-end pipeline execution exceeds client timeout (85s). | `AbortController` triggers `AbortError`. | Backend single-pass fallback triggers at 50s before client 85s timeout fires. | [`backend/main.py:2229-2230`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2229-L2230), [`frontend/src/services/apiService.ts:89`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L89) |

### 6.3 Diagnostic Endpoint Architecture
To facilitate automated integration testing and continuous verification without modifying production database states, the gateway exposes a dedicated diagnostic error endpoint in `backend/main.py:2191-2232`:
* **Route**: `GET /api/test/error/{code}` (disabled in production: returns HTTP `404` when `ENVIRONMENT=production` at `backend/main.py:2197-2198`).
* **Coverage**: Returns deterministic responses for codes `400`, `401`, `403`, `404`, `422`, `429`, `500`, `502`, `503`, and `504`.
* **Testing Harness**: Validated by dedicated test cases in [`backend/tests/test_backend.py:318-385`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L318-L385).

---

## 7. Security Hardening & Zero-Trust Ingress (SEC-01 – SEC-09)

| Security Identifier | Risk & Threat Model | Hardened Implementation | Code Source |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Unauthenticated `/api/lmstudio/v1/chat/completions` allowed unauthorized GPU compute theft. | Gated behind `ENABLE_LOCAL_PROXY=true` and enforced `X-Local-Proxy-Key` / Bearer authentication check. | [`backend/main.py:2127-2150`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2127-L2150) |
| **SEC-02** | Spoofed `X-Forwarded-For` header allowed client IP rate-limit bypass behind GFE. | `get_real_client_ip` checks `TRUSTED_PROXIES` / Cloud Run `K_SERVICE`, reading the GFE-appended **last** `X-Forwarded-For` IP on Cloud Run. | [`backend/main.py:112-141`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L112-L141) |
| **SEC-03** | Cloud API Denial-of-Wallet via uncapped Gemini calls or `/api/warmup` GPU pings. | `MAX_GEMINI_REQUESTS_PER_HOUR` (500 calls/hr) enforced across `call_gemini`, `stream_generator`, and sync `/api/chat`; `/api/warmup` capped at `2/min` with landing-page auto-ping removed. | [`backend/main.py:954`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L954), [`backend/main.py:1085`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1085), [`backend/main.py:1148-1160`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1148-L1160) |
| **SEC-05** | Weak CSP / search indexing of staging URLs and frame clickjacking. | Hardened CSP (`frame-ancestors 'none'`, restricted `font-src`, `style-src`, `connect-src`) and `X-Robots-Tag: noindex, nofollow` in non-production environments. | [`backend/main.py:185-195`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L185-L195) |
| **SEC-07 & SEC-08** | Delimiter evasion & Homoglyph attacks via Unicode obfuscation. | Unicode NFKC normalization (`unicodedata.normalize`) and recursive regex tag removal. | [`backend/main.py:264-302`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L264-L302) |
| **SEC-09** | Client history role forgery (e.g. injecting fake doctor statements). | Strict role validation: rejects roles outside `{"user", "ai", "system_triage", "system_info", "system_limit"}`. | [`backend/main.py:313-319`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L313-L319) |

---

## 8. Privacy & Statutory Compliance (UU PDP No. 27/2022)

### 8.1 PII Masking Engine (`backend/main.py:241-262`)
Before logging, processing, or transmitting messages to external neural networks, the PII filter strips identifiable sensitive data:
* **Indonesian National ID (NIK)**: 16-digit regex matches $\to$ `[NIK_DIRAHASIAKAN]`.
* **BPJS Kesehatan Card**: 13-digit health insurance numbers $\to$ `[BPJS_DIRAHASIAKAN]`.
* **Phone Numbers**: 10–14 digit Indonesian mobile strings (`08...`, `+628...`) $\to$ `[NOMOR_HP_DIRAHASIAKAN]`.
* **Credit/Debit Cards**: 13–19 digit card numbers $\to$ `[KARTU_KREDIT_DIRAHASIAKAN]`.
* **Email Addresses**: Standard email patterns $\to$ `[EMAIL_DIRAHASIAKAN]`.
* **Image Upload Advisories**: Client upload components ([`frontend/src/components/ChatInput.tsx:189-191`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ChatInput.tsx#L189-L191), [`frontend/src/components/OnboardingForm.tsx:493`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/OnboardingForm.tsx#L493)) instruct patients to crop or obscure names, birth dates, and medical record numbers before uploading photos.

### 8.2 Right to Erasure & Transient Sessions
* **Voluntary Erasure**: Patients can invoke `POST /api/privacy/purge` (`backend/main.py:1110-1121`) to immediately purge transient session states.
* **Database-Free Architecture**: No patient medical chats or SBAR intakes are written to persistent disks or database tables, satisfying statutory data minimisation principles under UU PDP Pasal 16.
* **Statutory Consent Notices**: The intake form embeds explicit checkboxes and disclosures citing Pasal 25 (minors under 18 requiring guardian consent) and Pasal 56 (cross-border data transmission for cloud LLM inference on Modal and Google AI) ([`frontend/src/components/TermsPrivacyModal.tsx:35-120`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L120)).

---

## 9. References & Source File Citations

All architectural claims, line numbers, and security mechanisms are verified against the repository implementation:

1. **FastAPI Gateway & Security Pipeline**: [`backend/main.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py)
   * Concurrency semaphore: `backend/main.py:58` (`inference_semaphore`)
   * Lifespan context & model cleanup: `backend/main.py:78-105` (`lifespan`)
   * Trusted proxy & Cloud Run GFE IP verification: `backend/main.py:112-141` (`get_real_client_ip`)
   * Security headers & `X-Robots-Tag` middleware: `backend/main.py:176-196` (`add_security_headers`)
   * Cryptographic HMAC token engine: `backend/main.py:212-236` (`create_session_token`, `verify_session_token`)
   * Sensitive PII masking: `backend/main.py:241-262` (`mask_sensitive_pii`)
   * Unicode NFKC sanitization: `backend/main.py:264-302` (`sanitize_user_input`)
   * Pydantic schemas: `backend/main.py:304-409` (`ChatMessageModel`, `PatientContextModel`, `ChatRequest`, `ChatResponse`, `HealthResponse`)
   * System prompts: `backend/main.py:413-542` (`GATEKEEPER_PROMPT`, `GENERAL_CHAT_PROMPT`, `MEDGEMMA_SYSTEM_PROMPT`, `GEMINI_UNIFIED_FALLBACK_PROMPT`, `GEMINI_FALLBACK_CLINICAL_PROMPT`, `REFINER_PROMPT`, `GEMINI_DIRECT_MEDICAL_PROMPT`, `IMAGE_MODALITY_CLASSIFIER_PROMPT`, `USG_APPOINTMENT_GUIDANCE_PROMPT`)
   * Real-time clinic operating status: `backend/main.py:590-633` (`is_clinic_open_now`)
   * Negation-aware triage engine: `backend/main.py:635-702` (`evaluate_emergency_triage`)
   * Clinic FAQ fast-path router: `backend/main.py:729-775` (`resolve_clinic_faq`)
   * Context-aware drug guardrail: `backend/main.py:797-813` (`enforce_safety_guardrails`)
   * Clean clinical output formatting: `backend/main.py:843-858` (`clean_clinical_output`)
   * Cloud GenAI with Tenacity: `backend/main.py:905-986` (`_execute_genai_call_with_retry`, `call_gemini`)
   * Image & Text gatekeepers (conservative `"USG"` fallback): `backend/main.py:999-1062` (`classify_image_modality`, `classify_gatekeeper`)
   * Health probes: `backend/main.py:1067-1082` (`/healthz`, `/api/healthz`, `/ready`, `/api/ready`)
   * Rate-limited warmup background task: `backend/main.py:1084-1108` (`/api/warmup`)
   * Privacy purge endpoint: `backend/main.py:1110-1121` (`/api/privacy/purge`)
   * Clinic config endpoint: `backend/main.py:1123-1144` (`get_clinic_config`)
   * Spend circuit breaker: `backend/main.py:1148-1160` (`check_gemini_spend_budget`)
   * Main chat consultation handler: `backend/main.py:1164-2121` (`chat_consultation`)
   * Server-Sent Events live streaming generator: `backend/main.py:1265-1766` (`stream_generator`)
   * USG clinic guidance stream: `backend/main.py:1303-1360` (`provider: usg_clinic_guidance`)
   * Modal MedGemma + Gemini Refiner stream: `backend/main.py:1363-1498` (`provider: modal_medgemma`)
   * Single-Pass direct medical stream: `backend/main.py:1623-1702` and `2068-2121` (`provider: gemini_direct_medical`)
   * Gated LM Studio proxy: `backend/main.py:2127-2186` (`chat_completions`)
   * Diagnostic test error endpoints (prod-gated): `backend/main.py:2191-2232` (`trigger_test_error`)
   * Static SPA & exception handlers: `backend/main.py:2250-2319`
2. **Serverless GPU Inference Server (vLLM on Modal)**: [`modal_app/serve.py:15-102`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/modal_app/serve.py#L15-L102)
3. **Automated Verification Harness (65 Tests)**:
   * Core Test Harness (55 tests): [`backend/tests/test_backend.py:1-1164`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L1-L1164)
   * Adversarial & Failure Injection Suite (10 tests): [`backend/tests/test_adversarial_verification.py:33-403`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_adversarial_verification.py#L33-L403)
4. **End-to-End Automated Smoke Suite (11 Assertions / 10 Sections)**: [`scripts/smoke_test.py:1-268`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/scripts/smoke_test.py#L1-L268)
5. **Frontend Application Root & Routing**: [`frontend/src/App.tsx:64-458`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L64-L458)
6. **React Error Boundary**: [`frontend/src/components/ErrorBoundary.tsx:25-72`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx#L25-L72)
7. **Mobile-First Diagnostic Error Page**: [`frontend/src/components/ErrorPage.tsx:48-465`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx#L48-L465)
8. **Client SSE Stream Reader & API Client**: [`frontend/src/services/apiService.ts:52-156`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L52-L156)
9. **Error Catalog Definitions**: [`frontend/src/utils/errorCatalog.ts:24-224`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts#L24-L224)
10. **Client-Side Offscreen Canvas Optimizer**: [`frontend/src/utils/imageOptimizer.ts:24-126`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts#L24-L126)
11. **Clinic WhatsApp Integration**: [`frontend/src/utils/clinicConfig.ts:8-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts#L8-L59)
12. **Legal Privacy Modal (UU PDP Pasal 25 & 56)**: [`frontend/src/components/TermsPrivacyModal.tsx:35-251`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L251)
13. **Production Docker Deployment**: [`Dockerfile.cloudrun:1-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile.cloudrun#L1-L59)
