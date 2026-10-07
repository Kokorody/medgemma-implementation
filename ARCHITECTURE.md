---
title: "Systems Architecture: MedGemma OB/GYN Consultation Gateway"
description: "Comprehensive technical architecture, 4-layer clinical pipeline, concurrency governance, multi-model execution pathways, error resilience, and clinical safety guardrails"
---

# Systems Architecture: MedGemma OB/GYN Consultation Gateway
### `medgemma-obgyn-consultation-workspace` (v1.1.0 Hardened)

This document provides an exhaustive, evidence-based technical specification of the system architecture, memory footprint, concurrency governance, multi-model execution pathways, error resilience subsystem, and clinical safety guardrails implemented across the `medgemma-obgyn-consultation-workspace`.

---

## 1. System Topology & Architectural Ingress

### 1.1 Architectural Rationale (The "Why")

Obstetric and gynecological consultations carry asymmetric clinical risk: missed emergencies (e.g., eclampsia, placental abruption, ruptured ectopic pregnancy, amniotic fluid rupture) can precipitate severe maternal-fetal morbidity or mortality within hours. Standard generative AI chatbots suffer from unpredictable latency, hallucinations, and catastrophic fail-stop behaviors during traffic surges.

To eliminate single points of failure, the **MedGemma OB/GYN Consultation Gateway** is built on a decoupled, multi-tiered architecture that separates deterministic emergency triage and rule-based safety mechanisms from probabilistic neural network inference. The system operates as a hybrid platform: an optimized React 19 Single Page Application (SPA) client communicating with an asynchronous Python FastAPI ASGI gateway (`backend/main.py:75`). In production, the FastAPI service directly serves the compiled SPA static assets from `frontend/dist` with custom HTML5 History API fallback routing (`backend/main.py:1287-1320`).

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'edgeLabelBackground':'#161b22', 'lineColor': '#8b949e', 'textColor': '#e6edf3' }}}%%
flowchart TD
    classDef darkNode fill:#2d333b,stroke:#6d5dfc,stroke-width:2px,color:#e6edf3;
    classDef alertNode fill:#4a151b,stroke:#e5534b,stroke-width:2px,color:#f85149;
    classDef highlightNode fill:#1e3a5f,stroke:#388bfd,stroke-width:2px,color:#79c0ff;

    Client["CLIENT LAYER<br>React 19 SPA (Mobile/Desktop Web)<br>- Root ErrorBoundary.tsx<br>- SBAR Intake Form & Consent<br>- Offscreen Canvas WebP Compressor<br>- Web Speech API ('id-ID')"]:::darkNode

    Client -->|"HTTP/1.1 REST (JSON)<br>POST /api/chat"| Ingress["INGRESS SECURITY TIER<br>- SecurityHeadersMiddleware (CSP, HSTS)<br>- Trusted Proxy CIDR Resolver<br>- SlowAPI Rate Limiter (20 req/min)<br>- Unicode NFKC & Anti-Injection<br>- PII Masking (NIK, BPJS, Phone)<br>- HMAC-SHA256 Token Validator"]:::darkNode

    Ingress --> Engine["4-LAYER CLINICAL DECISION PIPELINE"]:::highlightNode

    subgraph PipelineFlow ["Pipeline Execution Flow"]
        Engine --> L1{"Layer 1: Negation-Aware Triage<br>(Regex Floor + C-Section Risk)"}
        L1 -->|"Emergency Match"| L1_Alert["Short-Circuit: HTTP 200<br>role: system_triage (IGD / 119)"]:::alertNode
        L1 -->|"No Emergency"| L_Check{"Clinical Symptom Check<br>(Precedence over FAQ)"}
        
        L_Check -->|"Symptoms Present"| L2["Layer 2: Gatekeeper Classifier<br>(Gemini 2.5 Flash / Multimodal)"]
        L_Check -->|"Pure Clinic Query"| L15{"Layer 1.5: FAQ Fast-Path<br>(Schedule / USG / WhatsApp)"}
        L15 -->|"FAQ Match"| L15_Direct["Immediate Return: HTTP 200<br>role: ai (Zero LLM Cost, <1ms)"]:::darkNode
        L15 -->|"No Match"| L2

        L2 -->|"GENERAL Route"| GeneralFlow["General Chat Handler<br>(ArisMom Persona, <1.5s)"]:::darkNode
        L2 -->|"MEDICAL Route"| L3["Layer 3: Clinical Reasoning Engine<br>(SBAR Context + 40s Budget)"]
        
        L3 --> L4["Layer 4: Persona Refinement & Safety<br>- dr. Kemas Supervision Style<br>- Context-Aware Drug Guardrail<br>- Ultrasound Transparency Notice<br>- Physical Examination Disclaimer"]:::darkNode
    end

    subgraph MultiModelEngine ["Multi-Model Inference Subsystem"]
        L3 -.-> ModelA["Pathway A: Embedded GGUF<br>llama-cpp CUDA (Semaphore=2)"]
        L3 -.-> ModelB["Pathway B: Gated LM Studio<br>localhost:1234 (Auth Key)"]
        L3 -.-> ModelC["Pathway C: Cloud GenAI Fallback<br>Gemini 2.5 -> Gemini 2.0 (Tenacity)"]
        L3 -.-> SpendGuard["Hourly Spend Circuit Breaker<br>(120 calls/hr cap)"]
    end

    class Client,Ingress,Engine,L1,L_Check,L2,L15,L15_Direct,GeneralFlow,L3,L4,ModelA,ModelB,ModelC,SpendGuard darkNode;
