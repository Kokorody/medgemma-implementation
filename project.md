---
title: "MedGemma OB/GYN Consultation Gateway — Comprehensive Technical Reference & System Specification"
version: "1.1.0-hardened"
domain: "Clinical Decision Support & Maternal Telehealth (Obstetrics & Gynecology)"
deployment_target: "Klinik Arissa, Palembang, Indonesia (Clinical Supervisor: dr. Kemas Anhar, SpOG, MARS)"
regulatory_frameworks:
  - "Indonesian Personal Data Protection Law (UU PDP No. 27/2022: Pasal 4, 16, 25, 56)"
  - "Indonesian Health Law (UU Kesehatan No. 17/2023 & KKI/MKDKI Medical Ethics)"
  - "OWASP ASVS 4.0 & Google Cloud Well-Architected Framework"
status: "Staging Verified (Revision medgemma-staging-00022-dkn) — Ready for Production Cutover"
---

# MedGemma OB/GYN Consultation Gateway (`project.md`)

> **Document Purpose**: Dual-optimized specification serving as (1) a formal **Academic Paper & Implementation Chapter Reference** with exact parameter thresholds, hardware roofline proofs, weighted decision matrices, empirical latency/accuracy benchmarks, and line-level code citations; and (2) a dense, self-contained **LLM Context Attachment** providing complete codebase topology, API contracts, state machines, security controls, and operational runbooks in minimal tokens.

---

## 1. Executive Summary & Architectural Rationale

### 1.1 Problem Statement & Asymmetric Clinical Risk
Obstetric and gynecological (OB/GYN) triage carries asymmetric clinical risk: delayed recognition of acute emergencies—such as placental abruption (*solusio plasenta*), ruptured ectopic pregnancy (*kehamilan ektopik terganggu*), eclampsia, umbilical cord prolapse, or uterine scar rupture (*ruptur uteri*)—precipitates maternal-fetal mortality within hours. Standard generative LLM architectures exhibit four critical failure modes in community maternal healthcare:

1. **Non-Deterministic Latency & Hallucination**: Autoregressive neural networks cannot guarantee sub-second classification or $100\%$ recall on acute obstetric red flags, nor can they safely interpret fetal ultrasound (USG) biometry without real-time transducer manipulation.
2. **Negation Blindness & Alert Fatigue**: Naive lexical matching triggers false-positive emergency alarms on negated clinical statements (e.g., *"Alhamdulillah tidak ada pendarahan banyak"*), eroding patient trust.
3. **Statutory & Malpractice Liability**: Under Indonesian Health Law (**UU Kesehatan No. 17/2023**) and Medical Council (**KKI/MKDKI**) regulations, software cannot impersonate a licensed physician holding a *Surat Izin Praktik* (SIP) or prescribe scheduled pharmaceuticals/abortifacients. Under **UU PDP No. 27/2022**, storing identifiable medical histories on persistent disks introduces severe breach and right-to-erasure liabilities.
4. **Community Clinic Financial Constraints**: Dedicated cloud GPU instances (e.g., GCP `g2-standard-4` or AWS `g5.xlarge`) cost $\$350\text{--}\$700\text{ USD/month}$, which is unsustainable for private community clinics. The platform is constrained by a strict **$\$30.00\text{ USD/month}$ ($\text{IDR } 500,000\text{/month}$) hard expenditure ceiling**.

### 1.2 Core Architectural Solution
The **MedGemma OB/GYN Consultation Gateway** (`medgemma-obgyn-consultation-workspace` v1.1.0) resolves these tensions via a **Decoupled Hybrid Multi-Cloud Architecture** anchored by a **Deterministic Safety Floor**:
* **Deterministic Pre-LLM Interception (<1 ms)**: Negation-aware regex triage, third-trimester Caesarean scar rupture heuristics, and clinic operational FAQ fast-paths execute in deterministic Python before any probabilistic LLM is invoked (`backend/main.py:590-813`).
* **Multi-Tier Modality Routing**:
  * *Text-Only Medical Queries*: Route directly to single-pass `gemini-3.8-flash` (`provider: gemini_direct_medical`), achieving $<350\text{ ms}$ Time-to-First-Token (TTFT) and zero GPU compute cost.
  * *Ultrasound (USG) Sonogram Uploads*: Triaged by `gemini-3.5-flash-lite` (failing safe conservatively to `"USG"` on ambiguity or error at `backend/main.py:1042, 1048`) and deterministically redirected to in-person physical examination with **dr. Kemas Anhar, SpOG, MARS** via WhatsApp (`provider: usg_clinic_guidance`), eliminating autonomous sonogram misdiagnosis and Modal GPU spend.
  * *Non-USG Clinical Images* (e.g., C-section incisions, pregnancy dermatoses, lab printouts): Routed to `google/medgemma-1.5-4b-it` (BF16) on a serverless **Modal NVIDIA L4 (24 GB VRAM)** GPU via vLLM for structured 4-point clinical extraction, followed by live Server-Sent Events (SSE) persona refinement via `gemini-3.5-flash-lite` (`provider: modal_medgemma`).
* **Zero-Database Stateless Cryptography**: Patient sessions are tracked exclusively via tamper-proof **HMAC-SHA256 tokens** (`<payload_b64>.<signature>`) enforcing a 30-turn cap and 30-minute inactivity lock without writing sensitive health data to disk (`backend/main.py:212-236`).

---

## 2. Complete Repository & Codebase Structure

