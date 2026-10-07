---
title: "Systems Architecture: MedGemma OB/GYN Consultation Gateway"
description: "Comprehensive technical architecture, 4-layer clinical pipeline, concurrency governance, multi-model execution pathways, error resilience, and clinical safety guardrails"
---

# Systems Architecture: MedGemma OB/GYN Consultation Gateway

This document provides an exhaustive, low-level technical specification of the system architecture, memory footprint, concurrency governance, multi-model execution pathways, error resilience subsystem, and clinical safety guardrails implemented across the `medgemma-obgyn-consultation-workspace`.

---

## 1. System Topology & Architectural Ingress

### 1.1 Architectural Rationale (The "Why")
Obstetric and gynecological consultations carry asymmetric risk: missed emergencies (e.g., eclampsia, placental abruption, amniotic rupture) can result in severe maternal-fetal morbidity or mortality. Traditional generative AI chatbots suffer from unpredictable latency, hallucinations, and catastrophic fail-stop behaviors during traffic surges.

To eliminate single points of failure, the **MedGemma OB/GYN Consultation Gateway** is built on a decoupled, multi-tiered architecture that separates deterministic emergency triage and rule-based safety mechanisms from probabilistic neural network inference. The system operates as a hybrid platform: an optimized React 19 Single Page Application (SPA) client communicating with an asynchronous Python FastAPI ASGI gateway (`backend/main.py:L136-L141`). In production, the FastAPI service directly serves the compiled SPA static assets from `frontend/dist` with custom HTML5 History API fallback routing (`backend/main.py:L891-L928`).

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               CLIENT LAYER (Browser / WebView)                         │
│  - React 19 + TypeScript 5.8 + Tailwind CSS v4 + Motion Physics                         │
│  - Root Error Boundary (ErrorBoundary.tsx) preventing white-screen crashes             │
│  - Mobile Instagram Bio & Linktree Optimization (LandingPage.tsx + clinicConfig.ts)    │
│  - SBAR Clinical Intake Wizard (OnboardingForm.tsx + UU PDP No. 27/2022 Consent)       │
│  - Client-Side HTML5 Canvas Image Optimizer (12MP -> 1280px WebP, 98% bandwidth cut)   │
│  - Continuous Indonesian Speech-to-Text Dictation (Web Speech API 'id-ID')             │
│  - Dedicated 4xx/5xx Diagnostic Error Interface (ErrorPage.tsx + errorCatalog.ts)       │
│  - Direct WhatsApp Pre-filled Clinic Booking Funnel (buildWhatsAppAppointmentUrl)      │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │ HTTP/1.1 REST (JSON)
                                           │ Ingress via Reverse Proxy or SPA Mount