```

---

## 2. Concurrency Governance & Memory Management

### 2.1 Concurrency Semaphore (`inference_semaphore`)
Quantized local large language models (e.g., MedGemma 4B quantized to GGUF `Q4_K_M` or `Q4_K_S`) running on commodity NVIDIA GPUs or multi-core host CPUs exhibit memory and compute contention under concurrent execution. Unmanaged parallel requests lead to host memory exhaustion (OOM), CUDA driver kernel panics, and cascading request drops.

* **Implementation**: An in-memory asynchronous semaphore (`inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)`) is declared at module load time in `backend/main.py:55`.
* **Ingress Protection**: In Layer 3 (Medical Consultation Flow, `backend/main.py:1071`) and in the gated LM Studio reverse proxy (`/api/lmstudio/v1/chat/completions`, `backend/main.py:1210`), calls to `llm.create_chat_completion` acquire the semaphore permit before entering the execution thread pool:
  ```python
  # Traced from backend/main.py:1071-1081
  async with inference_semaphore:
      logger.info("Executing MedGemma via embedded llama-cpp...")
      loop = asyncio.get_running_loop()
      response = await loop.run_in_executor(
          None,
          lambda: llm.create_chat_completion(
              messages=processed_messages,
              temperature=0.4,
              max_tokens=1000,
          )
      )
  ```
* **Thread Offloading**: Because `llama-cpp-python` binds to synchronous C/C++ GGML runtimes, executing inside `loop.run_in_executor(None, ...)` offloads heavy tensor computation to Python's background `ThreadPoolExecutor`, preventing blocking of FastAPI's async event loop.

### 2.2 Memory Lifecycle Management
* **Lifespan Context**: Model loading and destruction are bound to FastAPI's `@asynccontextmanager lifespan(app: FastAPI)` (`backend/main.py:75-103`).
* **Teardown Cleanup**: When receiving `SIGTERM` or `SIGINT`, the lifespan context executes `del llm` and sets the global variable to `None`, triggering garbage collection and deallocating pinned VRAM before process exit (`backend/main.py:100-102`).
* **Context Capacity Tuning**: Parameters `CONTEXT_SIZE` (default 2048) and `LLAMA_THREADS` (default 4) limit scratch buffer allocations (`backend/main.py:54-56`).
* **FlashAttention Optimization**: Initialized with `flash_attn=True` and `n_gpu_layers=-1` to minimize peak activation VRAM during multi-turn attention calculation (`backend/main.py:84-85`).

---

## 3. Execution Pipeline & Fallback State Machine

The multi-model execution follows a deterministic state machine designed to ensure 99.99% clinical availability:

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
    EmergencyTriageMatched --> ReturnTriagePayload: HTTP 200 (role: system_triage, IGD 119)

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

    ReturnFAQDirect --> ReturnGeneralPayload: HTTP 200 (role: ai, fast-path)

    state GatekeeperClassifier {
        [*] --> InspectImageAttachment
        InspectImageAttachment --> MedicalRoute: hasImage == True
        InspectImageAttachment --> QueryGeminiGatekeeper: hasImage == False
        QueryGeminiGatekeeper --> MedicalRoute: Output == "MEDICAL"
        QueryGeminiGatekeeper --> GeneralRoute: Output == "GENERAL"
        QueryGeminiGatekeeper --> MedicalRoute: Error / Timeout (Fail-Safe)
    }

    state GeneralRoute {
        [*] --> CallGeminiGeneral
        CallGeminiGeneral --> SanitizeGeneral
        SanitizeGeneral --> ReturnGeneralPayload: HTTP 200 (role: ai)
    }

    state MedicalRoute {
        [*] --> FormatSBARContext
        FormatSBARContext --> EvaluateDeadlineBudget

        state DualModelEngine {
            EvaluateDeadlineBudget --> ExecLocalGGUF: llm != None and budget > 30s
            ExecLocalGGUF --> CleanFacts: Success
            ExecLocalGGUF --> ExecLMStudio: Error / Timeout
            EvaluateDeadlineBudget --> ExecLMStudio: llm == None and budget > 25s

            ExecLMStudio --> CleanFacts: 200 Success
            ExecLMStudio --> CheckSpendBreaker: Error / Timeout / Refused
            EvaluateDeadlineBudget --> CheckSpendBreaker: LOCAL_LLM_URL empty

            CheckSpendBreaker --> ExecCloudPrimary: Hourly Calls < 120
            CheckSpendBreaker --> HardFallbackFacts: Hourly Calls >= 120 (Breaker Tripped)

            ExecCloudPrimary --> CleanFacts: Gemini 2.5 Flash Success
            ExecCloudPrimary --> ExecCloudSecondary: 429/503 (Tenacity Backoff)
            ExecCloudSecondary --> CleanFacts: Gemini 2.0 Flash Success
            ExecCloudSecondary --> HardFallbackFacts: All Cloud Calls Fail
        }

        CleanFacts --> PersonaRefiner: REFINER_PROMPT + Clinical Facts
        HardFallbackFacts --> PersonaRefiner

        state RefinerStep {
            PersonaRefiner --> RefineSuccess: Gemini Refiner 200 OK
            PersonaRefiner --> GracefulDegradation: Timeout / 503 Spike
        }

        RefineSuccess --> DrugGuardrail
        GracefulDegradation --> DrugGuardrail
        DrugGuardrail --> ElevateTriageCheck
        ElevateTriageCheck --> AppendNoticeAndDisclaimer
    }

    AppendNoticeAndDisclaimer --> ReturnMedicalPayload: HTTP 200 (role: ai / system_triage)
```