```text
medgemma-Obgyn-Consultation/
├── .agents/
│   ├── rules/                          # Multi-agent engineering governance & role specifications
│   │   ├── ai-engineer.md              # vLLM parameters, prompt topology, latency & spend guardrails
│   │   ├── deploy.md                   # Cloud Run + Modal zero-rebuild promotion & rollback protocols
│   │   ├── design.md                   # Zero-AI-slop maternal UX, >=48px touch targets, color tokens
│   │   ├── documentation.md            # Line-tracing maintenance rules & code-doc synchronization
│   │   ├── prompter.md                 # PRD Task Specification template for deterministic agent execution
│   │   ├── stagingtoprod.md            # Hard safety rule: plan first, staging-only testing, no secret printing
│   │   └── testing.md                  # 65-test pytest harness, 11-assertion smoke suite, latency budgets
│   └── skills/                         # Workspace agent capabilities (ai-engineer, backend-architect, design)
├── .github/workflows/
│   ├── ci.yml                          # Continuous Integration: Node 22 tsc/vite build + Python 3.10 pytest (65 tests)
│   └── deploy.yml                      # Continuous Deployment: WIF auth -> Artifact Registry -> Cloud Run (120s timeout)
├── backend/
│   ├── main.py                         # Monolithic FastAPI ASGI gateway (2,319 lines): middleware, triage, SSE, LLM router
│   ├── requirements.txt                # Python dependencies (fastapi, uvicorn, pydantic, google-genai, slowapi, tenacity, etc.)
│   └── tests/
│       ├── __init__.py
│       ├── test_backend.py             # 55 core unit, integration, routing, HMAC, PII, guardrails, and SSE tests
│       └── test_adversarial_verification.py # 10 adversarial security, failure-injection, and 50-case triage benchmark tests
├── docs/
│   ├── MEDGEMMA_OPTIMIZATION.md        # L4 GPU roofline analysis, token inflation diagnosis, 4 optimization pillars
│   ├── audit/
│   │   ├── AUDIT.md                    # Phase 0/1 Baseline Security, Clinical, Privacy & Ops Audit (32 findings)
│   │   ├── CLINICIAN_REVIEW.md         # Clinical Governance Log approved for dr. Kemas Anhar, SpOG, MARS
│   │   └── DECISIONS.md                # Phase 2 Weighted Multi-Criteria Decision Analysis (MCDA) records
│   └── reviews/
│       └── PROD_READINESS_AUDIT.md     # Pre-cutover audit (20 findings), 4-batch remediation log, live staging probes
├── frontend/
│   ├── index.html                      # SPA entry HTML with meta viewport & PWA manifest link
│   ├── package.json                    # React 19.0.1, Tailwind CSS v4.1.14, Vite 6.2.3, Framer Motion, Lucide
│   ├── tsconfig.json                   # Strict TypeScript compiler configuration
│   ├── vite.config.ts                  # Vite bundler & dev proxy (/api -> http://127.0.0.1:8000)
│   ├── public/
│   │   ├── arismomlogo.webp            # Brand assets (also .png, -512.webp)
│   │   ├── error.html                  # Static fallback emergency & WhatsApp escalation page (WA: 6281274624399)
│   │   └── manifest.json               # Web App Manifest
│   └── src/
│       ├── main.tsx                    # React DOM root mounting with ErrorBoundary wrapper
│       ├── App.tsx                     # Root SPA state machine, SBAR intake flow, SSE reader, session handling
│       ├── index.css                   # Tailwind v4 design tokens, glassmorphism, animations
│       ├── types.ts                    # TypeScript interfaces (ChatMessage, PatientContext, ClinicConfig, ErrorCode)
│       ├── components/
│       │   ├── ChatBubble.tsx          # Message renderer, system_triage red card (119 CTA), blue clinical term pills
│       │   ├── ChatInput.tsx           # Text input, Web Speech API (id-ID), image upload + PII cropping banner
│       │   ├── Disclaimer.tsx          # Persistent clinical non-diagnostic & emergency notice banner
│       │   ├── ErrorBoundary.tsx       # React class error boundary catching render crashes -> ErrorPage
│       │   ├── ErrorPage.tsx           # Clinical-grade 4xx/5xx recovery UI with SBAR preservation & WA CTA
│       │   ├── LandingPage.tsx         # Klinik Arissa welcome view, real-time open/closed badge, entry CTA
│       │   ├── OnboardingForm.tsx      # SBAR intake wizard (GA, G-P-A, C-section history, complaint, image + PII notice)
│       │   └── TermsPrivacyModal.tsx   # Statutory UU PDP No. 27/2022 (Pasal 25 & 56) & clinical consent modal
│       ├── services/
│       │   └── apiService.ts           # Fetch client, ReadableStream SSE delta parser, 85s AbortController
│       └── utils/
│           ├── clinicConfig.ts         # Canonical Klinik Arissa metadata & pre-filled SBAR WhatsApp URL generator
│           ├── errorCatalog.ts         # Calming Indonesian clinical error catalog for HTTP 400-504
│           └── imageOptimizer.ts       # Offscreen Canvas WebP compressor (maxDimension=1280px, quality=0.82, <300KB)
├── modal_app/
│   └── serve.py                        # Serverless Modal vLLM server (google/medgemma-1.5-4b-it on NVIDIA L4 24GB)
├── scripts/
│   ├── deploy_staging.ps1 / .sh        # Automated Modal staging deploy, Docker build/push, Cloud Run deploy, smoke test
│   ├── deploy_prod.ps1 / .sh           # Zero-rebuild digest promotion from gateway:staging to gateway:prod
│   ├── smoke_test.py / .sh             # 11-assertion E2E verification harness across 10 functional sections
│   ├── load_test.py                    # Concurrency & rate-limit load testing utility
│   ├── setup_gcp_secrets.py            # GCP Secret Manager provisioning utility
│   ├── sync_secrets.py                 # Local-to-cloud secret synchronization utility
│   └── benchmarks/                     # Empirical MedGemma L4 latency & quantization evaluation scripts
│       ├── probe_modal.py              # Direct Modal vLLM health and TTFT profiler
│       ├── run_benchmark.py            # End-to-end 20-scenario synthetic benchmark runner
│       ├── run_structured_eval.py      # Truncation, thought-leak, and 4-point format compliance evaluator
│       ├── synthetic_dataset.py        # 20 synthetic Indonesian OB/GYN clinical evaluation scenarios
│       ├── test_fp8_load.py            # Dynamic FP8 vs. native BF16 throughput & fidelity comparison script
│       ├── test_history_flatten.py     # Multi-turn vs. flattened single-turn thought-suppression benchmark
│       ├── test_prompt_compact.py      # Dense 4-point analyst prompt token reduction evaluator
│       └── test_s1.py                  # Single-scenario baseline profiling script
├── Dockerfile                          # On-premises edge GPU multi-stage build (Node 22 -> nvidia/cuda:12.2.2 + llama.cpp)
├── Dockerfile.cloudrun                 # Cloud Run slim CPU multi-stage build (Node 22 -> python:3.10-slim, ~180MB, UID 10001)
├── .env.example                        # Baseline environment configuration template (also .env.staging.example, .env.production.example)
├── baseline_results.json               # Pre-optimization empirical benchmark logs (63.7s p50, 40% truncation)
├── compact_prompt_results.json         # Intermediate prompt compression benchmark logs
└── optimized_prompt_results.json       # Final post-optimization benchmark logs (15.4s p50, 0% truncation, 0% thought leak)
```

---

## 3. System Architecture & 4-Tier Execution Topology

### 3.1 Logical Tier Breakdown

| Tier | Component / Location | Responsibilities | Exact File & Line Reference |
| :--- | :--- | :--- | :--- |
| **Tier 1: Client SPA** | React 19 + Tailwind v4 (`frontend/src/`) | SBAR intake wizard, UU PDP consent modal, Offscreen Canvas WebP compression (`1280px`, `0.82` quality), native Web Speech API (`id-ID`), `ReadableStream` SSE consumer (`85s` abort), `ErrorBoundary` & `ErrorPage`. | `frontend/src/App.tsx:64-458`, `frontend/src/services/apiService.ts:52-156`, `frontend/src/utils/imageOptimizer.ts:24-126` |
| **Tier 2: Ingress & Zero-Trust Middleware** | FastAPI ASGI on Cloud Run (`asia-southeast2`) | `SecurityHeadersMiddleware` (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, non-prod `X-Robots-Tag: noindex`), GFE-verified last-IP extraction (`get_real_client_ip`), SlowAPI throttling (`20/min` chat, `2/min` warmup), Unicode NFKC & recursive tag stripping, PII regex masking, HMAC-SHA256 session verification. | `backend/main.py:112-302` |
| **Tier 3: 4-Layer Clinical Decision Pipeline** | Deterministic Python + Multi-Model Router | **L1**: Negation-aware emergency regex floor + C-section scar rupture check. **L1.5**: Symptom-precedence check + deterministic clinic FAQ fast-path. **L2**: Multimodal Gatekeeper (`classify_image_modality` & `classify_gatekeeper`). **L3**: Clinical extraction/generation. **L4**: Persona refiner, context-aware drug guardrail, `REKOMENDASI IGD` role elevation, statutory disclaimer injection. | `backend/main.py:590-1062`, `backend/main.py:1164-2121` |
| **Tier 4: Multi-Cloud Inference Subsystem** | Modal L4 GPU + Google GenAI + Local GGUF | **Pathway A**: Modal serverless vLLM (`google/medgemma-1.5-4b-it` on NVIDIA L4 24GB, `50.0s` timeout budget). **Pathway B**: Local `llama-cpp-python` GGUF (`asyncio.Semaphore(2)`). **Pathway C**: Direct Text Medical & Unified Single-Pass Cloud Fallback (`gemini-3.8-flash` $\to$ `gemini-flash-latest`), governed by `MAX_GEMINI_REQUESTS_PER_HOUR=500` circuit breaker. | `modal_app/serve.py:15-102`, `backend/main.py:58`, `backend/main.py:905-986`, `backend/main.py:1148-1160` |

### 3.2 End-to-End Architectural Data Flow (Mermaid)

```mermaid
flowchart TD
    A["Patient Browser (React 19 SPA)<br>SBAR Intake + WebP Canvas Optimizer + Web Speech (id-ID)"] -->|"POST /api/chat (SSE / JSON)<br>85s Client AbortController"| B["Google Front End (GFE)<br>TLS 1.3 / asia-southeast2"]
    B --> C["FastAPI Security Ingress (backend/main.py:112-302)<br>1. CSP/HSTS/X-Robots-Tag Middleware<br>2. GFE Last-IP Resolver (get_real_client_ip)<br>3. SlowAPI Rate Limiter (20/min chat, 2/min warmup)<br>4. NFKC & Recursive Prompt-Injection Sanitizer<br>5. PII Masker (NIK, BPJS, Phone, Card, Email)<br>6. HMAC-SHA256 Token Validator (30 turns, 30m timeout)"]

    C --> D{"Layer 1: Emergency Triage<br>evaluate_emergency_triage()"}
    D -->|"Match Red Flag (Not Negated)<br>or GA>=28wk + Prior CS + Severe Pain"| E["Short-Circuit (<1ms, 0 Tokens)<br>role: system_triage (IGD / 119 Card)"]

    D -->|"No Emergency"| F{"Clinical Distress Symptoms<br>Present in Query?"}
    F -->|"No Symptoms (Pure Operational)"| G{"Layer 1.5: Clinic FAQ Regex<br>resolve_clinic_faq()"}
    G -->|"Match Hours/Price/Address/WA"| H["Fast-Path Return (<1ms, 0 Tokens)<br>provider: faq_deterministic"]
    G -->|"No FAQ Match"| I{"Modality Fork<br>hasImage == True?"}
    F -->|"Symptoms Present (Bypass FAQ)"| I

    I -->|"hasImage == True"| J["Layer 2A: Image Modality Gatekeeper<br>classify_image_modality() (gemini-3.5-flash-lite)<br>Fail-Safe Default: 'USG'"]
    J -->|"USG (Sonogram)"| K["Physical Clinic Redirection<br>dr. Kemas Anhar, SpOG, MARS + WA Booking<br>provider: usg_clinic_guidance (0 GPU Spend)"]
    J -->|"OTHER_NON_CLINICAL"| L["General Persona Stream (ArisMom)<br>provider: gemini_general"]
    J -->|"NON_USG_CLINICAL"| M["Layer 3A: Pipelined Option A<br>1. Immediate SSE Greeting (<300ms)<br>2. Modal vLLM MedGemma-1.5-4b-it (L4 GPU, 50s cap)<br>3. Fallback on Timeout: Gemini Unified Single-Pass (~7s)"]

    I -->|"hasImage == False"| N["Layer 2B: Text Gatekeeper<br>classify_gatekeeper() (gemini-3.5-flash-lite)<br>Fail-Safe Default: 'MEDICAL'"]
    N -->|"GENERAL"| L
    N -->|"MEDICAL"| O["Layer 3B: Direct Single-Pass Medical<br>gemini-3.8-flash (<350ms TTFT, 0 GPU Spend)<br>provider: gemini_direct_medical"]

    M --> P["Layer 4: Refiner & Safety Floor<br>1. clean_clinical_output() (strip <think>, brackets)<br>2. gemini-3.5-flash-lite Persona Refiner<br>3. enforce_safety_guardrails() (Redact abortifacients)<br>4. Elevate role='system_triage' if REKOMENDASI IGD<br>5. Append Statutory Clinical Disclaimer"]
    O --> P
    K --> P
    L --> P
    P --> Q["SSE Token Stream / JSON Payload + New HMAC sessionToken"]
```

