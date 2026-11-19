---
title: "MedGemma OB/GYN Consultation Platform"
description: "Enterprise-grade clinical consultation gateway integrating local MedGemma GGUF, Modal serverless GPU vLLM, Google GenAI fallback, negation-aware triage, and Indonesian UU PDP compliance"
---

# MedGemma OB/GYN Consultation Platform
### `medgemma-obgyn-consultation-workspace` (v1.1.0 Hardened & Staging Verified)

[![CI/CD Pipeline](https://github.com/Kokorody/medgemma-Obgyn-Consultation/actions/workflows/ci.yml/badge.svg)](https://github.com/Kokorody/medgemma-Obgyn-Consultation/actions/workflows/ci.yml)
[![Cloud Run](https://img.shields.io/badge/Google_Cloud_Run-asia--southeast2-4285F4.svg?logo=google-cloud&logoColor=white)](https://cloud.google.com/run)
[![Modal](https://img.shields.io/badge/Modal.com-NVIDIA_L4_(24GB)-000000.svg)](https://modal.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.0.1-61DAFB.svg?logo=react&logoColor=black)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.1.14-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Google GenAI](https://img.shields.io/badge/Google_GenAI-Gemini_3.8_Flash-4285F4.svg?logo=google&logoColor=white)](https://aistudio.google.com)
[![Pytest](https://img.shields.io/badge/Pytest-65_Passed-green.svg?logo=pytest&logoColor=white)](https://pytest.org)
[![UU PDP](https://img.shields.io/badge/UU_PDP-No._27%2F2022_Compliant-blue.svg)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

## 1. Project Title & Overview

The **MedGemma OB/GYN Consultation Gateway** is an enterprise-grade, asynchronous clinical consultation platform engineered to provide safe, empathetic, and multi-layered obstetric and gynecological guidance. The architecture integrates local edge-quantized medical models (`MedGemma 4B GGUF`), serverless cloud GPU inference (`MedGemma-1.5-4b-it` via vLLM on Modal NVIDIA L4), and resilient multi-model cloud fallbacks (`Google GenAI Gemini 3.8 Flash` primary, `Gemini 3.5 Flash Lite` gatekeeper & refiner, and `Gemini Flash Latest` secondary). The system is governed by strict concurrency semaphores, deterministic emergency triage heuristics, automated pharmacological safety guardrails, cryptographic stateless session tracking, Server-Sent Events (SSE) live token streaming, and a comprehensive client/server error resilience subsystem.

Built with an asynchronous Python FastAPI ASGI gateway (`backend/main.py:78-196`) and complemented by a React 19 Single Page Application (SPA) (`frontend/src/App.tsx:64-458`), the platform is configured for **Klinik Arissa** in Palembang, Indonesia, under the clinical supervision of **dr. Kemas Anhar, SpOG, MARS**.

### 1.1 Architectural Rationale (The "Why")

Obstetric and gynecological consultations carry asymmetric clinical risk. A missed emergency condition—such as placental abruption, ruptured ectopic pregnancy, eclampsia, or umbilical cord prolapse—leads to catastrophic maternal-fetal mortality within hours. Standard generative AI chatbots pose three critical vulnerabilities in healthcare:
1. **Unpredictable Latency & Hallucination**: Generative neural networks cannot guarantee sub-second classification or 100% precision when evaluating acute emergency red flags.
2. **Alert Fatigue & Negation Blindness**: Naive keyword search triggers false alarms on benign patient phrases such as *"saya tidak mengalami perdarahan"*, eroding patient trust.
3. **Legal & Prescriptive Exposure**: Under Indonesian Medical Board (KKI) regulations and UU Kesehatan No. 17/2023, automated systems cannot impersonate licensed physicians, issue controlled pharmacological regimens, or store identifiable medical records without statutory protection under UU PDP No. 27/2022.
4. **Economics of Community Care**: Private clinics operate on strict IT budgets. The platform is architected around a strict **$30.00 USD / IDR 500,000 monthly hard cap** using scale-to-zero infrastructure (Cloud Run CPU + Modal serverless GPU).

To resolve these challenges, the platform establishes a **deterministic safety floor**: rule-based filters and cryptographic tokens intercept high-risk states before probabilistic LLM reasoning is invoked.

---

## 2. System Architecture & Topology

The platform operates across four logical tiers: Client Interface, Ingress & Security Middleware, the 4-Layer Clinical Decision Pipeline, and the Multi-Cloud Inference Subsystem.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'edgeLabelBackground':'#161b22', 'lineColor': '#8b949e', 'textColor': '#e6edf3' }}}%%
flowchart TD
    classDef darkNode fill:#2d333b,stroke:#6d5dfc,stroke-width:2px,color:#e6edf3;
    classDef alertNode fill:#4a151b,stroke:#e5534b,stroke-width:2px,color:#f85149;
    classDef successNode fill:#1c3d24,stroke:#3fb950,stroke-width:2px,color:#56d364;
    classDef highlightNode fill:#1e3a5f,stroke:#388bfd,stroke-width:2px,color:#79c0ff;

    A["Patient (Mobile Web / Instagram Bio)"] --> B["React 19 SPA (Offscreen Canvas WebP + Web Speech)"]
    B -->|"POST /api/chat (SSE Stream / JSON)"| C["FastAPI Ingress Gateway (backend/main.py)"]

    subgraph SecurityTier ["Security & Ingress Middleware"]
        C --> D["SecurityHeadersMiddleware<br>(CSP, HSTS, DENY, nosniff)"]
        D --> E["Trusted Proxy IP Resolver<br>(Cloud Run GFE & TRUSTED_PROXIES)"]
        E --> F["SlowAPI Rate Limiter<br>(20 req/min per verified client IP)"]
        F --> G["Unicode NFKC & Delimiter Stripper<br>(Anti-Prompt Injection)"]
        G --> H["PII Sanitizer<br>(Mask NIK, BPJS, Cards, Phone)"]
        H --> I["HMAC-SHA256 Token Validator<br>(Turn Cap & 30m Inactivity Timeout)"]
    end

    subgraph ClinicalEngine ["4-Layer Multi-Tier Clinical Decision Pipeline"]
        I --> J{"Layer 1: Emergency Triage<br>(Negation-Aware + C-Section Risk)"}
        J -->|"Match Emergency"| K["Short-Circuit: HTTP 200 / SSE<br>role: system_triage (IGD / 119)"]:::alertNode
        J -->|"No Emergency"| L{"Clinical Symptom Check<br>(Precedence over FAQ)"}

        L -->|"Pure Operational Query"| M{"Layer 1.5: Clinic FAQ Fast-Path<br>(Schedule / USG / WhatsApp)"}
        M -->|"FAQ Match"| O["Immediate Return: HTTP 200 / SSE<br>role: ai (Zero LLM Cost, <1ms)"]:::successNode
        M -->|"No FAQ Match"| ModalityFork{"Input Modality Fork<br>(hasImage == True?)"}
        L -->|"Has Symptoms"| ModalityFork

        ModalityFork -->|"Image Attached"| ImgGate["Image Modality Classifier<br>(Gemini 3.5 Flash Lite Gatekeeper)"]
        ImgGate -->|"USG Sonogram"| USGFlow["USG Physical Redirection<br>dr. Kemas Anhar, SpOG, MARS & WA Link<br>(provider: usg_clinic_guidance)"]:::alertNode
        ImgGate -->|"Non-USG Clinical"| P["Layer 3: Modal GPU MedGemma L4<br>+ Gemini 3.5 Flash Lite Refiner<br>(provider: modal_medgemma)"]:::darkNode
        ImgGate -->|"Other Non-Clinical"| Q["General Chat Handler<br>(ArisMom AI Persona)<br>(provider: gemini_general)"]:::darkNode

        ModalityFork -->|"Text-Only"| TextGate["Text Gatekeeper Classifier<br>(Gemini 3.5 Flash Lite)"]
        TextGate -->|"GENERAL"| Q
        TextGate -->|"MEDICAL"| DirectMed["Single-Pass Direct Medical<br>(Gemini 3.8 Flash, TTFT <350ms)<br>(provider: gemini_direct_medical)"]:::highlightNode

        P --> R["Layer 4: Persona Refiner & Safety<br>(dr. Kemas Supervision Style)"]
        R --> S["Context-Aware Drug Guardrail<br>(Redact Abortifacients / Preserve Warnings)"]
        S --> T["Ultrasound Scan Notice & Disclaimer"]
        DirectMed --> S
    end

    subgraph InferenceSubsystem ["Multi-Cloud Inference Subsystem"]
        P -.-> U["Pathway A: Serverless Modal GPU<br>(vLLM MedGemma L4, Bearer Auth)"]
        P -.-> V["Pathway B: Embedded Local GGUF<br>(llama.cpp CUDA, Semaphore=2)"]
        P -.-> W["Pathway C: Cloud GenAI Fallback<br>(Gemini 3.8 Flash -> Gemini Flash Latest)"]
        DirectMed -.-> W
        ClinicalEngine -.-> X["Hourly Spend Circuit Breaker<br>(Cap: 500 calls/hr)"]
    end

    T --> Y["Response Payload to Patient<br>(SSE Token Stream / JSON Response)"]
    Q --> Y
    O --> Y
    USGFlow --> Y

    class A,B,C,D,E,F,G,H,I,J,L,M,ModalityFork,ImgGate,TextGate,P,Q,R,S,T,U,V,W,X,Y darkNode;
```

---

## 3. Technology Stack & Component Matrix

### 3.1 Technology Evaluation & Tradeoff Rationale

| Technology Dimension | Implemented Solution | Alternative Evaluated | Tradeoff Rationale |
| :--- | :--- | :--- | :--- |
| **GPU Inference Compute** | Modal Serverless vLLM on NVIDIA L4 24GB (`modal_app/serve.py:72-102`) | Dedicated Cloud GPU VM (GCP G2 / AWS g5) | Dedicated GPU VM costs $350–$700/mo regardless of clinic traffic. Modal scales to zero when idle ($0.00 cost) with 5-minute keep-warm (`scaledown_window=300`), costing ~$18.91/mo for 20 consults/day. |
| **Response Delivery** | Server-Sent Events (SSE) Live Token Streaming (`backend/main.py:1265-1766`) | Monolithic synchronous HTTP REST JSON | Reduces perceived Time-to-First-Token (TTFT) from 22s down to <300ms via immediate progressive greeting, followed by real-time token piping directly into the browser. |
| **Inference Concurrency** | `asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)` (`backend/main.py:58`) | Celery / Redis distributed queue | In-process semaphore requires zero Redis/RabbitMQ infrastructure, eliminating operational overhead while protecting edge GPU/CPU memory from concurrency thrashing. |
| **Session Integrity** | Cryptographic Stateless HMAC-SHA256 (`backend/main.py:212-236`) | Persistent Database (PostgreSQL / SQLite) | Eliminates disk storage of identifiable patient medical histories, fulfilling statutory Indonesian UU PDP No. 27/2022 liability and Right to Erasure (`POST /api/privacy/purge`) while guaranteeing tamper-proof turn-caps. |
| **Emergency Triage** | Normalized Regex + Negation Filtering (`backend/main.py:635-702`) | Fine-tuned LLM classifier | Deterministic sub-millisecond execution (<1ms) with 0.0% false-positive rate on negated phrasings, 100.0% recall on emergency red flags, zero token cost, and network-partition resilience. |
| **Client Image Downsampling** | Client-Side Offscreen Canvas WebP (`frontend/src/utils/imageOptimizer.ts:24-126`) | Server-side Pillow / OpenCV resizing | Reduces cellular upload payload from 15MB to <300KB (~98% reduction), enabling reliable image transmission over constrained mobile networks in Palembang. |

### 3.2 Component Details

| Layer | Technology | Primary Package / Version | Architectural Role | Code Reference |
| :--- | :--- | :--- | :--- | :--- |
| **Backend Gateway** | Python ASGI | `python 3.10+` / `fastapi>=0.110.0` | Ingress routing, middleware pipeline, SSE streaming, static asset serving | [`backend/main.py:78-196`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L78-L196) |
| **Serverless GPU Host** | Modal & vLLM | `modal` / `vLLM>=0.7.0` | Serverless NVIDIA L4 GPU execution, OpenAI-compatible `/v1/chat/completions` | [`modal_app/serve.py:22-102`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/modal_app/serve.py#L22-L102) |
| **Data Validation** | Pydantic | `pydantic>=2.6.0` | Strict schema typing, Base64 size limits, MIME validation, PII sanitization | [`backend/main.py:304-409`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L304-L409) |
| **Cloud LLM SDK** | Google GenAI SDK | `google-genai>=0.1.0` | Client for Gemini Gatekeeper, direct medical flow, and live SSE Persona Refiner | [`backend/main.py:64-73`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L64-L73), [`backend/main.py:905-986`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L905-L986) |
| **Fault Resilience** | Tenacity | `tenacity>=8.2.0` | Exponential backoff with jitter on transient 429/503 cloud API errors | [`backend/main.py:905-935`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L905-L935) |
| **Rate Limiting** | SlowAPI | `slowapi>=0.1.9` | Real client IP throttling (`get_real_client_ip`) on `/api/chat` & `/api/warmup` | [`backend/main.py:112-154`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L112-L154) |
| **Frontend Framework**| React | `react^19.0.1` / `react-dom^19.0.1` | Declarative UI state, reactive hooks, virtual DOM reconciler, lazy Suspense | [`frontend/src/App.tsx:64-458`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L64-L458) |
| **Build & Dev Tool** | Vite | `vite^6.2.3` / `@vitejs/plugin-react^5.0.4`| Hot Module Replacement (HMR), tree shaking, dev reverse proxy | [`frontend/vite.config.ts:1-25`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/vite.config.ts#L1-L25) |
| **Styling & Design** | Tailwind CSS | `tailwindcss^4.1.14` / `@tailwindcss/vite`| Utility CSS v4 engine, medical color tokens, glassmorphism, responsive styles | [`frontend/src/index.css:1-120`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/index.css#L1-L120) |
| **Streaming Client** | Fetch Streams | Web Standards (`ReadableStream`) | SSE delta chunk decoding and progressive chat message accumulation | [`frontend/src/services/apiService.ts:116-156`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L116-L156) |
| **Voice Ingress** | Web Speech API | Browser Native (`id-ID`) | Continuous speech-to-text dictation with live interim transcript synchronization | [`frontend/src/components/ChatInput.tsx:50-111`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ChatInput.tsx#L50-L111) |
| **Containerization** | Docker Multi-Stage | `python:3.10-slim-bookworm` + `node:22-bookworm-slim` | Non-root production container (`appuser:10001`) with automated health checks | [`Dockerfile.cloudrun:1-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile.cloudrun#L1-L59) |
| **CI/CD Automation** | GitHub Actions | `ubuntu-latest` / `actions/checkout@v4` | Automated linting, typechecking, frontend build, and Pytest verification | [`.github/workflows/ci.yml:1-50`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/.github/workflows/ci.yml#L1-L50) |

---

## 4. Key Capabilities & Hardened Subsystems

### 4.1 Negation-Aware Obstetric Triage (`backend/main.py:635-702`)
The triage engine normalizes Indonesian colloquial spelling variants (`perdarahan`, `pendarahan`, `ketuban ngucur`, `rembes`) and inspects a 5-word window preceding any trigger phrase for negation particles (`tidak`, `bukan`, `belum`, `tanpa`). If negated, emergency alarms are suppressed to avoid false-positive panic. Additionally, high-risk clinical context (gestational age $\ge 28$ weeks + prior Caesarean scar presenting acute severe abdominal pain) triggers automatic uterine rupture emergency triage.

### 4.2 Clinic Fast-Path FAQ Intercept (`backend/main.py:729-775`)
Operational inquiries (operating hours: Monday–Saturday 20:00–22:00 WIB, Klinik Arissa address on Jl. Demang Lebar Daun Palembang, USG 2D/4D pricing, WhatsApp registration) are intercepted deterministically via regex. The response returns in $<200\text{ms}$ with zero LLM inference cost. If clinical distress keywords (`nyeri`, `kram`, `flek`, `pusing`, `mual`, `janin`) appear alongside FAQ terms, clinical evaluation takes strict precedence over the FAQ fast-path (`backend/main.py:1274-1280`, `1794-1805`).

### 4.3 Pipelined Streaming Option A (`backend/main.py:1265-1766`)
To eliminate the 20-second silence typical of medical LLMs, the platform implements **Pipelined Streaming**:
1. **Immediate Acknowledgment (<300ms)**: The backend streams a warm greeting to reassure the patient while inference initializes (`backend/main.py:1364-1365`).
2. **Background Clinical Extraction**: MedGemma on Modal NVIDIA L4 extracts clinical facts in the background (`backend/main.py:1375-1413`).
3. **Live SSE Persona Refiner**: Gemini 3.5 Flash Lite streams the empathetic ArisMom advice in real-time (`backend/main.py:1420-1489`).

### 4.4 Fast Single-Pass Fallback, Spend Breaker & Abuse Protections (`backend/main.py:1148-1160`, `1500-1598`)
The client enforces an 85-second `AbortController` timeout (`frontend/src/services/apiService.ts:89`). If Modal GPU is cold or unreachable, the gateway activates a **Unified Single-Pass Gemini Fallback** (`backend/main.py:1500-1598`) that extracts clinical reasoning and generates refined persona advice in ~7 seconds, keeping cold responses within the 85s client budget and eliminating HTTP 504 Gateway Timeouts. An hourly spend limiter (`MAX_GEMINI_REQUESTS_PER_HOUR = 500`, `backend/main.py:1148-1160`) is wired into `call_gemini()`, `stream_generator()`, and synchronous `chat_consultation()` (`backend/main.py:954`, `1287`, `1807`), returning a direct clinic WhatsApp redirect when tripped. Additionally, `/api/warmup` is rate-limited to `2/minute` (`backend/main.py:1085`) and landing-page auto-warmup pings are disabled (`frontend/src/App.tsx:244-253`); on Cloud Run, `get_real_client_ip` reads the GFE-appended last `X-Forwarded-For` IP (`backend/main.py:134-138`), non-production responses emit `X-Robots-Tag: noindex, nofollow` (`backend/main.py:185-186`), and `/api/test/error/{code}` returns 404 when `ENVIRONMENT=production` (`backend/main.py:2197-2198`).

### 4.5 Cryptographic Stateless HMAC Session Tokens (`backend/main.py:212-236`)
Sessions are tracked via signed HMAC-SHA256 tokens (`<payload_b64>.<signature>`). The payload contains `{sid, iat, cnt}`. The server validates:
1. **Turn limit**: Sessions exceeding 30 turns return `role: "system_limit"` directing the patient to human clinic consultation.
2. **Inactivity timeout**: Inactivity exceeding 30 minutes triggers HTTP 403 Forbidden, protecting sensitive medical history on shared devices.

### 4.6 Context-Aware Drug Guardrail (`backend/main.py:797-813`)
The drug filter intercepts Indonesian abortifacients (`cytotec`, `misoprostol`, `gastrul`, `mifepristone`, `obat pelancar haid`, `obat penggugur`), NSAIDs in pregnancy (`ibuprofen`), and scheduled antibiotics. Protective clinical warnings (e.g., *"jangan minum misoprostol karena berbahaya"*) are explicitly preserved, while unprompted prescriptive recommendations or dosages are redacted and replaced with a medical disclaimer.

### 4.7 UU PDP No. 27/2022 Privacy Compliance (`backend/main.py:241-262`)
Automatic regex sanitization redacts:
* 16-digit Indonesian National IDs (NIK) $\to$ `[NIK_DIRAHASIAKAN]`
* 13-digit BPJS Kesehatan card numbers $\to$ `[BPJS_DIRAHASIAKAN]`
* 10–14 digit mobile numbers $\to$ `[NOMOR_HP_DIRAHASIAKAN]`
* 13–19 digit credit/debit card numbers $\to$ `[KARTU_KREDIT_DIRAHASIAKAN]`
* Legal disclosures for minor consent (Pasal 25) and cross-border cloud processing (Pasal 56) are embedded in [`frontend/src/components/TermsPrivacyModal.tsx:35-251`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L251), and patient image upload components display explicit PII-cropping advisories ([`frontend/src/components/ChatInput.tsx:189-191`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ChatInput.tsx#L189-L191), [`frontend/src/components/OnboardingForm.tsx:493`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/OnboardingForm.tsx#L493)).

### 4.8 Multi-Tier Modality Routing & Direct Medical Stream (`backend/main.py:999-1062`, `1622-1702`, `2068-2121`)
To maximize clinical safety and prevent GPU exhaustion:
1. **Text-Only Medical Consultations**: Route directly to single-pass `Gemini 3.8 Flash` (`provider: gemini_direct_medical`), achieving $<350\text{ms}$ TTFT with zero GPU cold start and zero token spend on Modal L4.
2. **Ultrasound (USG) Sonogram Uploads**: Triaged by `Gemini 3.5 Flash Lite` (failing safe conservatively to `"USG"` on ambiguity or classifier error at `backend/main.py:1042, 1048` unless explicit non-USG symptoms are stated) and immediately redirected to in-person clinical consultation with dr. Kemas Anhar, SpOG, MARS with a direct WhatsApp reservation link (`provider: usg_clinic_guidance`), preventing autonomous diagnostic errors on sonograms.
3. **Non-USG Clinical Images**: Images of dermatological or postoperative symptoms route through Modal NVIDIA L4 MedGemma-1.5-4b-it (`provider: modal_medgemma`) paired with Gemini 3.5 Flash Lite Persona Refiner.

---

## 5. Core Algorithms & Logic Flow

### 5.1 End-to-End Fallback & Streaming Execution Lifecycle

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2d333b', 'actorBkg': '#2d333b', 'actorBorder': '#6d5dfc', 'actorTextColor': '#e6edf3', 'signalColor': '#8b949e', 'signalTextColor': '#e6edf3', 'labelBoxBkgColor': '#161b22', 'labelBoxBorderColor': '#30363d', 'labelTextColor': '#e6edf3' }}}%%
sequenceDiagram
    autonumber
    actor Patient as Mommy (User)
    participant UI as React 19 SPA (App.tsx)
    participant GW as FastAPI Gateway (/api/chat)
    participant Triage as Emergency & FAQ Engine
    participant Gate as Gatekeeper (Gemini 3.5 Flash Lite)
    participant Modal as Modal vLLM (NVIDIA L4)
    participant GenAI as Google GenAI (3.8 Flash / 3.5 Flash Lite)
    participant Guard as Drug Guardrail & Persona

    Patient->>UI: Submits Symptoms & SBAR Context
    UI->>GW: POST /api/chat (stream=true, sessionToken)
    GW->>GW: Verify HMAC Token & Inactivity (backend/main.py:212-236)
    GW->>Triage: evaluate_emergency_triage (backend/main.py:635-702)
    
    alt Emergency Red Flag Detected
        Triage-->>UI: SSE Event: {role: "system_triage", IGD / 119 Dial CTA}
    else Routine Clinical Flow
        alt Modality Fork: Image Attached (hasImage == True)
            GW->>Gate: classify_image_modality (backend/main.py:999-1048)
            alt Image == "USG" (Sonogram)
                Gate-->>GW: Classification: USG
                GW->>GenAI: Stream USG Guidance (dr. Kemas Anhar, SpOG, MARS & WA Booking)
                GenAI-->>UI: Stream live SSE deltas (provider: usg_clinic_guidance)
            else Image == "NON_USG_CLINICAL"
                GW-->>UI: SSE Immediate Chunk: "Halo Mommy, kami di Klinik Arissa..." (<300ms)
                alt Modal vLLM Available (Warm Container)
                    GW->>Modal: POST /v1/chat/completions (timeout=50s)
                    Modal-->>GW: Raw clinical facts
                    GW->>GenAI: Stream Persona Refiner (Gemini 3.5 Flash Lite)
                    GenAI-->>UI: Stream live SSE token deltas (ArisMom WhatsApp tone)
                else Modal Cold / Down / Timeout
                    GW->>GenAI: Single-Pass Fast Fallback (GEMINI_UNIFIED_FALLBACK_PROMPT)
                    GenAI-->>UI: Stream combined clinical advice (~7s)
                end
            end
        else Modality Fork: Text-Only Query
            GW->>Gate: classify_gatekeeper (backend/main.py:1050-1062)
            alt Route == "MEDICAL"
                GW->>GenAI: Single-Pass Direct Medical Stream (GEMINI_DIRECT_MEDICAL_PROMPT)
                GenAI-->>UI: Stream live SSE deltas (<350ms TTFT, provider: gemini_direct_medical)
            else Route == "GENERAL"
                GW->>GenAI: Stream General Chat (ArisMom Persona)
                GenAI-->>UI: Stream live SSE deltas (provider: gemini_general)
            end
        end
        
        GW->>Guard: enforce_safety_guardrails(response) (backend/main.py:797-813)
        GW-->>UI: SSE Done Event: {done: true, sessionToken: new_token, meta: {provider, latency_ms, streamed_tokens}}
        UI-->>Patient: Render Complete Bubble with Medical Highlights
    end
```

### 5.2 Algorithmic Pseudocode

#### Negation-Aware Obstetric Triage
```python
# Traced from backend/main.py:635-702 (evaluate_emergency_triage)
def evaluate_emergency_triage(user_query, patient_context, history):
    normalized_text = normalize_spelling(user_query.lower())
    
    # 1. Multi-turn scan including initial intake complaint
    scan_corpus = [normalized_text]
    if patient_context and patient_context.keluhanUtama:
        scan_corpus.append(normalize_spelling(patient_context.keluhanUtama.lower()))
    
    # 2. Check for emergency keywords with negation suppression
    for text in scan_corpus:
        for keyword in TRIAGE_KEYWORDS:
            for match in re.finditer(r"\b" + keyword + r"\b", text):
                preceding_words = text[:match.start()].split()[-5:]
                if any(neg in preceding_words for neg in NEGATION_PREFIXES):
                    continue  # Negated: e.g., 'tidak ada perdarahan'
                return EmergencyResult(is_emergency=True, reason=keyword)
                
    # 3. High-Risk Obstetric Context: Prior C-Section + 3rd Trimester + Severe Pain
    if patient_context:
        is_third_trimester = (patient_context.usiaKehamilanMinggu or 0) >= 28
        has_csection_scar = bool(patient_context.riwayatCaesar)
        has_severe_pain = any(p in normalized_text for p in ["nyeri hebat", "perut kencang"])
        if is_third_trimester and has_csection_scar and has_severe_pain:
            return EmergencyResult(is_emergency=True, reason="risiko_ruptur_uteri")
            
    return EmergencyResult(is_emergency=False)
```

#### Multi-Tier Streaming Router & Live Generation
```python
# Traced from backend/main.py:1265-1766 (chat_consultation stream generator)
async def stream_generator():
    # 1. Branch: USG Image Upload -> Physical Clinic Redirection
    if has_image and image_modality == "USG":
        cfg = {"system_instruction": USG_APPOINTMENT_GUIDANCE_PROMPT, "temperature": 0.4}
        if "2.5" in GEMINI_MODEL:
            cfg["thinking_config"] = {"thinking_budget": 0}
        stream_obj = await genai_client.aio.models.generate_content_stream(
            model=GEMINI_MODEL,
            contents=usg_input,
            config=cfg
        )
        async for chunk in stream_obj:
            yield sse_token(chunk.text)
        yield sse_done(session_token, meta={"provider": "usg_clinic_guidance"})
        return

    # 2. Branch: Text-Only Medical -> Single-Pass Direct Medical Stream (<350ms TTFT)
    if not has_image and is_medical:
        cfg = {"system_instruction": GEMINI_DIRECT_MEDICAL_PROMPT, "temperature": 0.4}
        if "2.5" in GEMINI_MODEL:
            cfg["thinking_config"] = {"thinking_budget": 0}
        stream_obj = await genai_client.aio.models.generate_content_stream(
            model=GEMINI_MODEL,
            contents=direct_medical_input,
            config=cfg
        )
        async for chunk in stream_obj:
            yield sse_token(chunk.text)
        yield sse_done(session_token, meta={"provider": "gemini_direct_medical"})
        return

    # 3. Branch: Non-USG Clinical Image -> Modal MedGemma GPU + Gemini Persona Refiner
    yield sse_token(f"Halo {salutation}, kami di Klinik Arissa memahami kekhawatiran terkait keluhan... 😊\n\n")
    try:
        raw_facts = await httpx_post(MODAL_LLM_URL, timeout=min(MODAL_TIMEOUT_SEC, 60.0), json=medgemma_payload)
    except Exception:
        # Falls back to single-pass GEMINI_UNIFIED_FALLBACK_PROMPT stream
        ...

    cleaned_facts = clean_clinical_output(raw_facts)
    stream_obj = await genai_client.aio.models.generate_content_stream(
        model=REFINER_MODEL,
        contents=refiner_input,
        config={"system_instruction": REFINER_PROMPT, "temperature": 0.5}
    )
    async for chunk in stream_obj:
        yield sse_token(chunk.text)

    yield sse_token(disclaimer)
    yield sse_done(session_token, meta={"provider": "modal_medgemma"})
```

---

## 6. Getting Started & Installation

### 6.1 Prerequisites
* **Operating System**: Linux (Ubuntu 22.04+), macOS, or Windows 10/11.
* **Python**: Version `3.10` or higher (`python --version`).
* **Node.js**: Version `20.x` or `22.x LTS` (`node --version`) and `npm`.
* **Modal CLI (Optional for Cloud GPU)**: Configured via `python -m modal setup`.
* **Google Gemini API Key**: Acquired from [Google AI Studio](https://aistudio.google.com/) for Gatekeeper classification and persona streaming.

### 6.2 Local Development Setup

#### Step 1: Clone Repository & Configure Environment
```bash
git clone https://github.com/Kokorody/medgemma-Obgyn-Consultation.git
cd medgemma-Obgyn-Consultation

# Copy environment template
cp .env.example .env
```

#### Step 2: Configure Python Virtual Environment
```bash
# Create and activate virtual environment
python -m venv .venv

# On Linux / macOS:
source .venv/bin/activate
# On Windows PowerShell:
.venv\Scripts\Activate.ps1

# Upgrade packaging tools & install dependencies
pip install --upgrade pip setuptools wheel
pip install -r backend/requirements.txt
```

#### Step 3: Install Frontend Dependencies
```bash
npm install
```

#### Step 4: Run Development Servers
```bash
# Terminal 1: Backend ASGI Server (Port 8000)
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2: Frontend Development Server (Port 3000)
npm run dev
```

Visit **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 7. Environment Variables Reference

| Variable Name | Required? | Default / Fallback | Type | System Impact & Code Source |
| :--- | :--- | :--- | :--- | :--- |
| `ENVIRONMENT` | Optional | `development` | `string` | Controls `X-Robots-Tag: noindex` (`!= production`), CORS warning, and disables `/api/test/error/*` in `production` (`backend/main.py:52, 185, 2197`). |
| `PORT` | Optional | `8080` (Docker) / `8000` (Dev) | `integer` | ASGI HTTP binding port (`Dockerfile.cloudrun:22, 59`). |
| `ALLOWED_ORIGINS` | Optional | `*` (wildcard in dev) | `string` | CORS allowed origins header (`backend/main.py:47-55`). |
| `LOG_LEVEL` | Optional | `INFO` | `string` | Python standard logger verbosity level (`backend/main.py:28`). |
| `RATE_LIMIT_CHAT` | Optional | `20/minute` | `string` | SlowAPI IP rate limiting window (`backend/main.py:45`). |
| `TRUSTED_PROXIES` | Optional | `127.0.0.1,::1,localhost,testclient` | `string` | Comma-delimited list of trusted proxy IPs/CIDRs (`backend/main.py:108-110`). |
| `SESSION_SECRET_KEY` | **Required in Prod** | `medgemma-klinic-arissa-session...` | `string` | Secret key for signing HMAC-SHA256 session tokens (`backend/main.py:209`). |
| `SESSION_INACTIVITY_TIMEOUT_SEC`| Optional | `1800` (30 minutes) | `integer` | UU PDP inactivity session expiration (`backend/main.py:210`). |
| `GEMINI_API_KEY` | **Required for Cloud** | `""` (empty string) | `string` | Google GenAI SDK authentication key (`backend/main.py:40`). |
| `GATEKEEPER_MODEL` | Optional | `gemini-3.5-flash-lite` | `string` | Gatekeeper triage and image modality classifier (`backend/main.py:41`). |
| `REFINER_MODEL` | Optional | `gemini-3.5-flash-lite` | `string` | Persona refiner model for non-USG clinical observations (`backend/main.py:42`). |
| `GEMINI_MODEL` | Optional | `gemini-3.8-flash` | `string` | Direct medical single-pass consultations and general chat (`backend/main.py:43`). |
| `GEMINI_FALLBACK_MODEL` | Optional | `gemini-flash-latest` | `string` | Secondary cloud failover model (`backend/main.py:44`). |
| `MAX_GEMINI_REQUESTS_PER_HOUR` | Optional | `500` | `integer` | Spend circuit breaker threshold (`backend/main.py:1148-1160`). |
| `MODAL_LLM_URL` | Optional | `""` | `string` | Remote Modal vLLM `/v1/chat/completions` endpoint (`backend/main.py:1375`). |
| `MODAL_LLM_MODEL` | Optional | `google/medgemma-1.5-4b-it` | `string` | Target model ID sent to Modal vLLM (`backend/main.py:1376`). |
| `MODAL_API_KEY` | Optional | `""` | `string` | Bearer token for authenticating to Modal vLLM (`backend/main.py:1377`). |
| `MODAL_TIMEOUT_SEC` | Optional | `50.0` | `float` | Timeout budget for Modal inference requests (`backend/main.py:1378`). |
| `INFERENCE_TEMPERATURE` | Optional | `0.1` | `float` | Sampling temperature for Modal MedGemma clinical extraction (`backend/main.py:1379`). |
| `INFERENCE_MAX_TOKENS` | Optional | `800` | `integer` | Max completion tokens for clinical reasoning (`backend/main.py:1380`). |
| `VITE_CLINIC_WA_NUMBER` | Optional | `6281274624399` | `string` | WhatsApp business phone number for Clinic Arissa (`frontend/src/utils/clinicConfig.ts:12`). |

---

## 8. Available Scripts

| Command | Working Directory | Description |
| :--- | :--- | :--- |
| `npm run dev` | Workspace Root | Starts Vite frontend dev server on port 3000 (`-w frontend`). |
| `npm run dev:backend` | Workspace Root | Launches FastAPI backend with auto-reload on port 8000. |
| `npm run build` | Workspace Root | Compiles production React bundle into `frontend/dist/`. |
| `npm run lint` | Workspace Root | Executes TypeScript compiler checks (`tsc --noEmit`). |
| `python -m pytest backend/tests/ -v` | Workspace Root | Runs the complete 65-test verification harness. |
| `python -m pytest backend/tests/ -k "test_streaming"` | Workspace Root | Executes the SSE streaming test cases. |
| `python scripts/smoke_test.py --url <URL>` | Workspace Root | Executes 11 live end-to-end smoke assertions across 10 sections (including USG clinic redirection). |
| `.\scripts\deploy_staging.ps1` / `./scripts/deploy_staging.sh` | Workspace Root | Automated build, push, and deployment to Cloud Run Staging. |
| `.\scripts\deploy_prod.ps1` | Workspace Root | Promotes tested staging image directly to Production. |

---

## 9. Automated Testing & Verification Benchmark

The platform incorporates an automated verification test suite comprising **65 passed tests** across unit, integration, failure-injection, adversarial evaluation, multi-tier routing, and SSE streaming suites:

```bash
python -m pytest backend/tests/ -v
```

```
============================= test session starts =============================
platform win32 -- Python 3.14.4, pytest-9.1.1, pluggy-1.6.0
collected 65 items

backend/tests/test_adversarial_verification.py::test_adversarial_spoofed_forwarded_headers PASSED [  1%]
backend/tests/test_adversarial_verification.py::test_adversarial_oversized_and_malformed_image PASSED [  3%]
backend/tests/test_adversarial_verification.py::test_adversarial_forged_history_roles PASSED [  4%]
backend/tests/test_adversarial_verification.py::test_adversarial_injection_payloads_in_query_and_context PASSED [  6%]
backend/tests/test_adversarial_verification.py::test_adversarial_drug_redaction_evasion_bypass PASSED [  7%]
backend/tests/test_adversarial_verification.py::test_triage_evaluation_set_50_phrasings PASSED [  9%]
backend/tests/test_adversarial_verification.py::test_failure_injection_lm_studio_down PASSED [ 10%]
backend/tests/test_adversarial_verification.py::test_failure_injection_gemini_503_and_429 PASSED [ 12%]
backend/tests/test_adversarial_verification.py::test_failure_injection_hung_local_inference PASSED [ 13%]
backend/tests/test_adversarial_verification.py::test_failure_injection_client_disconnect_resilience PASSED [ 15%]
backend/tests/test_backend.py::test_liveness_probe PASSED                [ 16%]
backend/tests/test_backend.py::test_readiness_probe PASSED               [ 18%]
backend/tests/test_backend.py::test_emergency_triage_keywords PASSED     [ 20%]
backend/tests/test_backend.py::test_clinic_schedule_regex PASSED         [ 21%]
backend/tests/test_backend.py::test_build_clinical_context PASSED        [ 23%]
backend/tests/test_backend.py::test_clean_clinical_output PASSED         [ 24%]
backend/tests/test_backend.py::test_chat_endpoint_validation_empty_history PASSED [ 26%]
backend/tests/test_backend.py::test_chat_endpoint_emergency_triage PASSED [ 27%]
backend/tests/test_backend.py::test_chat_endpoint_schedule_intercept PASSED [ 29%]
backend/tests/test_backend.py::test_chat_endpoint_oversized_image_validation PASSED [ 30%]
backend/tests/test_backend.py::test_chat_endpoint_unsupported_mime_type_validation PASSED [ 32%]
backend/tests/test_backend.py::test_safety_guardrail_prescription_redaction PASSED [ 33%]
backend/tests/test_backend.py::test_chat_endpoint_graceful_degradation PASSED [ 35%]
backend/tests/test_backend.py::test_security_headers_present PASSED      [ 36%]
backend/tests/test_backend.py::test_sanitize_user_input_prompt_injection PASSED [ 38%]
backend/tests/test_backend.py::test_get_real_client_ip_resolution PASSED [ 40%]
backend/tests/test_backend.py::test_spa_static_files_and_manifest PASSED [ 41%]
backend/tests/test_backend.py::test_mask_sensitive_pii PASSED            [ 43%]
backend/tests/test_backend.py::test_privacy_purge_endpoint PASSED        [ 44%]
backend/tests/test_backend.py::test_clinic_faq_resolution_fast_path PASSED [ 46%]
backend/tests/test_backend.py::test_api_404_returns_structured_json PASSED [ 47%]
backend/tests/test_backend.py::test_client_error_400 PASSED              [ 49%]
backend/tests/test_backend.py::test_client_error_403 PASSED              [ 50%]
backend/tests/test_backend.py::test_client_error_429_rate_limit PASSED   [ 52%]
backend/tests/test_backend.py::test_server_error_500_global_exception_handler PASSED [ 53%]
backend/tests/test_backend.py::test_server_error_502_bad_gateway PASSED  [ 55%]
backend/tests/test_backend.py::test_server_error_503_service_unavailable PASSED [ 56%]
backend/tests/test_backend.py::test_server_error_504_gateway_timeout PASSED [ 58%]
backend/tests/test_backend.py::test_spa_browser_route_404_serves_html PASSED [ 60%]
backend/tests/test_backend.py::test_emergency_triage_negation_awareness PASSED [ 61%]
backend/tests/test_backend.py::test_emergency_triage_high_risk_csection PASSED [ 63%]
backend/tests/test_backend.py::test_emergency_triage_multi_turn_history PASSED [ 64%]
backend/tests/test_backend.py::test_clinical_symptom_precedence_over_faq PASSED [ 66%]
backend/tests/test_backend.py::test_protective_drug_warning_preserved PASSED [ 67%]
backend/tests/test_backend.py::test_indonesian_abortifacient_redaction PASSED [ 69%]
backend/tests/test_backend.py::test_lmstudio_proxy_endpoint_disabled_by_default PASSED [ 70%]
backend/tests/test_backend.py::test_hmac_session_token_validation_and_turn_cap PASSED [ 72%]
backend/tests/test_backend.py::test_hmac_session_inactivity_timeout_403 PASSED [ 73%]
backend/tests/test_backend.py::test_clinic_config_endpoint_and_realtime_status PASSED [ 75%]
backend/tests/test_backend.py::test_bpjs_kesehatan_pii_masking PASSED    [ 76%]
backend/tests/test_backend.py::test_gemini_spend_budget_circuit_breaker PASSED [ 78%]
backend/tests/test_backend.py::test_classify_image_modality_conservative_fallback PASSED [ 80%]
backend/tests/test_backend.py::test_modal_failure_injection_fallback_to_gemini PASSED [ 81%]
backend/tests/test_backend.py::test_modal_inference_success PASSED       [ 83%]
backend/tests/test_backend.py::test_streaming_emergency_triage PASSED    [ 84%]
backend/tests/test_backend.py::test_streaming_clinic_faq PASSED          [ 86%]
backend/tests/test_backend.py::test_streaming_medical_modal_vllm PASSED  [ 87%]
backend/tests/test_backend.py::test_text_only_medical_query_bypasses_modal PASSED [ 89%]
backend/tests/test_backend.py::test_usg_image_query_redirection_to_clinic PASSED [ 90%]
backend/tests/test_backend.py::test_non_usg_clinical_image_routes_to_modal_and_refiner PASSED [ 92%]
backend/tests/test_backend.py::test_other_non_clinical_image_flow PASSED [ 93%]
backend/tests/test_backend.py::test_streaming_modal_failure_triggers_single_pass_unified_fallback PASSED [ 95%]
backend/tests/test_backend.py::test_warmup_endpoint PASSED               [ 96%]
backend/tests/test_backend.py::test_clean_clinical_output_truncation_safety_net PASSED [ 98%]
backend/tests/test_backend.py::test_build_medgemma_inference_messages_structure PASSED [100%]

======================= 65 passed, 4 warnings in 3.11s =======================
```

### 9.1 Indonesian Clinical Triage Benchmark
In `backend/tests/test_adversarial_verification.py:228`, the triage algorithm was subjected to a 50-case benchmark covering obstetric emergency phrasings in formal Indonesian, Palembang regional terms (*"ngucur"*, *"darah seger"*), and negation patterns:
* **Recall on High-Risk Emergencies**: **100.0% (35/35)**
* **False-Positive Rate on Negated/Benign Phrasings**: **0.0% (0/15)**

---

## 10. Containerization & Production Deployment

The platform is packaged in a production-ready multi-stage slim [`Dockerfile.cloudrun`](./Dockerfile.cloudrun) enforcing non-root security (`appuser:appgroup`, UID 10001) optimized for Google Cloud Run:

```dockerfile
# Multi-stage outline from Dockerfile.cloudrun:1-59
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci || npm install
COPY frontend/ ./
RUN npm run build

FROM python:3.10-slim-bookworm AS runtime
WORKDIR /app
RUN groupadd -g 10001 appgroup && useradd -u 10001 -g appgroup -m -s /bin/bash appuser
COPY backend/requirements.txt ./backend/
RUN grep -v "llama-cpp-python" ./backend/requirements.txt > ./backend/requirements.cloudrun.txt && \
    pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r ./backend/requirements.cloudrun.txt
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist
COPY backend/main.py ./backend/
USER appuser
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:${PORT:-8080}/healthz || exit 1
CMD exec uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8080} --timeout-keep-alive 120 --timeout-graceful-shutdown 30
```

### 10.1 Cloud Run Production Promotion
To promote the staging image to production:
```powershell
# Promotes tested staging container digest directly to medgemma-prod
.\scripts\deploy_prod.ps1
```

---

## 11. Diagnostic Troubleshooting & Error Catalog

The platform implements structured error responses for both client (`4xx`) and server (`5xx`) failure states (`frontend/src/utils/errorCatalog.ts:24-224`):

| HTTP Status | Category | Architectural Root Cause | System Behavior & User Recovery Path | Code Source |
| :--- | :--- | :--- | :--- | :--- |
| **400 Bad Request** | Client (4xx) | Missing `chatHistory` array or invalid payload structure. | Returns structured JSON error. Client prompts user to verify input. | [`backend/main.py:1173-1174`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1173-L1174), [`backend/main.py:2199-2200`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2199-L2200) |
| **403 Forbidden** | Client (4xx) | Inactivity timeout (>30 min) or forged HMAC session token. | Session locked to protect confidential patient health data under UU PDP. User directed to "Mulai Sesi Baru". | [`backend/main.py:1187-1200`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1187-L1200), [`backend/main.py:2203-2204`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2203-L2204) |
| **404 Not Found** | Client (4xx) | Unmapped API endpoint, disabled `/api/test/error/*` in prod, or SPA route. | `/api/*` returns JSON; browser navigation renders React `ErrorPage` with 1-click home navigation and WhatsApp booking. | [`backend/main.py:2197-2198`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2197-L2198), [`backend/main.py:2250-2272`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2250-L2272) |
| **422 Unprocessable** | Client (4xx) | Image upload exceeds 5MB or contains unsupported MIME format. | Pydantic validation rejects payload before inference; client canvas downsampler prevents this automatically. | [`backend/main.py:326-338`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L326-L338), [`backend/main.py:2207-2208`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2207-L2208) |
| **429 Rate Limit** | Client (4xx) | Client IP exceeds 20 requests/min on `/api/chat` (or 2/min on `/api/warmup`). | SlowAPI returns HTTP 429 with `Retry-After: 60`. UI displays empathetic countdown toast without clearing draft. | [`backend/main.py:1085`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1085), [`backend/main.py:1163`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1163), [`backend/main.py:2275-2292`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2275-L2292) |
| **500 Server Error** | Server (5xx) | Uncaught runtime Python exception. | `global_500_exception_handler` suppresses stack traces to prevent PII leakage. Logs sanitized error internally. | [`backend/main.py:2295-2319`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2295-L2319) |
| **502 Bad Gateway** | Server (5xx) | Upstream inference server (Modal GPU or LM Studio) dropped connection. | Gateway catches connection drop and attempts fast single-pass cloud failover. | [`backend/main.py:1412-1413`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1412-L1413), [`backend/main.py:2225-2226`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2225-L2226) |
| **503 Unavailable** | Server (5xx) | Gemini API key unconfigured, hourly spend breaker tripped, or all AI providers down. | Informs user system is undergoing maintenance or redirects to Klinik Arissa WhatsApp. | [`backend/main.py:948-958`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L948-L958), [`backend/main.py:2227-2228`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2227-L2228) |
| **504 Timeout** | Server (5xx) | Pipeline processing exceeds deadline budget. | Backend single-pass fallback triggers at `50.0s` (`MODAL_TIMEOUT_SEC`) before client 85s AbortController fires. | [`backend/main.py:1500-1598`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1500-L1598), [`backend/main.py:2229-2230`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L2229-L2230) |

---

## 12. Clinical Safety Disclaimer & Ethical Guidelines

> [!IMPORTANT]
> **STATUTORY CLINICAL NOTICE (Klinik Arissa & dr. Kemas Anhar, SpOG, MARS)**:
> 
> The **MedGemma OB/GYN Consultation Gateway** is an artificial intelligence-assisted educational and triage support tool. It is **NOT** an autonomous diagnostic system and does **NOT** establish a formal physician-patient relationship.
> 
> 1. **Zero-Prescription Compliance**: The platform never prescribes scheduled pharmaceuticals, abortifacients, or antibiotics ([`backend/main.py:797-813`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L797-L813)).
> 2. **Emergency Floor**: Obstetric red flags (severe hemorrhage, amniotic fluid loss, eclampsia, acute severe pain) immediately direct the patient to the nearest emergency room (IGD / 119) ([`backend/main.py:635-702`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L635-L702)).
> 3. **Supervised Persona**: The AI persona is defined as **ArisMom AI — Asisten Virtual Edukasi & Triase Klinik Arissa** under the supervision of dr. Kemas Anhar, SpOG, MARS ([`backend/main.py:423-560`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L423-L560)).
> 4. **Ultrasound Transparency**: The system explicitly disclaims automated diagnostic interpretation of ultrasound images ([`backend/main.py:533-560`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L533-L560), [`backend/main.py:1303-1360`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L1303-L1360)).

---

## 13. References & Verified Source File Citations

All architectural claims, line numbers, and security mechanisms are verified against the repository implementation:

1. **FastAPI ASGI Gateway & Security Pipeline**: [`backend/main.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py)
   * Ingress semaphore: `backend/main.py:58` (`inference_semaphore`)
   * Lifespan context: `backend/main.py:78-105` (`lifespan`)
   * Trusted proxy & Cloud Run GFE IP verification: `backend/main.py:112-141` (`get_real_client_ip`)
   * Security headers, CSP & `X-Robots-Tag`: `backend/main.py:176-196` (`add_security_headers`)
   * HMAC session token engine: `backend/main.py:212-236` (`create_session_token`, `verify_session_token`)
   * PII masking (NIK, BPJS, Cards, Phone, Email): `backend/main.py:241-262` (`mask_sensitive_pii`)
   * Unicode NFKC sanitization: `backend/main.py:264-302` (`sanitize_user_input`)
   * Emergency triage engine: `backend/main.py:635-702` (`evaluate_emergency_triage`)
   * Clinic FAQ fast-path router: `backend/main.py:729-775` (`resolve_clinic_faq`)
   * Context-aware drug guardrail: `backend/main.py:797-813` (`enforce_safety_guardrails`)
   * Clean clinical output formatting: `backend/main.py:843-858` (`clean_clinical_output`)
   * Cloud GenAI with Tenacity backoff: `backend/main.py:905-986` (`_execute_genai_call_with_retry`, `call_gemini`)
   * Image modality classifier (conservative USG fallback): `backend/main.py:999-1048` (`classify_image_modality`)
   * Gatekeeper text classifier: `backend/main.py:1050-1062` (`classify_gatekeeper`)
   * Health probes: `backend/main.py:1067-1082` (`/healthz`, `/api/healthz`, `/ready`, `/api/ready`)
   * Rate-limited warmup background task: `backend/main.py:1084-1108` (`/api/warmup`)
   * Privacy purge endpoint: `backend/main.py:1110-1121` (`/api/privacy/purge`)
   * Real-time clinic config endpoint: `backend/main.py:1123-1144` (`get_clinic_config`)
   * Spend circuit breaker: `backend/main.py:1148-1160` (`check_gemini_spend_budget`)
   * Main chat consultation handler: `backend/main.py:1164-2121` (`chat_consultation`)
   * Server-Sent Events live streaming: `backend/main.py:1265-1766` (`stream_generator`)
   * USG clinic guidance stream: `backend/main.py:1303-1360` (`provider: usg_clinic_guidance`)
   * Modal MedGemma + Gemini Refiner stream: `backend/main.py:1363-1498` (`provider: modal_medgemma`)
   * Fast Single-Pass Gemini Fallback: `backend/main.py:1500-1598` (`provider: gemini_fallback`)
   * Single-Pass Direct Medical Stream: `backend/main.py:1623-1702` and `2068-2121` (`provider: gemini_direct_medical`)
   * Gated LM Studio proxy: `backend/main.py:2127-2186` (`chat_completions`)
   * Diagnostic test error endpoints (prod-gated): `backend/main.py:2191-2232` (`trigger_test_error`)
   * Custom exception & 404 handlers: `backend/main.py:2250-2319`
2. **Serverless GPU Inference Server (vLLM on Modal)**: [`modal_app/serve.py:22-102`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/modal_app/serve.py#L22-L102)
3. **Automated Verification Harness (65 Tests)**:
   * Core Test Harness (55 tests): [`backend/tests/test_backend.py:1-1164`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py#L1-L1164)
   * Adversarial & Failure Injection Suite (10 tests): [`backend/tests/test_adversarial_verification.py:33-403`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_adversarial_verification.py#L33-403)
4. **End-to-End Automated Smoke Suite (11 Assertions / 10 Sections)**: [`scripts/smoke_test.py:1-268`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/scripts/smoke_test.py#L1-L268)
5. **Frontend Application Root & Routing**: [`frontend/src/App.tsx:64-458`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/App.tsx#L64-L458)
6. **React Error Boundary**: [`frontend/src/components/ErrorBoundary.tsx:25-72`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx#L25-L72)
7. **Mobile-First Diagnostic Error Page**: [`frontend/src/components/ErrorPage.tsx:48-465`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorPage.tsx#L48-L465)
8. **Client SSE Stream Reader & API Client**: [`frontend/src/services/apiService.ts:52-156`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/services/apiService.ts#L52-L156)
9. **Client-Side Offscreen Canvas Optimizer**: [`frontend/src/utils/imageOptimizer.ts:24-126`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts#L24-L126)
10. **Clinic WhatsApp Integration**: [`frontend/src/utils/clinicConfig.ts:8-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/clinicConfig.ts#L8-L59)
11. **Legal Privacy Modal (UU PDP Pasal 25 & 56)**: [`frontend/src/components/TermsPrivacyModal.tsx:35-251`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/TermsPrivacyModal.tsx#L35-L251)
12. **Production Docker Deployment**: [`Dockerfile.cloudrun:1-59`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile.cloudrun#L1-L59)

---

## 14. License

This project is licensed under the **Apache License 2.0**. See the [LICENSE](LICENSE) file for complete details.