---

## 4. End-to-End Sequence Lifecycle

The complete sequence diagram demonstrates ingress throttling, emergency interception, multi-stage fallback, safety redaction, and client error boundary interactions:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'actorBkg': '#2d333b', 'actorBorder': '#6d5dfc', 'actorTextColor': '#e6edf3', 'signalColor': '#8b949e', 'signalTextColor': '#e6edf3', 'labelBoxBkgColor': '#161b22', 'labelBoxBorderColor': '#30363d', 'labelTextColor': '#e6edf3' }}}%%
sequenceDiagram
    autonumber
    actor Patient as Mommy (User)
    participant UI as Vite/React SPA (App.tsx)
    participant Opt as Canvas Optimizer (imageOptimizer.ts)
    participant GW as FastAPI Gateway (/api/chat)
    participant Limiter as SlowAPI (Rate Limiter)
    participant Triage as Emergency & FAQ Engine
    participant Sem as Asyncio Semaphore
    participant GGUF as Local MedGemma (llama.cpp)
    participant LMStudio as LM Studio Server (1234/v1)
    participant GenAI as Google GenAI (2.5 / 2.0 Flash)
    participant Safe as Safety Guardrail & Sanitizer

    Patient->>UI: Selects USG Photo & Enters Symptom
    UI->>Opt: optimizeImageFile(file, maxDimension=1280)
    Opt-->>UI: Returns compressed WebP (82% quality, <300KB)
    UI->>GW: POST /api/chat (JSON payload + sessionToken)
    GW->>Limiter: get_real_client_ip (Verified Proxy Check)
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
        Triage-->>UI: Immediate response (role: system_triage, IGD referral)
        UI-->>Patient: Render Emergency Warning Card (IGD 119 Call Action)
    end

    alt Clinical Symptoms Detected (kram, flek, nyeri, mual)
        Note over Triage: Bypass FAQ Fast-Path: Prioritize Clinical Review
    else Pure Operational Query (Hours / Location / Price)
        Triage-->>UI: Immediate response (role: ai, fast-path, <1ms)
        UI-->>Patient: Render Clinic Information with WhatsApp CTA
    end

    alt Has Image or Negative Triage & FAQ
        GW->>GenAI: Gatekeeper Classification (<user_query>)
        alt Call Fails (Transient Cloud Error)
            Note over GW,GenAI: Medical Fail-Safe: Default to MEDICAL
        end
    end

    alt Classification == MEDICAL
        GW->>Sem: Acquire inference permit (async with semaphore)
        alt Local GGUF Loaded (llm != None and budget > 30s)
            Sem->>GGUF: create_chat_completion(messages, temp=0.4)
            GGUF-->>GW: Return raw clinical facts
        else GGUF Unavailable
            GW->>LMStudio: POST /v1/chat/completions (timeout=15s)
            alt LM Studio 200 OK
                LMStudio-->>GW: Return raw clinical facts
            else LM Studio Offline / Timeout
                GW->>GenAI: Call Gemini (GEMINI_FALLBACK_CLINICAL_PROMPT)
                alt Primary (gemini-2.5-flash) Fails
                    GenAI->>GenAI: Tenacity 3x exponential backoff
                    GenAI->>GenAI: Failover to secondary (gemini-2.0-flash)
                end
                GenAI-->>GW: Return extracted clinical facts
            end
        end
        GW->>Sem: Release inference permit

        GW->>GW: clean_clinical_output(strip special tokens, <think>)
        GW->>GenAI: Call Gemini (REFINER_PROMPT + clinical_facts)
        alt Persona Refiner Fails (Cloud 503 Spike)
            Note over GW: Graceful Degradation: Wrap cleaned facts in standard template
        end
        GW->>Safe: enforce_safety_guardrails(text)
        Safe->>Safe: Redact abortifacients, preserve protective warnings
        Safe-->>UI: HTTP 200 ChatResponse + Clinical Disclaimer
        UI-->>Patient: Render ChatBubble with Blue Medical Term Highlights
    end