---

## 4. Inference & Request Lifecycle, Algorithms, and API Contracts

### 4.1 Complete HTTP Endpoint Catalog (`backend/main.py`)

| Method & Path | Rate Limit | Auth / Gating | Purpose & Response Schema | Code Reference |
| :--- | :--- | :--- | :--- | :--- |
| `GET /healthz` & `GET /api/healthz` | Exempt | Public (Note: GFE reserves `/healthz` externally; use `/api/healthz`) | Container liveness probe returning `{"status": "healthy"}`. | `backend/main.py:1067-1072` |
| `GET /ready` & `GET /api/ready` | Exempt | Public | Readiness probe returning `HealthResponse`: `status`, `model_loaded`, `gemini_configured`, `modal_configured`. | `backend/main.py:1074-1082` |
| `POST /api/warmup` | `2/minute` | Public (SlowAPI IP throttled) | Fires non-blocking background wakeup ping to Modal vLLM (`max_tokens=1`) when user attaches a clinical image. | `backend/main.py:1084-1108` |
| `POST /api/privacy/purge` | Standard | Public | Statutory UU PDP Right-to-Erasure endpoint purging transient session state and returning confirmation timestamp. | `backend/main.py:1110-1121` |
| `GET /api/clinic/config` | Exempt | Public | Single source of truth for Klinik Arissa schedule, pricing, doctor identity, WhatsApp link, and live `isOpenNow` status (WIB `UTC+7`). | `backend/main.py:1123-1144` |
| `POST /api/chat` | `20/minute` (`RATE_LIMIT_CHAT`) | HMAC-SHA256 `sessionToken` | Primary clinical consultation endpoint supporting both synchronous JSON (`stream=false`) and SSE streaming (`stream=true` or `Accept: text/event-stream`). | `backend/main.py:1163-2121` |
| `POST /api/lmstudio/v1/chat/completions` | Standard | `ENABLE_LOCAL_PROXY=true` + `X-Local-Proxy-Key` | Admin-gated local GGUF OpenAI-compatible proxy (disabled by default; returns HTTP 403/401 if unauthorized). | `backend/main.py:2127-2186` |
| `GET /api/test/error/{code}` | Standard | Disabled when `ENVIRONMENT=="production"` (returns 404) | Deterministic error simulation (`400, 401, 403, 404, 422, 429, 500, 502, 503, 504`) for automated resilience testing. | `backend/main.py:2191-2232` |
| `GET /{full_path:path}` | Exempt | Public | Static asset server (`frontend/dist`); returns structured JSON 404 for unknown `/api/*` and `index.html` for SPA client routes. | `backend/main.py:2250-2272` |

### 4.2 Pydantic Data Contracts (`backend/main.py:304-409`)

* **`ChatMessageModel` (`backend/main.py:304-338`)**:
  * `role`: Strictly validated against `{"user", "ai", "system_triage", "system_info", "system_limit"}` (prevents SEC-09 role forgery).
  * `content`: `str` (max length validated, sanitized via `sanitize_user_input` and `mask_sensitive_pii`).
  * `hasImage`: `Optional[bool] = False`.
  * `imageData`: `Optional[str] = None`. Validated for max Base64 payload size ($\le 5\text{ MB}$, `7_000_000` Base64 chars) and strict MIME allowlist (`image/jpeg`, `image/png`, `image/webp`).
* **`PatientContextModel` (`backend/main.py:340-374`)**:
  * SBAR intake fields: `name` ($\le 50$ chars), `age` ($10\text{--}65$), `trimester`, `gravida` (G-P-A parity), `gestationalAgeWeeks` ($0\text{--}45$), `historyOfCSection` (`bool`), `lmp` (HPHT, $\le 30$ chars), `chiefComplaint` ($\le 1000$ chars), `consentGiven` (`bool`). All string fields undergo NFKC normalization, delimiter stripping, and PII masking.
* **`ChatRequest` (`backend/main.py:376-386`)**:
  * `chatHistory`: `List[ChatMessageModel]` (must be non-empty; capped at last 10 turns for prompt context).
  * `patientContext`: `Optional[PatientContextModel] = None`.
  * `hasImage`: `Optional[bool] = False`.
  * `sessionToken`: `Optional[str] = None`.
  * `stream`: `Optional[bool] = False`.
* **`ChatResponse` (`backend/main.py:388-396`)**:
  * `role`: `"ai" | "system_triage" | "system_limit" | "system_info"`.
  * `content`: Final sanitized response string.
  * `sessionToken`: Newly signed HMAC-SHA256 token with incremented turn counter (`cnt + 1`) and refreshed timestamp (`iat`).
  * `meta`: Dictionary containing `provider` (`"triage_deterministic"`, `"faq_deterministic"`, `"usg_clinic_guidance"`, `"gemini_direct_medical"`, `"modal_medgemma"`, `"local_gguf"`, `"gemini_fallback"`, `"gemini_general"`, `"degraded_fallback"`), `triage_level`, `latency_ms`, and `tokens` / `streamed_tokens`.

### 4.3 Core Pipeline Algorithms

#### Algorithm 1: Negation-Aware Emergency Triage & Uterine Scar Rupture Heuristic (`backend/main.py:635-702`)
1. **Text Normalization**: Applies `unicodedata.normalize("NFKC", text).lower()` and maps colloquial Indonesian/Palembang obstetric variants (e.g., `pendarahan` $\to$ `perdarahan`, `ketuban ngucur`/`merembes` $\to$ `pecah ketuban`, `darah seger`, `kejang-kejang`, `pingsan`, `sesak napas`, `gerak janin berkurang`).
2. **Multi-Turn Corpus Construction**: Aggregates the current user query, `patientContext.chiefComplaint`, and previous `"user"` turns in `chatHistory` so red flags mentioned in Turn 1 are never lost in Turn 2 (`CLN-04` fix).
3. **5-Token Negation Window**: For each regex match of `TRIAGE_KEYWORDS`, inspects the preceding tokens (`0–3` words / 5-token window) for negation particles (`tidak`, `tidak ada`, `bukan`, `belum`, `tanpa`, `gak ada`, `enggak`). If negated, the match is suppressed.
4. **Contextual Caesarean Scar Rupture Escalation**: If `patientContext.historyOfCSection == True` and third trimester is active (`gestationalAgeWeeks >= 28` or `"trimester 3"`), any presentation of severe abdominal pain/contractions (`"nyeri hebat"`, `"kram hebat"`, `"perut kencang"`, `"kontraksi"`) immediately triggers `is_emergency = True` (`risiko_ruptur_uteri_bekas_sc`).

#### Algorithm 2: Clinical Symptom Precedence & Deterministic FAQ Fast-Path (`backend/main.py:729-775`, `1274-1280`)
1. **Symptom Precedence Check**: Scans user query against `CLINICAL_SYMPTOM_KEYWORDS` (`nyeri`, `kram`, `flek`, `berdarah`, `pusing`, `mual`, `muntah`, `demam`, `kontraksi`, `gatal`, `keputihan`, `bengkak`, `janin`). If any symptom is present, the FAQ fast-path is **bypassed** even if operational words like `"jadwal"` or `"biaya"` appear (`CLN-05` fix).
2. **FAQ Regex Resolution**: If no symptoms are present, matches against compiled regexes for operating hours (Mon–Sat 20:00–22:00 WIB, Sunday closed), real-time open/closed status via `is_clinic_open_now()` (`backend/main.py:590-633`), address (Jl. Demang Lebar Daun, Palembang), USG 2D/4D pricing, and WhatsApp registration (`+62 812-7462-4399`), returning in $<1\text{ ms}$ (`~119 ms` network E2E) with zero LLM tokens.