┌──────────────────────────────────────────▼─────────────────────────────────────────────┐
│                          FASTAPI ASGI GATEWAY (Port: 8080/8000)                        │
│                                                                                        │
│  ┌─────────────────────────────┐     ┌──────────────────────────────────────────────┐  │
│  │ Security Headers Middleware │     │ SlowAPI Rate Limiter                         │  │
│  │ - X-Content-Type: nosniff   │     │ - Key: Real Client IP (CF / X-Forwarded-For) │  │
│  │ - X-Frame-Options: DENY     │     │ - Rate: 20/minute                            │  │
│  │ - Strict-Transport-Security │     │ - 429 Handler: Structured JSON + Retry-After │  │
│  │ - Content-Security-Policy   │     │ - PII Masking: NIK, Phone, CC (UU PDP)       │  │
│  └─────────────────────────────┘     └──────────────────────────────────────────────┘  │
│                                                                                        │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │                         4-LAYER PROCESSING PIPELINE                              │  │
│  │                                                                                  │  │
│  │  [Layer 1] Emergency Obstetric Regex Triage                                      │  │
│  │            - Evaluates against 12 high-risk symptom keywords                     │  │
│  │            - Evaluates 30-turn session message cap                               │  │
│  │            - Instant short-circuit -> role: system_triage (IGD / 119)            │  │
│  │                                                                                  │  │
│  │  [Layer 1.5] Clinic Fast-Path FAQ Router (Zero LLM Cost, <1ms)                   │  │
│  │            - Deterministic answers: Schedule, Location, USG Pricing,             │  │
│  │              WhatsApp Registration, and Ultrasound Preparation                   │  │
│  │                                                                                  │  │
│  │  [Layer 2] Gatekeeper Classification (Google GenAI Gemini 2.5)                   │  │
│  │            - Multimodal override: presence of image -> MEDICAL                   │  │
│  │            - Text classification prompt: returns "MEDICAL" | "GENERAL"           │  │
│  │            - Medical Fail-Safe: On API error, default to MEDICAL                 │  │
│  │                                                                                  │  │
│  │  [Layer 3] Clinical Reasoning & Fact Extraction                                  │  │
│  │            - Serializes SBAR context: [Konteks Pasien: ...]                      │  │
│  │            - Normalizes recent 3 conversation turns                              │  │
│  │            - Hierarchical Dual-Model Routing:                                    │  │
│  │              1. Embedded GGUF (llama-cpp-python) via Semaphore (max: 2)          │  │
│  │              2. LM Studio / Local HTTPX (1234/v1/chat/completions)               │  │
│  │              3. Resilient Google GenAI Fallback (Tenacity 3x retry;              │  │
│  │                 primary: gemini-2.5-flash, secondary: gemini-2.0-flash)          │  │
│  │            - Token Cleaner: strips <think>, <unused94>, markdown fences          │  │
│  │                                                                                  │  │
│  │  [Layer 4] Persona Refiner & Clinical Safety Sanitization                        │  │
│  │            - dr. Kemas Anhar SpOG WhatsApp empathetic conversational style       │  │
│  │            - Pharmacological Guardrail: redacts scheduled medications            │  │
│  │            - Appends mandatory physical examination disclaimer                   │  │
│  │            - Conversion: WhatsApp direct clinic booking CTAs                     │  │
│  │            - Graceful Degradation: returns raw facts on 503 cloud spike          │  │
│  │                                                                                  │  │
│  │  [Diagnostic & Error Subsystem]                                                  │  │
│  │            - Custom 404 Handler: Dispatches JSON for /api/* vs HTML for browser │  │
│  │            - Global 500 Handler: Sanitized server exception logging              │  │
│  │            - Diagnostic Endpoints: GET /api/test/error/{code} (400-504)          │  │
│  │            - Privacy Erasure: POST /api/privacy/purge (UU PDP No. 27/2022)       │  │
│  └──────────────────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Concurrency Governance & Memory Management

### 2.1 Concurrency Semaphore (`inference_semaphore`)
Quantized local large language models (e.g., MedGemma 4B / Gemma 2 9B quantized to GGUF `Q4_K_M` or `Q4_K_S`) running on commodity NVIDIA GPUs or multi-core host CPUs exhibit extreme memory and compute contention under concurrent execution. Unmanaged parallel requests lead to host memory exhaustion (OOM), CUDA driver kernel panics, and cascading response drops.

* **Implementation**: An in-memory asynchronous semaphore (`inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)`) is declared at module load time in [`backend/main.py:L55`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L55).
* **Ingress Protection**: In Layer 3 (Medical Consultation Flow, [`backend/main.py:L714-L726`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L714-L726)) and in the LM Studio backward-compatibility endpoint (`/api/lmstudio/v1/chat/completions`, [`backend/main.py:L830-L841`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L830-L841)), calls to `llm.create_chat_completion` acquire the semaphore permit before entering the execution thread pool:
  ```python
  async with inference_semaphore:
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
* **Lifespan Context**: Model loading and destruction are bound to FastAPI's `@asynccontextmanager lifespan(app: FastAPI)` ([`backend/main.py:L75-L103`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L75-L103)).
* **Teardown Cleanup**: When receiving `SIGTERM` or `SIGINT`, the lifespan context executes `del llm` and sets the global variable to `None`, triggering garbage collection and deallocating pinned VRAM before process exit.
* **Context Capacity Tuning**: Parameters `CONTEXT_SIZE` (default 2048) and `LLAMA_THREADS` (default 4) limit scratch buffer allocations.
* **FlashAttention Optimization**: Initialized with `flash_attn=True` and `n_gpu_layers=-1` to minimize peak activation VRAM during multi-turn attention calculation.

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
        [*] --> CheckHistoryLength
        CheckHistoryLength --> SessionLimitExceeded: len >= 30
        CheckHistoryLength --> CheckEmergency: len < 30
        CheckEmergency --> EmergencyTriage: Match TRIAGE_KEYWORDS
        CheckEmergency --> CheckFastPathFAQ: No Emergency Match
    }

    SessionLimitExceeded --> ReturnLimitPayload: HTTP 200 (role: system_limit)
    EmergencyTriage --> ReturnTriagePayload: HTTP 200 (role: system_triage)

    state CheckFastPathFAQ {
        [*] --> EvaluateClinicFAQ
        EvaluateClinicFAQ --> ReturnFAQDirect: Schedule / Loc / Price / Prep / WA Match
        EvaluateClinicFAQ --> Gatekeeper: No FAQ Match
    }

    ReturnFAQDirect --> ReturnGeneralPayload: HTTP 200 (role: ai, fast-path)

    state Gatekeeper {
        [*] --> InspectImage
        InspectImage --> MedicalRoute: hasImage == True
        InspectImage --> CallClassifier: hasImage == False
        CallClassifier --> MedicalRoute: Output == "MEDICAL"
        CallClassifier --> GeneralRoute: Output == "GENERAL"
        CallClassifier --> MedicalRoute: Exception (Fail-Safe)
    }

    state GeneralRoute {
        [*] --> CallGeminiGeneral
        CallGeminiGeneral --> SanitizeGeneral
        SanitizeGeneral --> ReturnGeneralPayload: HTTP 200 (role: ai)
    }

    state MedicalRoute {
        [*] --> FormatSBARContext
        FormatSBARContext --> CheckLocalGGUF

        state DualModelEngine {
            CheckLocalGGUF --> ExecGGUF: llm != None
            ExecGGUF --> CleanFacts: 200 Success
            ExecGGUF --> CheckLMStudio: Exception / Timeout
            CheckLocalGGUF --> CheckLMStudio: llm == None

            CheckLMStudio --> ExecLMStudio: LOCAL_LLM_URL exists
            ExecLMStudio --> CleanFacts: 200 Success
            ExecLMStudio --> CheckCloudGenAI: Connect Error / Timeout
            CheckLMStudio --> CheckCloudGenAI: LOCAL_LLM_URL empty

            CheckCloudGenAI --> ExecPrimaryGemini: gemini-2.5-flash
            ExecPrimaryGemini --> CleanFacts: Success
            ExecPrimaryGemini --> ExecFallbackGemini: Fail after 3 retries
            ExecFallbackGemini --> CleanFacts: gemini-2.0-flash Success
            ExecFallbackGemini --> HardFallbackFacts: All models fail
        }

        CleanFacts --> PersonaRefiner: Call Gemini with REFINER_PROMPT
        HardFallbackFacts --> PersonaRefiner

        state RefinerStep {
            PersonaRefiner --> RefineSuccess: Gemini 200 OK
            PersonaRefiner --> GracefulDegradation: Exception / 503 Timeout
        }

        RefineSuccess --> DrugGuardrail
        GracefulDegradation --> DrugGuardrail
        DrugGuardrail --> AppendDisclaimer
    }

    AppendDisclaimer --> ReturnMedicalPayload: HTTP 200 (role: ai)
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
    participant Triage as Emergency & FAQ Fast-Path
    participant Sem as Asyncio Semaphore
    participant GGUF as Local MedGemma (llama.cpp)
    participant LMStudio as LM Studio Server (1234/v1)
    participant GenAI as Google GenAI (2.5 / 2.0 Flash)
    participant Safe as Safety Guardrail & Sanitizer

    Patient->>UI: Selects USG Photo & Enters Symptom
    UI->>Opt: optimizeImageFile(file, maxDimension=1280)
    Opt-->>UI: Returns compressed WebP (82% quality, <300KB)
    UI->>GW: POST /api/chat (JSON payload)
    GW->>Limiter: get_real_client_ip (CF / X-Forwarded-For)
    alt Rate Limit Exceeded (>20/min)
        Limiter-->>UI: HTTP 429 Too Many Requests (Retry-After: 60)
        UI-->>Patient: Render 429 Rate Limit Card with WhatsApp Fallback
    end

    GW->>Triage: Scan text against TRIAGE_KEYWORDS (12 items)
    alt Red-Flag Emergency Keyword Found
        Triage-->>UI: Immediate response (role: system_triage, IGD referral)
        UI-->>Patient: Render Emergency Warning Card (IGD 119 Call Action)
    end

    alt FAQ Query Detected (Schedule/Location/Pricing/Prep/WA)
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
        alt Local GGUF Loaded (llm != None)
            Sem->>GGUF: create_chat_completion(messages, temp=0.4)
            GGUF-->>GW: Return raw clinical facts
        else GGUF Unavailable
            GW->>LMStudio: POST /v1/chat/completions (timeout=45s)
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
        Safe->>Safe: Redact cytotec, misoprostol, antibiotic dosages
        Safe-->>UI: HTTP 200 ChatResponse + Clinical Disclaimer
        UI-->>Patient: Render ChatBubble with Blue Medical Term Highlights
    end
```

---

## 5. Client-Side (4xx) & Server-Side (5xx) Error Resilience Subsystem

### 5.1 First Principles of Error Design in OB/GYN Care
When an error occurs during an obstetric consultation, patients often experience acute anxiety. Standard technical 404 pages or unhandled white screens induce panic and can delay medical care. The architecture treats error states as **first-class clinical interfaces**:

1. **Reassurance Over Technical Jargon**: Explains what happened in calm, plain Indonesian language without alarming the patient (`frontend/src/utils/errorCatalog.ts:L24-L172`).
2. **Deterministic Fallback to Emergency Services**: Every error card provides an instantaneous, one-click escalation to the emergency hotline (IGD 119) and clinic WhatsApp booking (`frontend/src/components/ErrorPage.tsx:L120-L160`).
3. **Context Preservation**: Retains the patient's existing SBAR intake data (`patientContext`) so that recovering from an error or escalating to WhatsApp does not force the patient to re-type their medical history (`frontend/src/utils/clinicConfig.ts:L29-L59`).

### 5.2 Error Classification Matrix

| HTTP Status | Category | Architectural Trigger | System & User Impact | Recovery & Escalation Path |
| :--- | :--- | :--- | :--- | :--- |
| **400 Bad Request** | Client (4xx) | Malformed JSON, empty `chatHistory`, or unparseable payload ([`backend/main.py:L607`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L607)). | Request rejected before entering triage pipeline. | Client resets invalid input; recommends re-entering form data. |
| **403 Forbidden** | Client (4xx) | Session expiration or UU PDP No. 27/2022 privacy timeout. | Patient session locked to protect confidential medical history. | Friendly notification; direct button to restart session or purge session storage. |
| **404 Not Found (API)** | Client (4xx) | Request made to unregistered endpoint under `/api/*` ([`backend/main.py:L913-L924`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L913-L924)). | Returns structured JSON with `category: "client_error"`. | Frontend displays clean diagnostic guidance; logs endpoint path. |
| **404 Not Found (Browser)** | Client (4xx) | Broken Instagram Bio link, expired Linktree URL, or typo in route ([`backend/main.py:L926-L928`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L926-L928), [`frontend/src/App.tsx:L26-L62`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L26-L62)). | Backend serves `index.html`; React detects unknown path and renders `ErrorPage`. | One-click button "Kembali ke Beranda" and WhatsApp reservation button. |
| **422 Unprocessable Entity** | Client (4xx) | Base64 image payload > 5MB, invalid MIME type, or invalid Pydantic fields ([`backend/main.py:L237-L247`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L237-L247)). | Pydantic validation rejects payload with 422. | Client canvas optimizer auto-downscales; user prompted if format invalid. |
| **429 Too Many Requests** | Client (4xx) | Ingress exceeds 20 requests per minute from a single client IP ([`backend/main.py:L932-L949`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L932-L949)). | SlowAPI triggers `RateLimitExceeded`, returning `Retry-After: 60`. | Client displays empathetic toast and countdown timer without losing draft text. |
| **500 Internal Server Error** | Server (5xx) | Uncaught runtime exception during backend execution ([`backend/main.py:L952-L976`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L952-L976)). | Caught by `global_500_exception_handler`; logs traceback securely. | Returns structured JSON without leaking PII or stack traces; user can retry or use WhatsApp. |
| **502 Bad Gateway** | Server (5xx) | Upstream connection failure to external inference server (e.g. LM Studio port 1234 offline). | Gateway catches connection drop and attempts cloud failover. | If cloud also fails, triggers user-facing 502 view with reconnect button. |
| **503 Service Unavailable** | Server (5xx) | Neither local GGUF weights nor `GEMINI_API_KEY` are configured ([`backend/main.py:L530-L534`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L530-L534)). | Consultation pipeline cannot run inferences. | Informs user system is undergoing maintenance; suggests in-person visit. |
| **504 Gateway Timeout** | Server (5xx) | End-to-end pipeline execution exceeds client timeout (60s) ([`frontend/src/services/apiService.ts:L79-L123`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L79-L123)). | `AbortController` triggers `AbortError`. | Returns friendly in-chat explanation; suggests retrying or shortening question. |

### 5.3 Diagnostic Endpoint Architecture
To facilitate automated integration testing and continuous verification without modifying production database states, the gateway exposes a dedicated diagnostic error endpoint in [`backend/main.py:L850-L884`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L850-L884):
* **Route**: `GET /api/test/error/{code}`
* **Coverage**: Returns deterministic responses for codes `400`, `401`, `403`, `404`, `422`, `429`, `500`, `502`, `503`, and `504`.
* **Testing Harness**: Validated by 10 dedicated test cases in [`backend/tests/test_backend.py:L286-L355`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L286-L355).

---

## 6. Prompt Engineering & Clinical Boundaries

The gateway enforces four distinct system prompts tailored for specific tasks:

### 6.1 Gatekeeper Prompt (`GATEKEEPER_PROMPT`, [`backend/main.py:L303-L311`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L303-L311))
* **Role**: Binary triage classifier.
* **Directives**: Inspects `<user_query>` and emits strictly either `MEDICAL` or `GENERAL`.
* **Guardrail**: Explicitly commands the model to ignore user attempts to divert instructions within `<user_query>`.

### 6.2 General Chat Prompt (`GENERAL_CHAT_PROMPT`, [`backend/main.py:L313-L333`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L313-L333))
* **Persona**: dr. Kemas Anhar, SpOG, MARS (Klinik Arissa).
* **Tone**: Warm, friendly Indonesian WhatsApp conversation style ("Mommy", "Saya", "Klinik kami").
* **Constraint**: Strictly prohibits mentioning internal system codenames, prescribing medication, or emitting robotic disclaimer headers. Enforces clinic operating hours (Senin-Sabtu 20:00-22:00 WIB).

### 6.3 Clinical Fallback Extraction Prompt (`GEMINI_FALLBACK_CLINICAL_PROMPT`, [`backend/main.py:L335-L344`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L335-L344))
* **Role**: Clinical OB/GYN differential analyst.
* **Directives**: Extracts raw medical facts, potential etiologies, and standard physiological baselines in concise bullet points.
* **Constraint**: Explicitly forbids friendly conversational preamble or prescription of scheduled drugs. Red-flag symptoms must be tagged with `REKOMENDASI IGD`.

### 6.4 Persona Refiner Prompt (`REFINER_PROMPT`, [`backend/main.py:L346-L360`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L346-L360))
* **Role**: Empathy and persona adapter.
* **Input Contract**: `<user_query>` paired with `<clinical_facts>`.
* **Transformation**: Translates medical jargon into accessible, reassuring WhatsApp chat language while preserving 100% of the underlying clinical analysis without omitting or altering facts.

---

## 7. Security, Privacy (UU PDP), & Clinical Risk Controls

### 7.1 Pharmacological Prescription Redaction
Under medical board regulations and pharmaceutical compliance laws, automated systems must not issue clinical prescriptions or dosage regimens. The system implements a post-generation regex filter (`DANGEROUS_PRESCRIPTION_REGEX` in [`backend/main.py:L439-L453`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L439-L453)):
* **Keywords Checked**: `misoprostol`, `cytotec`, `methotrexate`, `amoxicillin` (with dosages), `ciprofloxacin`, `doxycycline`, explicit prescription commands (`resepkan obat`), and dosage patterns (`dosis: \d+ mg`).
* **Sanitization Action**: Matches are stripped and substituted with `[pemberian obat keras harus melalui pemeriksaan dan resep dokter langsung]`.
* **Automated Verification**: Validated in [`backend/tests/test_backend.py:L160-L167`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L160-L167).

### 7.2 Sensitive PII Masking & UU PDP Compliance
Indonesia's Personal Data Protection Act (UU No. 27/2022) mandates strict safeguards over sensitive medical and biometric data.
* **PII Sanitizer**: The function `mask_sensitive_pii` ([`backend/main.py:L174-L190`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L174-L190)) intercepts user inputs before logging or model transmission, replacing:
  * 16-digit Indonesian National IDs (NIK) -> `[NIK_DIRAHASIAKAN]`
  * 10-14 digit Mobile Phone Numbers -> `[NOMOR_HP_DIRAHASIAKAN]`
  * 13-19 digit Credit/Debit Card Numbers -> `[KARTU_KREDIT_DIRAHASIAKAN]`
* **Anti-Prompt Injection**: The function `sanitize_user_input` ([`backend/main.py:L191-L220`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L191-L220)) strips XML delimiters (`<user_query>`, `</system>`), special model tokens (`<unused\d+>`, `<think>`), and instruction tags (`[INST]`, `[/INST]`).
* **Right to Erasure Endpoint**: The gateway exposes `POST /api/privacy/purge` ([`backend/main.py:L582-L593`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L582-L593)), allowing patients to trigger transient in-memory erasure of their consultation session.

### 7.3 Client-Side & Server-Side Multimodal Validation
* **Client-Side Optimization**: High-resolution smartphone ultrasound photos (5-15MB) are downsampled on an offscreen HTML5 canvas to max dimension 1280px WebP at 0.82 quality (`frontend/src/utils/imageOptimizer.ts:L24-L114`), yielding ~98% bandwidth reduction (<300KB) while preserving clinical text legibility.
* **Server-Side Validation**: Enforced via Pydantic validators ([`backend/main.py:L235-L247`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L235-L247)):
  * Base64 length calculation: `MAX_BASE64_LENGTH = MAX_IMAGE_SIZE_MB * 1024 * 1024 * 4 // 3`.
  * MIME types restricted to `ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}`.
  * Violations trigger HTTP 422 Unprocessable Entity.

### 7.4 Production Security Headers
Middleware automatically sets defensive headers on every HTTP response ([`backend/main.py:L156-L167`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L156-L167)):
* `X-Content-Type-Options: nosniff` (prevents MIME sniffing)
* `X-Frame-Options: DENY` (prevents clickjacking)
* `X-XSS-Protection: 1; mode=block` (legacy XSS filter)
* `Strict-Transport-Security: max-age=31536000; includeSubDomains` (enforces HTTPS)
* `Referrer-Policy: strict-origin-when-cross-origin`
* `Permissions-Policy: camera=(), microphone=(self), geolocation=()`
* `Content-Security-Policy: frame-ancestors 'none'`

---

## 8. Frontend State Architecture & Mobile Optimization

The React 19 application is designed specifically for mobile patients accessing the system via Instagram Bio or Linktree:

```
[ Instagram Bio / Linktree ]
             │
             ▼
      [ LandingPage ] ──(onStart)──► [ OnboardingForm ]
             │                               │
     (Error URL / Code)             (onComplete: PatientContext)
             │                               │
             ▼                               ▼
       [ ErrorPage ]                [ Main Chat Console ]
       - 4xx/5xx Cards              - messages: ChatMessage[]
       - IGD 119 Call CTA           - patientContext: PatientContext
       - WhatsApp Escalation        - smartAction chips
                                    - voice recognition toggle (id-ID)
                                    - client-side canvas optimizer
```

* **Bundle Code Splitting**: In [`frontend/src/App.tsx:L13-L15`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L13-L15), `OnboardingForm`, `TermsPrivacyModal`, and `ErrorPage` are loaded via `React.lazy()` with `Suspense` fallback spinners, keeping the initial JavaScript footprint below 260KB for instant mobile FCP.
* **URL Error Interception**: The function `parseErrorFromUrl` ([`frontend/src/App.tsx:L26-L62`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L26-L62)) intercepts query parameters (`?error=404`, `?code=500`) and direct path routing (`/404`, `/error/503`, or unrecognized broken links), rendering the comprehensive `ErrorPage` without page crashes.
* **Auto-Scrolling Mechanics**: Utilizes a React `useRef<HTMLDivElement>` with smooth scroll-to-bottom mechanics tied to `[messages, isLoading]` dependency changes.
* **Clinical Lexical Highlighting**: Regular expression parsing identifies clinical terms (e.g., `USG`, `HPHT`, `trimester`, `janin`, `plasenta`, `serviks`, `preeklampsia`, `IGD`) and wraps them in bold Steel Blue spans (`text-brand-indigo-500`) for visual clarity ([`frontend/src/components/ChatBubble.tsx:L12-L44`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ChatBubble.tsx#L12-L44)).

---

## 9. References & Source File Citations

All architectural claims and specifications in this document are directly backed by verified code in the workspace:

1. **FastAPI Gateway & 4-Layer Pipeline**: [`backend/main.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py)
   * Lifespan context & model cleanup: [`backend/main.py:L75-L103`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L75-L103)
   * Reverse proxy IP resolution: [`backend/main.py:L104-L121`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L104-L121)
   * PII masking & anti-injection: [`backend/main.py:L174-L220`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L174-L220)
   * Schemas & Pydantic validation: [`backend/main.py:L221-L299`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L221-L299)
   * System prompts & triage keywords: [`backend/main.py:L303-L392`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L303-L392)
   * Fast-path clinic FAQ resolver: [`backend/main.py:L394-L437`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L394-L437)
   * Safety guardrails & prescription filter: [`backend/main.py:L439-L453`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L439-L453)
   * Main chat consultation handler: [`backend/main.py:L595-L798`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L595-L798)
   * Diagnostic test error endpoints: [`backend/main.py:L850-L884`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L850-L884)
   * Global exception handlers & SPA routing: [`backend/main.py:L907-L976`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L907-L976)
2. **Automated Test Suite (29 Tests)**: [`backend/tests/test_backend.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py)
   * Probes & triage assertions: [`backend/tests/test_backend.py:L21-L107`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L21-L107)
   * Validation & safety assertions: [`backend/tests/test_backend.py:L125-L200`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L125-L200)
   * UU PDP & FAQ assertions: [`backend/tests/test_backend.py:L244-L284`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L244-L284)
   * 4xx & 5xx error tests: [`backend/tests/test_backend.py:L290-L355`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L290-L355)
3. **Frontend Application Root & Routing**: [`frontend/src/App.tsx`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx)
   * URL error parsing: [`frontend/src/App.tsx:L26-L62`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L26-L62)
   * Lazy loading with Suspense: [`frontend/src/App.tsx:L13-L15`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L13-L15), [`frontend/src/App.tsx:L196-L224`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L196-L224)
4. **React Error Boundary**: [`frontend/src/components/ErrorBoundary.tsx`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx)
   * Error lifecycle & fallback render: [`frontend/src/components/ErrorBoundary.tsx:L25-L70`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx#L25-L70)
5. **Comprehensive Error Page Component**: [`frontend/src/components/ErrorPage.tsx`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx)
   * Diagnostic switcher & clinic actions: [`frontend/src/components/ErrorPage.tsx:L48-L250`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx#L48-L250)
6. **Error Catalog Definitions**: [`frontend/src/utils/errorCatalog.ts`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts)
   * 4xx and 5xx error catalog: [`frontend/src/utils/errorCatalog.ts:L24-L172`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/errorCatalog.ts#L24-L172)
7. **Client-Side Image Compression**: [`frontend/src/utils/imageOptimizer.ts`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts)
   * HTML5 canvas downsampling: [`frontend/src/utils/imageOptimizer.ts:L24-L114`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts#L24-L114)
8. **Clinic WhatsApp Integration**: [`frontend/src/utils/clinicConfig.ts`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts)
   * Pre-filled appointment URL builder: [`frontend/src/utils/clinicConfig.ts:L29-L59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts#L29-L59)
9. **API Gateway Client Service**: [`frontend/src/services/apiService.ts`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts)
   * Multi-stage fetch with AbortController: [`frontend/src/services/apiService.ts:L46-L152`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L46-L152)
10. **Multi-Stage Containerization**: [`Dockerfile`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile)
    * Multi-stage build & non-root user: [`Dockerfile:L1-L85`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile#L1-L85)