```

---

## 5. Algorithmic Deep-Dive & Pseudocode

### 5.1 Negation-Aware Obstetric Triage & Scar Rupture Risk

```python
# Traced from backend/main.py:540-632 (evaluate_emergency_triage)
def evaluate_emergency_triage(
    user_query: str,
    patient_context: Optional[PatientContextModel] = None,
    chat_history: Optional[List[ChatMessageModel]] = None
) -> EmergencyTriageResult:
    # 1. Spelling normalization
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
# Traced from backend/main.py:702-721 (enforce_safety_guardrails)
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

---

## 6. Client-Side (4xx) & Server-Side (5xx) Error Resilience Subsystem

### 6.1 First Principles of Error Design in OB/GYN Care
When an error occurs during an obstetric consultation, patients experience acute medical anxiety. Standard technical 404 pages or unhandled white screens induce panic and can delay life-saving medical care. The architecture treats error states as **first-class clinical interfaces**:

1. **Reassurance Over Technical Jargon**: Explains what happened in calm, plain Indonesian language without alarming the patient (`frontend/src/utils/errorCatalog.ts:24-172`).
2. **Deterministic Fallback to Emergency Services**: Every error card provides an instantaneous, one-click escalation to the emergency hotline (IGD 119) and clinic WhatsApp booking (`frontend/src/components/ErrorPage.tsx:120-160`).
3. **Context Preservation**: Retains the patient's existing SBAR intake data (`patientContext`) so that recovering from an error or escalating to WhatsApp does not force the patient to re-type their medical history (`frontend/src/utils/clinicConfig.ts:29-59`).