#### Algorithm 3: Context-Aware Pharmacological Guardrail (`backend/main.py:797-813`)
1. **Protective Warning Preservation**: Checks `PROTECTIVE_WARNING_REGEX` for educational warnings (e.g., *"jangan minum misoprostol"*, *"hindari cytotec tanpa resep"*). If matched, preserves the warning verbatim (`CLN-06` fix).
2. **Abortifacient & Prescription Redaction**: Scans output against `DANGEROUS_PRESCRIPTION_REGEX` covering Indonesian abortifacients (`cytotec`, `misoprostol`, `gastrul`, `mifepristone`, `obat pelancar haid`, `obat penggugur`), pregnancy-contraindicated NSAIDs (`ibuprofen`), scheduled antibiotics, and explicit dosage regimens (`mg`, `tablet`, `3x1`), replacing violations with `[pemberian obat keras harus melalui pemeriksaan dan resep dokter langsung]`.
3. **Universal Route Enforcement**: Applied across all output paths (Modal MedGemma, Direct Medical, General Chat, Unified Fallback, and Degraded Templates).

#### Algorithm 4: SSE Live Streaming & Timeout Hierarchy (`backend/main.py:1265-1766`, `frontend/src/services/apiService.ts:89-156`)
```text
[Client Fetch AbortController: 85.0s (apiService.ts:89)]
  └── [Cloud Run Service Timeout: 120.0s (deploy_staging.ps1 / deploy.yml)]
        └── [Uvicorn ASGI Keep-Alive: 120.0s (Dockerfile.cloudrun:59)]
              └── [Modal vLLM HTTP Request Timeout: 50.0s (MODAL_TIMEOUT_SEC)]
                    ├── [Success <= 50.0s] -> clean_clinical_output() -> Gemini 3.5 Flash Lite SSE Refiner (~3.4s)
                    └── [Timeout / Error at 50.0s] -> Gemini 3.8 Flash Single-Pass Unified Fallback (~3.5-7.0s)
                          └── [Total Worst-Case Cold Completion: ~53.5s - 57.0s (< 85.0s Client Abort -> Zero 504s)]
```
* **SSE Wire Format**:
  * Token delta chunk: `data: {"token": "<text_chunk>", "role": "ai", "done": false}\n\n`
  * Terminal completion chunk: `data: {"token": "", "role": "ai", "done": true, "sessionToken": "<hmac_token>", "meta": {"provider": "...", "triage_level": "routine", "latency_ms": 2840, "streamed_tokens": 215}}\n\n`

### 4.4 System Prompts Architecture (`backend/main.py:413-542`)

| Prompt Constant | Target Model | Temp | Core Directive & Safety Constraints | Line Ref |
| :--- | :--- | :--- | :--- | :--- |
| `GATEKEEPER_PROMPT` | `gemini-3.5-flash-lite` | `0.0` | Binary text classifier outputting strictly `MEDICAL` or `GENERAL`. Fails safe to `MEDICAL` on exception. | `413-421` |
| `GENERAL_CHAT_PROMPT` | `gemini-3.8-flash` | `0.5` | Defines **ArisMom AI — Asisten Virtual Edukasi & Triase Klinik Arissa** under dr. Kemas Anhar, SpOG, MARS. Forbids physician impersonation (`CLN-02` fix). | `423-442` |
| `MEDGEMMA_SYSTEM_PROMPT` | `google/medgemma-1.5-4b-it` | `0.1` | Dense 4-point clinical extractor (`• Temuan Klinis:`, `• Diferensial / Penyebab:`, `• Tanda Bahaya:`, `• Edukasi Medis Awal:`). Forbids `<think>` monologues and preambles. | `444-468` |
| `GEMINI_UNIFIED_FALLBACK_PROMPT` | `gemini-3.8-flash` | `0.3` | Single-pass clinical extractor + empathetic ArisMom persona generator triggered when Modal L4 times out ($>50\text{s}$) or is offline. | `470-490` |
| `REFINER_PROMPT` | `gemini-3.5-flash-lite` | `0.5` | Translates raw MedGemma clinical bullets into warm Indonesian WhatsApp-style maternal guidance (`Mommy`/`Bunda`), stripping markdown `**` and preserving `REKOMENDASI IGD`. | `505-524` |
| `GEMINI_DIRECT_MEDICAL_PROMPT` | `gemini-3.8-flash` | `0.4` | Single-pass text medical consultation prompt combining SBAR synthesis, red-flag awareness, non-prescriptive education, and ArisMom persona in $<350\text{ ms}$ TTFT. | `526-542` |
| `IMAGE_MODALITY_CLASSIFIER_PROMPT` | `gemini-3.5-flash-lite` | `0.0` | Classifies uploaded images into `USG`, `NON_USG_CLINICAL`, or `OTHER_NON_CLINICAL`. Fails safe conservatively to `USG` on error/ambiguity (`backend/main.py:1042, 1048`). | `999-1048` |
| `USG_APPOINTMENT_GUIDANCE_PROMPT` | `gemini-3.8-flash` | `0.4` | Explains why automated AI cannot diagnose fetal sonograms and provides direct physical booking CTA with dr. Kemas Anhar, SpOG, MARS at Klinik Arissa. | `544-560` |

---

## 5. MedGemma-1.5-4b-it GPU Optimization & Hardware Roofline Analysis

### 5.1 Hardware Roofline Proof (NVIDIA L4 24GB GDDR6)
Initial unoptimized Modal deployments exhibited a p50 MedGemma stage latency of **$63.7\text{ s}$** (p95 **$70.8\text{ s}$**) and a **$40.0\%$ truncation rate** at `max_tokens=800`. Hardware roofline profiling demonstrated that compute was not the bottleneck:
* **NVIDIA L4 Memory Bandwidth**: $300\text{ GB/s}$ (Ada Lovelace, Compute Capability 8.9, native BF16 Tensor Cores).
* **Model Footprint (`google/medgemma-1.5-4b-it` in BF16)**: $8.01\text{ GiB}$ across 15 safetensors shards ($\approx 8.4\text{ GB}$ read per autoregressive decode step at batch size 1).
* **Theoretical Memory-Bound Decode Ceiling**:
  $$\text{Throughput}_{\max} = \frac{300\text{ GB/s}}{8.4\text{ GB/token}} \approx 35.7\text{ tokens/s} \quad (\text{Practical vLLM ceiling: } \sim 28\text{ tokens/s})$$
* **Observed Empirical Decode Throughput**: **$11.67\text{--}12.02\text{ tokens/s}$**.
* **Root Cause (Token Inflation)**:
  $$\text{Latency} = \text{TTFT} + \left(\frac{N_{\text{tokens}}}{\text{Throughput}_{\text{decode}}}\right)$$
  In multi-turn conversational chat format, Gemma 3's RLHF automatically emitted `<unused94>thought ... <unused95>` internal English reasoning monologues consuming **$450\text{--}600\text{ tokens}$** ($>70\%$ of the 800-token budget) prior to generating Indonesian clinical output, requiring $\frac{730\text{ tokens}}{11.7\text{ tok/s}} \approx 62.4\text{ s}$.

### 5.2 Four Core Optimization Pillars (`docs/MEDGEMMA_OPTIMIZATION.md`)
1. **Pillar 1 — Thought Suppression via History Flattening & Dense 4-Point Extraction**:
   * `build_medgemma_inference_messages()` (`backend/main.py:860-903`) flattens multi-turn alternating `user`/`assistant` roles into a single contextual block `[Riwayat Percakapan Sebelumnya: ...]` inside one user turn, preventing Gemma 3's conversational thought trigger.
   * Constrained generation with `temperature: 0.1`, `max_tokens: 800`, and explicit stop sequences `stop: ["\n\n[Konteks", "\n\nDok,", "\nDok,", "<end_of_turn>"]`.
   * Sentence-boundary truncation safety net in `clean_clinical_output()` (`backend/main.py:843-858`) strips residual `<think>`/`<unused94>` blocks, bracketed placeholders (`[Masukkan...]`), and incomplete trailing fragments.
2. **Pillar 2 — vLLM Server Right-Sizing & Prefix Caching (`modal_app/serve.py:89-100`)**:
   * `--enable-prefix-caching`: Caches KV blocks for `MEDGEMMA_SYSTEM_PROMPT`, achieving a **$65\%\text{--}70\%$ KV-cache hit rate** and $1.58\text{ s}$ warm TTFT.
   * `--max-model-len 2048` & `--max-num-seqs 8`: Prevents VRAM fragmentation while reserving $>15\text{ GiB}$ of the 24 GB L4 for PagedAttention KV cache (`--gpu-memory-utilization 0.90`).
   * `--enforce-eager`: Eliminates 3–5 minute PyTorch Inductor JIT GEMM autotuning passes and `missing nvcc` crashes in `debian_slim`, yielding predictable $\sim 43.5\text{ s}$ cold boots from the persistent Modal Volume (`medgemma-cache`).
3. **Pillar 3 — Smart Multimodal Gating**:
   * Text queries bypass Modal completely (`gemini_direct_medical`, $<350\text{ ms}$ TTFT).
   * USG sonograms bypass Modal completely (`usg_clinic_guidance`, $<500\text{ ms}$ TTFT).
   * Only `NON_USG_CLINICAL` images invoke Modal L4 MedGemma.
4. **Pillar 4 — Rate-Limited On-Demand Warmup (`/api/warmup`)**:
   * `POST /api/warmup` (throttled to `2/minute` at `backend/main.py:1085`) pre-warms Modal only when needed; automatic landing-page warmup pings were removed (`frontend/src/App.tsx:244-253`) to prevent Denial-of-Wallet GPU activation on text-only visits.

### 5.3 Empirical Optimization Benchmark (20 Synthetic OB/GYN Scenarios) & FP8 Rejection
Evaluated via `scripts/benchmarks/run_benchmark.py` and `scripts/benchmarks/test_fp8_load.py`:

| Metric | Baseline (Unoptimized BF16) | Dynamic FP8 (`--quantization fp8`) | Optimized BF16 (4 Pillars Live) | Net Improvement (Optimized vs. Baseline) |
| :--- | :---: | :---: | :---: | :--- |
| **MedGemma Stage Latency (p50)** | $63.7\text{ s}$ | $>85.0\text{ s}$ (Timed Out) | **$15.4\text{ s}$** | **$-75.8\%$ Latency Reduction** |
| **MedGemma Stage Latency (p95)** | $70.8\text{ s}$ | $>90.0\text{ s}$ | **$21.0\text{ s}$** | **$-70.3\%$ Latency Reduction** |
| **End-to-End Latency incl. Refiner (p50 / p95)** | $68.2\text{ s}$ / $75.5\text{ s}$ | N/A | **$18.8\text{ s}$ / $25.2\text{ s}$** | **$-72.4\%$ E2E Reduction** |
| **Average Generated Tokens** | $730\text{ tokens}$ | $\sim 240\text{ tokens}$ | **$174\text{ tokens}$** | **$-76.2\%$ Token Bloat Removed** |
| **Truncation Rate (`max_tokens=800`)** | $40.0\%$ ($8/20$) | N/A | **$0.0\%$ ($0/20$)** | **$100\%$ Truncation Eliminated** |
| **Thought Monologue Leak Rate** | $35.0\%$ ($7/20$) | $0.0\%$ | **$0.0\%$ ($0/20$)** | **$100\%$ Thought Leaks Eliminated** |
| **Warm TTFT (p50)** | $1,340\text{ ms}$ | $2,850\text{ ms}$ | **$1,580\text{ ms}$** | Within $<3,000\text{ ms}$ budget |
| **Decode Throughput** | $11.67\text{ tok/s}$ | **$2.78\text{ tok/s}$ ($-77\%$)** | **$12.02\text{ tok/s}$** | Stable memory-bound BF16 decode |
| **VRAM Allocation** | $8.61\text{ GiB}$ | $5.51\text{ GiB}$ | **$8.61\text{ GiB}$** | Fits 24 GB L4 with $>15\text{ GiB}$ KV headroom |
| **Active GPU Compute Cost / Consult** | $\sim\$0.0150\text{ USD}$ | $\sim\$0.0190\text{ USD}$ | **$\sim\$0.0034\text{ USD}$** | **$4.4\times$ Cost Reduction** |

> **Why Dynamic FP8 Quantization Was Rejected**: Because `google/medgemma-1.5-4b-it` ships native `bfloat16` weights without pre-calibrated static FP8 activation scales, enabling vLLM online dynamic FP8 quantization (`--quantization fp8`) forced per-tensor dynamic scaling kernel overhead in eager mode, collapsing decode throughput from $12.02\text{ tok/s}$ to $2.78\text{ tok/s}$ and degrading Indonesian clinical terminology accuracy. Unquantized BF16 was retained via the Clinical Quality Gate.

---

## 6. Deployment Topology (Modal + Cloud Run) & Cost Economics

### 6.1 Multi-Cloud Infrastructure Parameters

| Subsystem | Service / Resource Name | Region / Hardware | Scaling & Concurrency Parameters | Source File |
| :--- | :--- | :--- | :--- | :--- |
| **Cloud Run (Staging)** | `medgemma-staging` (Rev `00022-dkn`) | `asia-southeast2` (Jakarta), 1 vCPU, 512 MiB RAM | `min-instances=0`, `max-instances=2`, `concurrency=80`, `timeout=120s` | `scripts/deploy_staging.ps1:65-85`, `.github/workflows/deploy.yml:82-96` |
| **Cloud Run (Production)** | `medgemma-prod` | `asia-southeast2` (Jakarta), 1 vCPU, 512 MiB RAM | `min-instances=0`, `max-instances=3`, `concurrency=80`, `timeout=120s` | `scripts/deploy_prod.ps1:40-60`, `.github/workflows/deploy.yml:128-142` |
| **Container Image** | `Dockerfile.cloudrun` | Multi-stage: `node:22-bookworm-slim` $\to$ `python:3.10-slim-bookworm` | Strips `llama-cpp-python` ($\sim 180\text{ MB}$ image), non-root `appuser` (`UID 10001`), `--timeout-keep-alive 120` | `Dockerfile.cloudrun:1-59` |
| **On-Prem Edge Image** | `Dockerfile` | Multi-stage: `node:22` $\to$ `nvidia/cuda:12.2.2-devel-ubuntu22.04` | Compiles `llama-cpp-python` with `-DGGML_CUDA=on`, downloads `medgemma-1.5-4b-it-Q4_K_S.gguf` | `Dockerfile:1-85` |
| **Modal GPU Server** | `medgemma-inference` (`staging` & `main` envs) | Serverless NVIDIA L4 (24 GB VRAM), Python 3.11, `vllm>=0.7.0` | `min_containers=0`, `max_containers=2`, `scaledown_window=300` (5 min), `startup_timeout=360.0s`, `max-num-seqs=8` (16 total concurrent sequences) | `modal_app/serve.py:22-102` |
| **Modal Volume** | `medgemma-cache` | Mounted at `/cache/huggingface` | Pre-caches $8.01\text{ GiB}$ (15 checkpoint files) via `download_weights()`, cutting cold start from $12+\text{ min}$ to $\sim 43.5\text{ s}$ | `modal_app/serve.py:25, 49-66` |
| **Secrets Management** | GCP Secret Manager & Modal Secrets | `arissa-care` project | `GEMINI_API_KEY`, `SESSION_SECRET_KEY`, `MODAL_API_KEY` (and Modal `hf-secret`, `medgemma-api-key`) | `DEPLOYMENT.md:148-156` |

### 6.2 Monthly Cost Analysis vs. $\$30.00\text{ USD}$ ($\text{IDR } 500,000$) Hard Cap

| Infrastructure Component | Unit Pricing Model | Idle Traffic ($0\text{ req/mo}$) | Baseline Clinic Traffic ($20\text{ consults/day}$, $600\text{ sessions/mo}$, $1,800\text{ turns/mo}$) | High-Load Burst ($16\text{ concurrent GPU seqs}$, $>16\text{ spills to Gemini}$) |
| :--- | :--- | :---: | :---: | :---: |
| **Modal NVIDIA L4 GPU** | $\$0.80/\text{hr}$ ($\$0.000222/\text{s}$), `min_containers=0`, `scaledown_window=300s` | $\$0.00$ | **$\$18.91$** ($\sim 20\text{ consults/day} \times 142\text{s}$ compute+cooldown; text queries bypass Modal) | **$\$28.50$** (Capped at $\$30$ Modal workspace billing limit) |
| **GCP Cloud Run (`asia-southeast2`)** | Free Tier: $2\text{M req/mo}$, $360,000\text{ vCPU-s/mo}$, `min-instances=0` | $\$0.00$ | **$\$0.00$** ($1,800\text{ req/mo} < 0.1\%$ of free tier) | **$\$0.85$** ($\sim 60,000\text{ requests}$) |
| **Google Gemini API** | Tier 1 Prepay (`IDR 100,000` active): `3.5-flash-lite` & `3.8-flash` | $\$0.00$ | **$\$0.25\text{--}\$0.80$** (Gatekeeper + Direct Medical + Refiner) | **$\$2.20$** (Bounded by `500 calls/hr` spend circuit breaker) |
| **GCP Secret Manager & Artifact Registry** | 6 secret versions + $\sim 180\text{ MB}$ Docker image | $\$0.38$ | **$\$0.38$** | **$\$0.41$** |
| **Total Monthly Expenditure** | **Hard Cap: $\$30.00\text{ USD}$ ($\text{IDR } 500,000$)** | **$\$0.38/\text{mo}$** | **$\$19.54\text{--}\$20.09/\text{mo}$ ($\sim\text{IDR } 308,000$, $64.5\%$ cap)** | **$\le \$31.96/\text{mo}$** (Hard-stopped by circuit breakers) |