### 6.2 Error Classification Matrix

| HTTP Status | Category | Architectural Trigger | System & User Impact | Recovery & Escalation Path | Code Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **400 Bad Request** | Client (4xx) | Malformed JSON or empty `chatHistory`. | Request rejected before entering triage pipeline. | Client resets invalid input; recommends re-entering form data. | `backend/main.py:1242` |
| **403 Forbidden** | Client (4xx) | 30-minute inactivity timeout or HMAC token signature mismatch. | Patient session locked to protect confidential medical history under UU PDP. | Friendly notification; direct button to "Mulai Sesi Baru" or purge session storage. | `backend/main.py:218`, `1248` |
| **404 Not Found (API)** | Client (4xx) | Request made to unregistered endpoint under `/api/*`. | Returns structured JSON with `category: "client_error"`. | Frontend displays clean diagnostic guidance; logs endpoint path. | `backend/main.py:1297` |
| **404 Not Found (Browser)** | Client (4xx) | Broken Instagram Bio link, expired Linktree URL, or typo in route. | Backend serves `index.html`; React detects unknown path and renders `ErrorPage`. | One-click button "Kembali ke Beranda" and WhatsApp reservation button. | `backend/main.py:1315`, `frontend/src/App.tsx:26` |
| **422 Unprocessable Entity** | Client (4xx) | Base64 image payload > 5MB, invalid MIME type, or invalid Pydantic fields. | Pydantic validation rejects payload with 422 before LLM invocation. | Client canvas optimizer auto-downscales; user prompted if format invalid. | `backend/main.py:317`, `1254` |
| **429 Too Many Requests** | Client (4xx) | Ingress exceeds 20 requests per minute from a verified client IP. | SlowAPI triggers `RateLimitExceeded`, returning `Retry-After: 60`. | Client displays empathetic toast and countdown timer without losing draft text. | `backend/main.py:1322` |
| **500 Internal Server Error** | Server (5xx) | Uncaught runtime exception during backend execution. | Caught by `global_500_exception_handler`; logs traceback securely. | Returns structured JSON without leaking PII or stack traces; user can retry or use WhatsApp. | `backend/main.py:1342` |
| **502 Bad Gateway** | Server (5xx) | Upstream connection failure to external inference server (LM Studio port 1234). | Gateway catches connection drop and attempts cloud failover. | If cloud also fails, triggers user-facing 502 view with reconnect button. | `backend/main.py:1266` |
| **503 Service Unavailable** | Server (5xx) | Neither local GGUF weights nor `GEMINI_API_KEY` are configured. | Consultation pipeline cannot run inferences. | Informs user system is undergoing maintenance; suggests in-person visit. | `backend/main.py:1272` |
| **504 Gateway Timeout** | Server (5xx) | End-to-end pipeline execution exceeds client timeout (60s). | `AbortController` triggers `AbortError`. | Backend 40s deadline budget triggers graceful degradation before client timeout fires. | `backend/main.py:1065`, `frontend/src/services/apiService.ts:79` |

### 6.3 Diagnostic Endpoint Architecture
To facilitate automated integration testing and continuous verification without modifying production database states, the gateway exposes a dedicated diagnostic error endpoint in `backend/main.py:1240-1285`:
* **Route**: `GET /api/test/error/{code}`
* **Coverage**: Returns deterministic responses for codes `400`, `401`, `403`, `404`, `422`, `429`, `500`, `502`, `503`, and `504`.
* **Testing Harness**: Validated by dedicated test cases in `backend/tests/test_backend.py:310-380`.

---

## 7. Security Hardening & Zero-Trust Ingress (SEC-01 – SEC-09)

| Security Identifier | Risk & Threat Model | Hardened Implementation | Code Source |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Unauthenticated `/api/lmstudio/v1/chat/completions` allowed unauthorized GPU compute theft. | Gated behind `ENABLE_LOCAL_PROXY=true` and enforced `X-Local-Proxy-Key` authentication check. | `backend/main.py:1186-1200` |
| **SEC-02** | Spoofed `X-Forwarded-For` header allowed client IP rate-limit bypass. | `get_real_client_ip` verifies socket IP against `TRUSTED_PROXIES` before parsing forwarded headers. | `backend/main.py:105-135` |
| **SEC-03** | Cloud API Denial-of-Wallet via uncapped Gemini inference calls. | `MAX_GEMINI_HOURLY_CALLS` (120 calls/hr) rolling-window spend circuit breaker. | `backend/main.py:887-898` |
| **SEC-05** | Weak CSP allowed cross-site injection and frame clickjacking. | Hardened CSP: `frame-ancestors 'none'`, restricted `font-src`, `style-src`, and `connect-src`. | `backend/main.py:175-188` |
| **SEC-07 & SEC-08** | Delimiter evasion & Homoglyph attacks via Unicode obfuscation. | Unicode NFKC normalization (`unicodedata.normalize`) and recursive regex tag removal. | `backend/main.py:253-290` |
| **SEC-09** | Client history role forgery (e.g. injecting fake doctor statements). | Strict role validation: rejects roles outside `{"user", "assistant", "ai", "system_triage", "system_info"}`. | `backend/main.py:304-311` |

---

## 8. Privacy & Statutory Compliance (UU PDP No. 27/2022)

### 8.1 PII Masking Engine (`backend/main.py:230-251`)
Before logging, processing, or transmitting messages to external neural networks, the PII filter strips identifiable sensitive data:
* **Indonesian National ID (NIK)**: 16-digit regex matches $\to$ `[NIK_DIRAHASIAKAN]`.
* **BPJS Kesehatan Card**: 13-digit health insurance numbers $\to$ `[NO_BPJS_DIRAHASIAKAN]`.
* **Phone Numbers**: 10–14 digit Indonesian mobile strings (`08...`, `+628...`) $\to$ `[NOMOR_HP_DIRAHASIAKAN]`.
* **Credit/Debit Cards**: 13–19 digit card numbers $\to$ `[KARTU_KREDIT_DIRAHASIAKAN]`.

### 8.2 Right to Erasure & Transient Sessions
* **Voluntary Erasure**: Patients can invoke `POST /api/privacy/purge` (`backend/main.py:848`) to immediately purge transient session states.
* **Database-Free Architecture**: No patient medical chats or SBAR intakes are written to persistent disks or database tables, satisfying statutory data minimisation principles under UU PDP Pasal 16.
* **Statutory Consent Notices**: The intake form embeds explicit checkboxes and disclosures citing Pasal 25 (minors under 18 requiring guardian consent) and Pasal 56 (cross-border data transmission for cloud LLM inference) (`frontend/src/components/TermsPrivacyModal.tsx:35-120`).