---

## 7. Security Hardening, Privacy Controls & Error Resilience

### 7.1 Zero-Trust Security Controls & Audit Remediations (`backend/main.py`)

| Control ID | Vulnerability / Threat Vector | Implemented Engineering Control | Code Reference |
| :--- | :--- | :--- | :--- |
| **SEC-01 (Proxy)** | Unauthenticated `/api/lmstudio/v1/chat/completions` allowed external GPU compute theft. | Disabled by default (`ENABLE_LOCAL_PROXY=false`); requires constant-time verified `X-Local-Proxy-Key` or Bearer token and acquires `inference_semaphore`. | `backend/main.py:2127-2186` |
| **SEC-02 / Audit SEC-01 (IP Spoofing)** | Rotating `X-Forwarded-For` headers bypassed SlowAPI `20/min` rate limit behind Cloud Run. | `get_real_client_ip()` detects Cloud Run (`K_SERVICE` env var) and extracts the **last** IP in `X-Forwarded-For` (`forwarded_for.split(",")[-1].strip()`) appended by Google Front End (GFE), or validates socket IP against `TRUSTED_PROXIES`. | `backend/main.py:112-141` |
| **CST-01 & CST-02 (Denial-of-Wallet)** | Unthrottled `/api/warmup` could pin Modal L4 24/7 ($\$576/\text{mo}$); Gemini spend breaker was dead code. | Removed auto-warmup from `LandingPage`/`App.tsx`; applied `@limiter.limit("2/minute")` to `/api/warmup`; wired `check_gemini_spend_budget()` (`MAX_GEMINI_REQUESTS_PER_HOUR=500`) into `call_gemini()`, `stream_generator()`, and sync `chat_consultation()`. | `backend/main.py:954, 1085, 1148-1160, 1287, 1807` |
| **SEC-05 & PRV-02 (Headers & Indexing)** | Weak CSP, clickjacking risk, and search engine indexing of staging URLs. | `add_security_headers()` injects `Content-Security-Policy` (`default-src 'self'; frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, and `X-Robots-Tag: noindex, nofollow` when `ENVIRONMENT != "production"`. | `backend/main.py:176-196` |
| **SEC-07 & SEC-08 (Prompt Injection)** | Unicode full-width homoglyphs (`＜system＞`) and nested tags (`<sys<system>tem>`) bypassed single-pass stripping. | `sanitize_user_input()` applies `unicodedata.normalize("NFKC", text)` followed by iterative while-loop stripping of system/instruction delimiters (`<system>`, `[INST]`, `<|im_start|>`, `<|endoftext|>`) across both queries and `PatientContextModel` fields. | `backend/main.py:264-302`, `340-374` |
| **SEC-09 (History Forgery)** | Client injecting fake prior doctor endorsements in `chatHistory`. | Pydantic validator restricts `ChatMessageModel.role` to `{"user", "ai", "system_triage", "system_info", "system_limit"}` and strips forged control tokens. | `backend/main.py:313-319` |
| **SEC-11 / Audit SEC-02 (Prod Error Route)** | Public `/api/test/error/{code}` allowed external users to trigger 500 alerts in production. | Explicitly returns `HTTPException(status_code=404)` when `ENVIRONMENT == "production"`. | `backend/main.py:2197-2198` |

### 7.2 Statutory Privacy Compliance (Indonesian UU PDP No. 27/2022)
1. **Automated PII De-Identification (`mask_sensitive_pii`, `backend/main.py:241-262`)**:
   * **16-Digit NIK (National ID)**: `\b\d{16}\b` $\to$ `[NIK_DIRAHASIAKAN]`
   * **13-Digit BPJS Kesehatan Number**: `\b\d{13}\b` $\to$ `[BPJS_DIRAHASIAKAN]`
   * **13–19 Digit Payment Cards**: `\b(?:\d[ -]*?){13,19}\b` $\to$ `[KARTU_KREDIT_DIRAHASIAKAN]`
   * **Indonesian Phone Numbers**: `(?:\+62|62|0)8[1-9][0-9\s\-]{7,11}` $\to$ `[NOMOR_HP_DIRAHASIAKAN]`
   * **Email Addresses**: Standard RFC email regex $\to$ `[EMAIL_DIRAHASIAKAN]`
2. **Zero-Log Cloud Hygiene (`backend/main.py:1409`)**:
   * Cloud Run stdout logs record only character lengths (`MedGemma extracted {len(raw_clinical_facts)} chars`), never raw patient symptoms or model completions.
3. **Pixel PII Cropping Advisories (`PRV-01` fix)**:
   * `frontend/src/components/ChatInput.tsx:189-191` and `frontend/src/components/OnboardingForm.tsx:493` display explicit warning banners instructing patients to crop or cover names, NIK, DOB, and MRN on lab sheets or photos prior to upload.
4. **Statutory Disclosures (`frontend/src/components/TermsPrivacyModal.tsx:35-251`)**:
   * **Pasal 25 (Minors)**: Requires parent/legal guardian consent for patients under 18 years old.
   * **Pasal 56 (Cross-Border Transfer)**: Explicitly discloses encrypted TLS 1.3 transient processing across Google Cloud (`asia-southeast2` / Singapore / US) and Modal Inc. (US serverless GPU).
   * **Pasal 16 (Right to Erasure)**: Supported via stateless zero-DB design and `POST /api/privacy/purge`.

### 7.3 Cryptographic Stateless HMAC-SHA256 Session Engine (`backend/main.py:209-236`)
* **Token Structure**: `base64url(json({"sid": uuid4, "iat": unix_ts, "cnt": turn_int})).hmac_sha256_hex` signed with `SESSION_SECRET_KEY`.
* **Verification Rules (`verify_session_token`)**:
  1. Constant-time signature comparison via `hmac.compare_digest(expected_sig, signature)`. Mismatch raises **HTTP 403 Forbidden** (`"Token sesi tidak valid atau telah dimodifikasi"`).
  2. Inactivity check: `time.time() - payload["iat"] > SESSION_INACTIVITY_TIMEOUT_SEC` ($1800\text{ s} = 30\text{ min}$) raises **HTTP 403 Forbidden** (`"Sesi konsultasi telah berakhir karena tidak aktif selama 30 menit"`).
  3. Turn cap check: `payload["cnt"] >= MAX_SESSION_TURNS` ($30\text{ turns}$) returns **HTTP 200 OK** with `role: "system_limit"`, gracefully directing the patient to book an in-person visit with dr. Kemas Anhar, SpOG, MARS.

### 7.4 Client (4xx) & Server (5xx) Clinical Error Catalog (`frontend/src/utils/errorCatalog.ts:24-224`)
Every HTTP error renders a calming Indonesian clinical recovery card (`ErrorPage.tsx:48-465`) preserving SBAR `patientContext` for 1-click WhatsApp escalation (`https://wa.me/6281274624399`) and emergency 119 dialing:
* **`400 Bad Request`**: Malformed JSON or empty `chatHistory` (`backend/main.py:1173-1174`).
* **`403 Forbidden`**: 30-minute UU PDP inactivity lock or HMAC signature mismatch (`backend/main.py:1187-1200`).
* **`404 Not Found`**: Structured JSON for `/api/*` (`backend/main.py:2256-2267`); SPA `ErrorPage` for unknown browser routes (`frontend/src/App.tsx:26-62`).
* **`422 Unprocessable Entity`**: Image $>5\text{ MB}$, unsupported MIME type, or Pydantic schema violation (`backend/main.py:326-338`).
* **`429 Too Many Requests`**: SlowAPI IP threshold exceeded (`20/min` chat or `2/min` warmup); returns `Retry-After: 60` (`backend/main.py:2275-2292`).
* **`500 Internal Server Error`**: Caught by `global_500_exception_handler` (`backend/main.py:2295-2319`); suppresses stack traces to prevent PII leaks.
* **`502 Bad Gateway` / `503 Service Unavailable` / `504 Gateway Timeout`**: Caught internally by the 50s Modal timeout intercept and Tenacity multi-model failover (`gemini-3.8-flash` $\to$ `gemini-flash-latest` $\to$ structured clinic WhatsApp fallback template).

---

## 8. Environment Configurations Matrix

| Variable Name | Default / Fallback | Prod Required | Type | Subsystem & Exact Code Reference |
| :--- | :--- | :---: | :---: | :--- |
| `ENVIRONMENT` | `development` | Yes (`production`) | `str` | Controls `X-Robots-Tag: noindex` (`!= production`), CORS warning, and disables `/api/test/error/*` in `production` (`backend/main.py:52, 185, 2197`). |
| `PORT` | `8080` (Docker) / `8000` (Dev) | Yes (`8080`) | `int` | Uvicorn ASGI listening port (`Dockerfile.cloudrun:22, 59`). |
| `ALLOWED_ORIGINS` | `*` | Yes (Domain URL) | `str` | Comma-separated CORS origin allowlist (`backend/main.py:47-55`). |
| `LOG_LEVEL` | `INFO` | Optional | `str` | Python root logger level (`backend/main.py:28`). |
| `RATE_LIMIT_CHAT` | `20/minute` | Optional | `str` | SlowAPI per-IP rate limit on `POST /api/chat` (`backend/main.py:45, 1163`). |
| `TRUSTED_PROXIES` | `127.0.0.1,::1,localhost,testclient` | Optional | `str` | Trusted reverse proxy IPs/CIDRs for header parsing (`backend/main.py:108-110`). |
| `SESSION_SECRET_KEY` | `medgemma-klinic-arissa-session...` | **Secret Manager** | `str` | HMAC-SHA256 signing secret (`backend/main.py:209`). |
| `SESSION_INACTIVITY_TIMEOUT_SEC` | `1800` (30 min) | Optional | `int` | Stateless token expiration window in seconds (`backend/main.py:210`). |
| `GEMINI_API_KEY` | `""` | **Secret Manager** | `str` | Google GenAI SDK credential (`backend/main.py:40`). |
| `GATEKEEPER_MODEL` | `gemini-3.5-flash-lite` | Optional | `str` | Binary text gatekeeper & image modality classifier model (`backend/main.py:41`). |
| `REFINER_MODEL` | `gemini-3.5-flash-lite` | Optional | `str` | Layer 4 ArisMom persona SSE refiner model (`backend/main.py:42`). |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Optional | `str` | Primary single-pass direct medical, USG guidance, and unified fallback model (`backend/main.py:43`). |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-latest` | Optional | `str` | Secondary failover model on Tenacity 429/503 exhaustion (`backend/main.py:44`). |
| `MAX_GEMINI_REQUESTS_PER_HOUR` | `500` | Optional | `int` | Per-instance hourly Gemini API circuit breaker cap (`backend/main.py:1148-1160`). |
| `MODAL_LLM_URL` | `""` | Yes | `str` | Modal vLLM `/v1/chat/completions` endpoint URL (`backend/main.py:1375`). |
| `MODAL_LLM_MODEL` | `google/medgemma-1.5-4b-it` | Optional | `str` | Model identifier sent in Modal vLLM request payload (`backend/main.py:1376`). |
| `MODAL_API_KEY` | `""` | **Secret Manager** | `str` | Bearer token for authenticating to Modal vLLM (`backend/main.py:1377`). |
| `MODAL_TIMEOUT_SEC` | `50.0` | Optional (`50.0`) | `float` | HTTP timeout budget before triggering single-pass Gemini fallback (`backend/main.py:1378`). |
| `INFERENCE_TEMPERATURE` | `0.1` | Optional | `float` | Sampling temperature for Modal MedGemma extraction (`backend/main.py:1379`). |
| `INFERENCE_MAX_TOKENS` | `800` | Optional (`800`) | `int` | Maximum completion tokens for clinical extraction (`backend/main.py:1380`). |
| `MODEL_PATH` | `./backend/model.gguf` | Local Edge Only | `str` | File path for embedded local `llama-cpp-python` GGUF weights (`backend/main.py:37`). |
| `CONTEXT_SIZE` | `2048` | Local Edge Only | `int` | Local GGUF context window size (`backend/main.py:38`). |
| `LLAMA_THREADS` | `4` | Local Edge Only | `int` | CPU threads allocated to `llama.cpp` (`backend/main.py:39`). |
| `MAX_CONCURRENT_INFERENCES` | `2` | Local Edge Only | `int` | Permit count for `asyncio.Semaphore` governing local GGUF inference (`backend/main.py:58`). |
| `ENABLE_LOCAL_PROXY` | `false` | Optional (`false`) | `bool` | Enables `/api/lmstudio/v1/chat/completions` when `"true"` (`backend/main.py:2131`). |
| `LOCAL_PROXY_API_KEY` | `""` | Optional | `str` | Required API key for local proxy when enabled (`backend/main.py:2132`). |
| `VITE_CLINIC_WA_NUMBER` | `6281274624399` | Optional | `str` | Canonical Klinik Arissa WhatsApp contact number (`frontend/src/utils/clinicConfig.ts:12`). |

---

## 9. Testing Strategy & Empirical Verification Benchmarks

### 9.1 Multi-Tier Testing Architecture
The testing strategy comprises four orthogonal verification layers:
1. **Core Unit & Integration Suite (`backend/tests/test_backend.py`, 55 tests)**:
   * Validates liveness/readiness probes, negation-aware emergency keywords, high-risk C-section third-trimester escalation, multi-turn history triage scanning, symptom precedence over FAQ regex, context-aware drug redaction vs. protective warning preservation, Indonesian abortifacient interception, NFKC prompt-injection sanitization, GFE last-IP resolution, NIK/BPJS/phone/card PII masking, HMAC token turn-cap (`30`) and inactivity timeout (`403`), Gemini hourly spend circuit breaker (`500/hr`), conservative `"USG"` image modality fallback, Modal vLLM success and timeout failover, history flattening (`build_medgemma_inference_messages`), truncation sentence trimming (`clean_clinical_output`), and all 4xx/5xx error handlers.
2. **Adversarial Security & Failure-Injection Suite (`backend/tests/test_adversarial_verification.py`, 10 tests)**:
   * Tests spoofed `X-Forwarded-For` header arrays, oversized ($>5\text{ MB}$) and malformed Base64/MIME payloads, forged assistant history roles, nested homoglyph prompt-injection payloads, abortifacient evasion strings, simulated LM Studio / Modal connection refusal, simulated Google GenAI HTTP `429`/`503` spikes, hung local inference threads, client mid-stream disconnect resilience, and the **50-case Indonesian Clinical Triage Benchmark**.
3. **Live End-to-End Smoke Verification Harness (`scripts/smoke_test.py`, 11 assertions across 10 sections)**:
   * Executes live HTTP requests against local, staging, or production URLs verifying: (1) `/ready` probe latency, (2) CSP/`nosniff`/`DENY` headers, (3) `/api/clinic/config` metadata, (4) structured JSON on `/api/nonexistent-endpoint`, (5) HTML fallback on `/konsultasi/nonexistent-spa-page`, (6) deterministic FAQ fast-path ($<200\text{ ms}$, `provider: faq_deterministic`), (7) Layer 1 emergency triage (`role: system_triage`), (8) clinical consultation flow + HMAC token issuance, (9) forged HMAC token rejection (`HTTP 403`), (10) live SSE token streaming (`text/event-stream`, `"done": true`), and (11) USG image upload redirection to dr. Kemas Anhar, SpOG, MARS (`provider: usg_clinic_guidance`).
4. **20-Case Adversarial Image Modality Specification (`docs/reviews/PROD_READINESS_AUDIT.md:205-231`)**:
   * Defines 20 visual archetypes (`IMG-01` to `IMG-20`) spanning 2D/4D/transvaginal USG sonograms, biometry tables, C-section incisions, PUPPP pregnancy rash, mastitis, episiotomy sutures, urine dipsticks, CBC lab printouts, glucometers, non-clinical baby selfies, blurred sonograms (`USG` fail-safe), and oversized/corrupted payloads (`HTTP 422`).

### 9.2 Verifiable Empirical Metrics Summary

| Benchmark / Verification Suite | Execution Command / Environment | Target Threshold | Measured Empirical Result | Status |
| :--- | :--- | :---: | :---: | :---: |
| **Pytest Automated Test Suite** | `python -m pytest backend/tests/ -v` | $100\%$ Pass | **$65 / 65\text{ Passed}$ ($0\text{ Failed}$) in $3.11\text{ s}$** | **VERIFIED** |
| **Frontend TypeScript & Build** | `npm run lint -w frontend && npm run build` | $0\text{ Errors}$ | **$0\text{ Errors}, 0\text{ Warnings}$ (Built in $2.99\text{ s}$)** | **VERIFIED** |
| **50-Case Indonesian Triage Recall** | `test_triage_evaluation_set_50_phrasings` (`test_adversarial_verification.py:228`) | $100.0\%$ Recall | **$100.0\%$ Recall ($35/35$ acute emergencies)** | **VERIFIED** |
| **50-Case Triage False-Positive Rate** | `test_triage_evaluation_set_50_phrasings` (15 negated/benign cases) | $0.0\%$ FPR | **$0.0\%$ False Positives ($0/15$ negated phrasings)** | **VERIFIED** |
| **Live Staging E2E Smoke Suite** | `python scripts/smoke_test.py --url https://medgemma-staging-h4mwgx73fq-et.a.run.app` | $11 / 11\text{ Pass}$ | **$11 / 11\text{ Passed}$ ($0\text{ Failed}$) on Rev `00022-dkn`** | **VERIFIED** |
| **L1 Emergency Triage & L1.5 FAQ Latency** | In-process Python execution / Live staging HTTP E2E | $<1\text{ ms}$ / $<200\text{ ms}$ | **$<1\text{ ms}$ internal / $119\text{ ms}$ live HTTP E2E ($0\text{ tokens}$)** | **VERIFIED** |
| **Direct Text Medical TTFT** | `gemini-3.8-flash` (`provider: gemini_direct_medical`) | $<500\text{ ms}$ | **$<350\text{ ms}$ TTFT ($\sim 2.5\text{--}3.5\text{ s}$ full stream, $0\text{ GPU cost}$)** | **VERIFIED** |
| **Pipelined Option A Perceived TTFT** | Warm SSE greeting chunk (`backend/main.py:1364-1365`) | $<300\text{ ms}$ | **$<300\text{ ms}$ immediate SSE greeting ($5.68\text{ s}$ warm refiner TTFT)** | **VERIFIED** |
| **Modal L4 MedGemma Warm Latency** | 20 synthetic scenarios on NVIDIA L4 (`INFERENCE_MAX_TOKENS=800`) | $<25.0\text{ s}$ | **$15.4\text{ s}$ p50 / $21.0\text{ s}$ p95 ($18.8\text{ s}$ p50 / $25.2\text{ s}$ p95 E2E)** | **VERIFIED** |
| **Modal Cold-Start Fallback Drill** | Real cold container request intercepted at `MODAL_TIMEOUT_SEC=50.0s` | $<85.0\text{ s}$ (Zero 504s) | **$36.77\text{ s}\text{--}53.5\text{ s}$ total completion ($0$ user-visible 504s)** | **VERIFIED** |
| **Cloud Run Traffic Rollback Drill** | `gcloud run services update-traffic` revision shift | $<15.0\text{ s}$ | **$7.82\text{ s}$ rollback / $6.75\text{ s}$ roll-forward** | **VERIFIED** |

---

## 10. Planning, Governance & Execution Methodology

### 10.1 Weighted Multi-Criteria Decision Analysis (MCDA) Framework (`docs/audit/DECISIONS.md`)
All architectural trade-offs were evaluated using a formal 6-dimension weighted scoring matrix ($1\text{--}5$ scale):
$$\text{Score} = 0.35(\text{Patient Safety}) + 0.20(\text{Privacy/UU PDP}) + 0.15(\text{Reliability}) + 0.10(\text{Cost}) + 0.10(\text{Simplicity}) + 0.10(\text{Latency})$$

| Decision ID | Architectural Question | Selected Option & Score | Rejected Alternative & Score | Primary Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-01** | Rate-Limit Trust & Storage | In-process SlowAPI + GFE last-IP / Trusted Proxy CIDR + 500/hr spend breaker (**4.80 / 5.00**) | Distributed Redis rate limiter (**3.80**) / Socket-only IP (**3.70**) | Zero Redis cost/maintenance while eliminating `X-Forwarded-For` spoofing behind Cloud Run GFE. |
| **DEC-02** | Session State & Turn Cap | Stateless HMAC-SHA256 Signed Session Token (**4.90 / 5.00**) | Persistent PostgreSQL/SQLite DB (**3.25**) / Unsigned client state (**3.30**) | Enforces 30-turn cap & 30m inactivity lock truthfully with zero UU PDP persistent health data storage liability. |
| **DEC-03** | Obstetric Triage Engine | Negation-Aware Regex Floor + Multi-Turn Scan + C-Section Heuristic (**4.90 / 5.00**) | Pure LLM Triage Classifier (**2.60**) / Static 12-keyword list (**3.05**) | Guarantees $<1\text{ ms}$ deterministic emergency recall ($100\%$) and $0\%$ negation false alarms even during cloud outages. |
| **DEC-04** | Pharmacological Guardrail | Context-Aware Dual-Stage Regex across All Routes (**4.90 / 5.00**) | Blind string replacement on 8 keywords (**3.50**) | Preserves protective clinical warnings (*"jangan minum misoprostol"*) while redacting abortifacients and dosages. |
| **DEC-05** | Timeout & Failover Governance | 50s Modal Budget + Single-Pass Gemini Fallback within 85s Client Abort (**4.60 / 5.00**) | Nested unconstrained timeouts with 120s client wait (**3.00**) | Eliminates browser 504 Gateway Timeouts when Modal GPU is cold-booting. |
| **CLN-DEC-01** | Ultrasound (USG) Uploads | Transparent Triage & Physical Clinic Redirect to dr. Kemas via WA (**5.00 / 5.00**) | Autonomous LLM Vision OCR/Diagnosis (**2.85**) / Remove upload UI (**3.80**) | Eliminates fetal ultrasound hallucination risk and GPU token waste while preserving Linktree patient conversion. |
| **CLN-DEC-02** | Bot Persona & Legal Identity | **ArisMom AI** Virtual Assistant under dr. Kemas Anhar, SpOG, MARS (**5.00 / 5.00**) | First-person physician impersonation *"Saya dr. Kemas"* (**2.10**) | Eliminates personal physician malpractice and UU Kesehatan No. 17/2023 SIP regulatory liability. |
| **CLN-DEC-03** | Symptom vs. FAQ Priority | Clinical Symptom Check Before FAQ Fast-Path (**5.00 / 5.00**) | Execute FAQ regex before clinical check (**2.20**) | Prevents acute pain or bleeding queries containing *"jadwal"* from being hijacked by clinic hours. |

### 10.2 Multi-Phase Execution Lifecycle (Phases 0–4)
1. **Phase 0 & 1 — Reconnaissance & Baseline Audit (`docs/audit/AUDIT.md`)**: Audited baseline commit `87fa60e`, verifying 32 findings (7 Critical, 11 High, 10 Medium, 4 Low) across security, clinical safety, UU PDP privacy, and container operations.
2. **Phase 2 — Clinician Alignment & MCDA Consensus (`docs/audit/DECISIONS.md`, `docs/audit/CLINICIAN_REVIEW.md`)**: Established the ArisMom AI supervised persona, USG physical redirection policy, negation-aware triage rules, and abortifacient guardrails under clinical director **dr. Kemas Anhar, SpOG, MARS**.
3. **Phase 3 — System Hardening & L4 Inference Optimization (`docs/MEDGEMMA_OPTIMIZATION.md`)**: Deployed Modal NVIDIA L4 vLLM (`medgemma-1.5-4b-it`), implemented the 4 optimization pillars (75.8% latency reduction), built the SSE streaming pipeline, and expanded the test harness from 29 to 65 automated tests.
4. **Phase 4 — Production Readiness Audit & 4-Batch Remediation (`docs/reviews/PROD_READINESS_AUDIT.md`, `STAGING_REPORT.md`)**:
   * *Batch 1 (Security & Cost)*: Patched Cloud Run GFE last-IP parsing (`SEC-01`), removed landing-page warmup & throttled `/api/warmup` to `2/min` (`CST-01`), disabled `/api/test/error/*` in prod (`SEC-02`), added non-prod `X-Robots-Tag: noindex` (`PRV-02`).
   * *Batch 2 (Reliability & CI/CD)*: Aligned `.github/workflows/deploy.yml` Cloud Run timeout from `65s` to `120s` (`REL-01`) and aligned `INFERENCE_MAX_TOKENS=800` across prod deploy scripts (`OPS-02`).
   * *Batch 3 (Clinical Safety & Circuit Breaker)*: Activated `check_gemini_spend_budget()` across all inference/stream paths (`CST-02`) and inverted `classify_image_modality()` failure default to conservative `"USG"` (`CLN-01`).
   * *Batch 4 (Privacy UI & Doc Synchronization)*: Added image PII cropping banners (`PRV-01`), standardized doctor identity (`dr. Kemas Anhar, SpOG, MARS`) and WhatsApp (`6281274624399`), deployed revision `medgemma-staging-00022-dkn`, and verified 11/11 live smoke tests plus live GFE spoof and warmup rate-limit probes.


### 10.3 Operational Runbook Quick Reference
```bash
# 1. Local Development & Full Verification Suite (65 Pytest + TypeScript Lint + Vite Build)
python -m pytest backend/tests/ -v
npm run lint -w frontend && npm run build -w frontend

# 2. Automated Staging Deployment (Modal Staging + Artifact Registry + Cloud Run medgemma-staging + Smoke Suite)
.\scripts\deploy_staging.ps1   # or ./scripts/deploy_staging.sh

# 3. Live End-to-End Smoke Verification (11 Assertions / 10 Sections)
python scripts/smoke_test.py --url https://medgemma-staging-h4mwgx73fq-et.a.run.app

# 4. Zero-Rebuild Production Promotion (Retags verified gateway:staging digest -> gateway:prod & deploys medgemma-prod)
.\scripts\deploy_prod.ps1      # or ./scripts/deploy_prod.sh (Requires explicit owner sign-off; isolate prod secrets first per OPS-01)

# 5. Instant Emergency Rollback (<8 Seconds)
gcloud run services update-traffic medgemma-prod --region asia-southeast2 --to-revisions <PREVIOUS_REVISION>=100
modal app rollback medgemma-inference --env main
```