---

## 9. References & Source File Citations

All architectural claims and specifications in this document are directly backed by verified code in the repository:

1. **FastAPI Gateway & Security Pipeline**: [`backend/main.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py)
   * Concurrency semaphore: `backend/main.py:55` (`inference_semaphore`)
   * Lifespan context & model cleanup: `backend/main.py:75-103` (`lifespan`)
   * Trusted proxy IP verification: `backend/main.py:105-135` (`get_real_client_ip`)
   * Security headers middleware: `backend/main.py:168-199` (`add_security_headers`)
   * Cryptographic HMAC token engine: `backend/main.py:201-228` (`create_session_token`, `verify_session_token`)
   * Sensitive PII masking: `backend/main.py:230-251` (`mask_sensitive_pii`)
   * Unicode NFKC sanitization: `backend/main.py:253-290` (`sanitize_user_input`)
   * Pydantic schemas: `backend/main.py:292-395` (`ChatMessageModel`, `PatientContextModel`, `ChatRequest`)
   * System prompts: `backend/main.py:401-459` (`GATEKEEPER_PROMPT`, `GENERAL_CHAT_PROMPT`, `REFINER_PROMPT`)
   * Real-time clinic operating status: `backend/main.py:495-538` (`is_clinic_open_now`)
   * Negation-aware triage engine: `backend/main.py:540-632` (`evaluate_emergency_triage`)
   * Clinic FAQ fast-path router: `backend/main.py:634-700` (`resolve_clinic_faq`)
   * Context-aware drug guardrail: `backend/main.py:702-721` (`enforce_safety_guardrails`)
   * Cloud GenAI with Tenacity: `backend/main.py:756-831` (`call_gemini`)
   * Clinic config endpoint: `backend/main.py:861-885` (`get_clinic_config`)
   * Spend circuit breaker: `backend/main.py:887-898` (`check_gemini_spend_budget`)
   * Main chat consultation handler: `backend/main.py:900-1175` (`chat_consultation`)
   * Gated LM Studio proxy: `backend/main.py:1177-1238` (`chat_completions`)
   * Diagnostic test error endpoints: `backend/main.py:1240-1285` (`trigger_test_error`)
   * Static SPA & exception handlers: `backend/main.py:1287-1365`
2. **Automated Verification Harness (51 Tests)**:
   * Core Test Harness (41 tests): [`backend/tests/test_backend.py:21-525`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py)
   * Adversarial & Failure Injection Suite (10 tests): [`backend/tests/test_adversarial_verification.py:24-403`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_adversarial_verification.py)
3. **Frontend Application Root & Routing**: [`frontend/src/App.tsx:13-421`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx)
4. **React Error Boundary**: [`frontend/src/components/ErrorBoundary.tsx:25-72`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx)
5. **Mobile-First Diagnostic Error Page**: [`frontend/src/components/ErrorPage.tsx:48-465`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx)
6. **Error Catalog Definitions**: [`frontend/src/utils/errorCatalog.ts:24-224`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts)
7. **Client-Side Offscreen Canvas Optimizer**: [`frontend/src/utils/imageOptimizer.ts:24-126`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts)
8. **Clinic WhatsApp Integration**: [`frontend/src/utils/clinicConfig.ts:29-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts)
9. **API Gateway Client Service**: [`frontend/src/services/apiService.ts:46-153`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts)
10. **Legal Privacy Modal (UU PDP Pasal 25 & 56)**: [`frontend/src/components/TermsPrivacyModal.tsx:35-251`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx)
11. **Production Docker Deployment**: [`Dockerfile:1-85`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile)
