# MedGemma OB/GYN Consultation Platform
### `medgemma-obgyn-consultation-workspace` (v1.1.0)

[![CI/CD Pipeline](https://github.com/Kokorody/medgemma-Obgyn-Consultation/actions/workflows/ci.yml/badge.svg)](https://github.com/Kokorody/medgemma-Obgyn-Consultation/actions/workflows/ci.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.0.1-61DAFB.svg?logo=react&logoColor=black)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.1.14-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![llama.cpp](https://img.shields.io/badge/llama.cpp-CUDA_Accelerated-F05032.svg)](https://github.com/ggerganov/llama.cpp)
[![Google GenAI](https://img.shields.io/badge/Google_GenAI-Gemini_2.5_Flash-4285F4.svg?logo=google&logoColor=white)](https://aistudio.google.com)
[![Pytest](https://img.shields.io/badge/Pytest-29_Passed-green.svg?logo=pytest&logoColor=white)](https://pytest.org)

---

## 1. Project Title & Overview

The **MedGemma OB/GYN Consultation Gateway** is an enterprise-grade, asynchronous clinical consultation platform engineered to provide safe, empathetic, and multi-layered obstetric and gynecological guidance. The architecture integrates local edge-quantized open medical models (MedGemma GGUF) with resilient cloud-scale language model fallbacks (Google GenAI Gemini 2.5 Flash / 2.0 Flash), governed by strict concurrency semaphores, deterministic emergency triage heuristics, automated pharmacological safety guardrails, and a comprehensive client/server error resilience subsystem.

Built with an asynchronous Python FastAPI ASGI gateway and complemented by a React 19 Single Page Application (SPA), the system guarantees deterministic fail-safe behavior for high-risk obstetric emergencies while optimizing latency, inference privacy, and mobile cellular data usage.

### Key Capabilities

* **Deterministic Obstetric Emergency Triage**: Instant regex-driven red-flag classification detecting 12 critical obstetric emergencies (e.g., severe hemorrhage, premature rupture of membranes, eclampsia/seizures, acute abdominal distress) and short-circuiting to immediate emergency room (IGD / 119) directives without LLM hallucination risk or inference latency ([`backend/main.py:L362-L367`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L362-L367), [`backend/main.py:L626-L633`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L626-L633)).
* **Zero-Cost Clinic Fast-Path FAQ Intercept**: Sub-millisecond deterministic regex routing for clinic operating hours, location, USG 4D pricing, WhatsApp registration, and ultrasound preparations without consuming LLM inference tokens ([`backend/main.py:L369-L437`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L369-L437), [`backend/main.py:L635-L644`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L635-L644)).
* **Hierarchical Dual-Model Fallback Engine**: In-process GGUF quantized execution via `llama-cpp-python` with CUDA kernel offloading, falling over hierarchically to secondary OpenAI-compatible endpoints (LM Studio on port 1234) and resilient Google GenAI cloud services (`gemini-2.5-flash` primary, `gemini-2.0-flash` secondary with Tenacity exponential backoff) ([`backend/main.py:L711-L766`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L711-L766)).
* **Client-Side & Server-Side Error Resilience (4xx & 5xx)**: Complete error recovery subsystem featuring a root React `ErrorBoundary`, dedicated mobile-first `ErrorPage`, standardized `errorCatalog.ts` covering codes `400`, `403`, `404`, `429`, `500`, `502`, `503`, and `504`, alongside backend diagnostic test endpoints (`/api/test/error/{code}`) ([`frontend/src/components/ErrorBoundary.tsx:L25-L70`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ErrorBoundary.tsx#L25-L70), [`backend/main.py:L850-L884`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L850-L884)).
* **Mobile-First Client-Side Canvas Optimizer**: Offscreen HTML5 Canvas downsampling high-resolution smartphone camera photos (5-15MB) to max dimension 1280px WebP at 0.82 quality (<300KB, ~98% data savings) while preserving critical ultrasound text legibility ([`frontend/src/utils/imageOptimizer.ts:L24-L114`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/utils/imageOptimizer.ts#L24-L114)).
* **Strict Concurrency Governance**: Ingress execution throttled through `asyncio.Semaphore(MAX_CONCURRENT_INFERENCES)` to isolate GPU and CPU memory overhead and prevent out-of-memory (OOM) faults during concurrent local model passes ([`backend/main.py:L55`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L55), [`backend/main.py:L714-L726`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L714-L726)).
* **Indonesian Privacy & UU PDP Compliance**: Built-in masking of 16-digit Indonesian National IDs (NIK), phone numbers, and card numbers, accompanied by a session purge endpoint (`POST /api/privacy/purge`) for statutory Right to Erasure ([`backend/main.py:L174-L220`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L174-L220), [`backend/main.py:L582-L593`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L582-L593)).
* **Automated Pharmacological Safety Guardrails**: Post-generation regex scanning intercepting and redacting high-risk abortifacients, scheduled antibiotics, and unauthorized clinical dosage schemes to maintain zero-prescription compliance ([`backend/main.py:L439-L453`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/main.py#L439-L453)).
* **Voice-Enabled Ingress Accessibility**: Native Web Speech API integration (`SpeechRecognition` / `webkitSpeechRecognition`) supporting Indonesian (`id-ID`) continuous speech-to-text dictation with live interim transcript synchronization ([`frontend/src/components/ChatInput.tsx:L12-L88`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/frontend/src/components/ChatInput.tsx#L12-L88)).

---

## 2. Tech Stack Matrix

| Layer | Technology | Primary Package / Version | Architectural Role |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | Python ASGI | `python 3.10+` / `fastapi>=0.110.0` | Ingress routing, middleware pipeline, exception mapping, static asset mounts |
| **ASGI Web Server** | Uvicorn | `uvicorn[standard]>=0.28.0` | Production HTTP/1.1 server utilizing `uvloop` event loop and `httptools` |
| **Data Validation** | Pydantic | `pydantic>=2.6.0` | Strict schema typing, Base64 size limits, MIME validation, PII sanitization |
| **Local LLM Engine** | llama.cpp Python | `llama-cpp-python>=0.2.55` | In-process GGUF inference, CUDA compilation (`-DGGML_CUDA=on`), FlashAttention |
| **Cloud LLM SDK** | Google GenAI SDK | `google-genai>=0.1.0` | Client for Gemini Gatekeeper, cloud clinical extraction, and persona refiner |
| **Fault Resilience** | Tenacity | `tenacity` | Random exponential backoff with jitter on transient 429/503 cloud API errors |
| **HTTP Client** | HTTPX | `httpx>=0.27.0` | Asynchronous client connecting to secondary OpenAI-compatible endpoints (port 1234) |
| **Rate Limiting** | SlowAPI | `slowapi>=0.1.9` | Real client IP throttling (`get_real_client_ip`) on `/api/chat` ingress |
| **Configuration** | Python-Dotenv | `python-dotenv>=1.0.0` | Cascade loading of variables from `secrets/.env`, `.env`, and OS environment |
| **Test Harness** | Pytest / TestClient | `pytest>=8.0.0` | 29 unit and integration tests covering triage, probes, errors, and degradation |
| **Frontend Framework**| React | `react^19.0.1` / `react-dom^19.0.1` | Declarative UI state, reactive hooks, virtual DOM reconciler, lazy Suspense |
| **Build & Dev Tool** | Vite | `vite^6.2.3` / `@vitejs/plugin-react^5.0.4`| Hot Module Replacement (HMR), tree shaking, dev reverse proxy |
| **Styling & Design** | Tailwind CSS | `tailwindcss^4.1.14` / `@tailwindcss/vite`| Utility CSS v4 engine, medical color tokens, glassmorphism, responsive styles |
| **Motion Physics** | Motion | `motion^12.23.24` | GPU-accelerated declarative layout animations and onboarding transitions |
| **Iconography** | Lucide React | `lucide-react^0.546.0` | Medical symbols (`HeartPulse`, `Baby`, `Pill`, `AlertTriangle`, `ServerCrash`) |
| **Type Integrity** | TypeScript | `typescript~5.8.2` | Compile-time strict typing across components and API data contracts |
| **Voice Ingress** | Web Speech API | Browser Native (`id-ID`) | Speech-to-text dictation with live interim transcript synchronization |
| **Containerization** | Docker Multi-Stage | `nvidia/cuda:12.2.2` + `node:22-bookworm` | Multi-stage build isolating Node tooling and CUDA C++ build dependencies |
| **CI/CD Automation** | GitHub Actions | `ubuntu-latest` / `actions/checkout@v4` | Automated linting, typechecking, frontend build, and Pytest execution |

---

## 3. Prerequisites

Before setting up the project locally, verify that your environment satisfies these prerequisites:

* **Operating System**: Linux (Ubuntu 22.04+), macOS (Apple Silicon M1/M2/M3/M4 supported), or Windows 10/11 (native PowerShell or WSL2).
* **Python**: Version `3.10` or higher (`python --version` or `py -3.10 --version`).
* **Node.js**: Version `20.x` or `22.x LTS` (`node --version`) and `npm` (`npm --version`).
* **C++ Compiler & CMake** (Required for compiling `llama-cpp-python`):
  * **Windows**: Visual Studio 2022 Community (with "Desktop development with C++" workload) and [CMake](https://cmake.org/download/).
  * **Linux (Ubuntu/Debian)**: `sudo apt-get update && sudo apt-get install -y build-essential cmake`.
  * **macOS**: Xcode Command Line Tools (`xcode-select --install`).
* **Hardware Acceleration (Optional, but recommended for local GGUF)**:
  * NVIDIA GPU with CUDA Toolkit 12.x or 11.8 installed (for `-DGGML_CUDA=on`).
  * Apple Silicon Mac (for `-DGGML_METAL=on`).
  * If no GPU is available, the backend runs in pure CPU mode or automatically falls back to Cloud Gemini without crashing.
* **Google Gemini API Key**: Obtain a free or paid API key from [Google AI Studio](https://aistudio.google.com/) for Gatekeeper classification and cloud failovers.

---

## 4. Getting Started

Follow these step-by-step instructions to set up and run the entire platform on a fresh development machine.

### Step 1: Clone the Repository & Configure Environment
```bash
git clone https://github.com/Kokorody/medgemma-Obgyn-Consultation.git
cd medgemma-Obgyn-Consultation

# Copy environment template
cp .env.example .env
```

Open `.env` and configure your credentials:
```ini
GEMINI_API_KEY=AIzaSy...your_gemini_key_here
PORT=8080
RATE_LIMIT_CHAT=20/minute
MODEL_PATH=./backend/model.gguf
CONTEXT_SIZE=2048
LLAMA_THREADS=4
MAX_CONCURRENT_INFERENCES=2
```

---

### Step 2: Set Up Python Virtual Environment & Dependencies

Create and activate a dedicated virtual environment:

```bash
# On Linux / macOS:
python3 -m venv .venv
source .venv/bin/activate

# On Windows PowerShell:
python -m venv .venv
.venv\Scripts\Activate.ps1
```

Upgrade core packaging utilities:
```bash
pip install --upgrade pip setuptools wheel
```

Install backend dependencies based on your hardware profile:

#### Option A: NVIDIA GPU Acceleration (CUDA)
```bash
CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1 pip install --no-binary llama-cpp-python -r backend/requirements.txt
```

#### Option B: Apple Silicon Mac (Metal)
```bash
CMAKE_ARGS="-DGGML_METAL=on" FORCE_CMAKE=1 pip install --no-binary llama-cpp-python -r backend/requirements.txt
```

#### Option C: Standard CPU Mode (Development / CI / Cloud Containers)
```bash
pip install -r backend/requirements.txt
```

---

### Step 3: Download Local Model Weights (Optional)

If running the local GGUF model in-process, download the official quantized weights into the `./backend/` directory:

```bash
# Download official quantized weights (~2.3GB)
curl -L -o ./backend/model.gguf \
  "https://storage.googleapis.com/obgyn-ai-consultant-medgemma-kmsmr/medgemma-1.5-4b-it-Q4_K_S.gguf"
```

> **Note**: If `model.gguf` is absent, the server logs a warning during startup and seamlessly operates in **Cloud Gemini Fallback Mode** without terminating.

---

### Step 4: Install Frontend Dependencies

From the repository root:
```bash
npm install
```

---

### Step 5: Start the Development Servers

You can run both servers independently or concurrently in separate terminal windows:

#### Terminal 1: Backend ASGI Server
```bash
# With .venv activated:
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8080
```
Verify backend readiness:
```bash
curl http://127.0.0.1:8080/ready
```

#### Terminal 2: Frontend Vite Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser. The Vite dev server automatically proxies API calls (`/api`, `/healthz`, `/ready`) to `http://127.0.0.1:8080`.

---

## 5. Architecture Overview

### Directory Structure
```
medgemma-obgyn-consultation/
├── .agents/skills/            # Agentic specialized skill suites
├── .github/workflows/         # CI/CD automated pipeline (lint, typecheck, pytest)
├── backend/
│   ├── tests/
│   │   ├── __init__.py
│   │   └── test_backend.py    # 29 Pytest test cases (triage, validation, 4xx/5xx)
│   ├── main.py                # FastAPI gateway, 4-layer pipeline, error handlers
│   ├── requirements.txt       # Python dependencies (FastAPI, SlowAPI, GenAI, etc.)
│   └── model.gguf             # Quantized GGUF model weights (optional local)
├── frontend/
│   ├── public/
│   │   └── manifest.json      # PWA standalone manifest
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatBubble.tsx         # Message bubbles with clinical term parser
│   │   │   ├── ChatInput.tsx          # Text, voice dictation (id-ID), image attach
│   │   │   ├── Disclaimer.tsx         # Non-intrusive clinical disclaimer banner
│   │   │   ├── ErrorBoundary.tsx      # React root error boundary
│   │   │   ├── ErrorPage.tsx          # 4xx/5xx error interface with IGD/WA actions
│   │   │   ├── LandingPage.tsx        # Mobile Instagram Bio/Linktree portal
│   │   │   ├── OnboardingForm.tsx     # 3-Step SBAR intake wizard + UU PDP consent
│   │   │   └── TermsPrivacyModal.tsx  # UU PDP No. 27/2022 privacy specification
│   │   ├── utils/
│   │   │   ├── clinicConfig.ts        # Clinic Arissa data & WhatsApp generator
│   │   │   ├── errorCatalog.ts        # Catalog of 4xx and 5xx error definitions
│   │   │   └── imageOptimizer.ts      # HTML5 Canvas client-side image compression
│   │   ├── services/
│   │   │   └── apiService.ts          # REST client with AbortController timeout
│   │   ├── App.tsx                    # Main app state, routing, error interceptor
│   │   ├── index.css                  # Tailwind CSS v4 design tokens & utilities
│   │   ├── main.tsx                   # Root entry wrapping App in ErrorBoundary
│   │   └── types.ts                   # TypeScript interfaces (ChatMessage, PatientContext)
│   ├── package.json                   # Frontend dependencies and scripts
│   └── vite.config.ts                 # Vite bundler configuration and dev proxy
├── Dockerfile                         # Production multi-stage CUDA container
├── package.json                       # Workspace root orchestration scripts
├── ARCHITECTURE.md                    # Deep-dive systems architecture specification
└── README.md                          # Comprehensive project documentation
```

### Request Lifecycle & Data Flow

```
1. Client Submission:
   User enters symptom and/or attaches ultrasound photo in frontend.
   Canvas Optimizer downsamples image to 1280px WebP (<300KB).
   POST /api/chat payload dispatched to FastAPI gateway.

2. Ingress & Security Verification:
   Middleware sets nosniff, DENY, HSTS, CSP headers.
   SlowAPI inspects real client IP (Cloudflare / X-Forwarded-For).
   If IP exceeds 20 req/min -> returns HTTP 429 JSON with Retry-After: 60.

3. Layer 1: Emergency Regex Triage:
   Scans message against 12 high-risk obstetric emergency keywords.
   Matches short-circuit immediately -> HTTP 200 { role: "system_triage" } advising immediate IGD / 119 care.

4. Layer 1.5: Clinic Fast-Path FAQ Router:
   Scans message against deterministic clinic knowledge regexes (Hours, Location, Pricing, Prep, WhatsApp).
   Matches return instant (<1ms) response with zero LLM API token consumption.

5. Layer 2: Gatekeeper Classifier:
   Multimodal check: If image is present, automatically coerces to MEDICAL.
   Otherwise queries Gemini 2.5 Flash with GATEKEEPER_PROMPT.
   Fail-Safe: If cloud API fails, defaults to MEDICAL to prevent missed diagnoses.

6. Layer 3: Clinical Reasoning & Fact Extraction (Medical Route):
   Serializes patient SBAR context (Age, Parity, LMP, C-Section, Miscarriage).
   Acquires asyncio.Semaphore(MAX_CONCURRENT_INFERENCES).
   Pathway A: In-process llama-cpp-python GGUF execution.
   Pathway B: Secondary local LM Studio HTTP endpoint (port 1234).
   Pathway C: Cloud Google GenAI (Tenacity 3x retry; gemini-2.5-flash -> gemini-2.0-flash).
   Cleans special tokens (<unused94>, <think>, markdown code blocks).

7. Layer 4: Persona Refinement & Safety Sanitization:
   Adapts clinical facts into dr. Kemas Anhar SpOG WhatsApp empathetic conversational style.
   Post-generation regex scans and redacts abortifacients, antibiotics, and specific dosages.
   Appends physical examination disclaimer.
   Returns ChatResponse JSON to client.
```

---

## 6. Environment Variables Reference

| Variable Name | Required? | Default / Fallback | Type | Description & System Impact |
| :--- | :--- | :--- | :--- | :--- |
| `PORT` | Optional | `8080` (Docker) / `8000` (Dev) | `integer` | TCP port on which FastAPI / Uvicorn binds and listens. |
| `ALLOWED_ORIGINS` | Optional | `*` (wildcard in dev) | `string` | Comma-delimited list of CORS permitted origins (e.g. `http://localhost:3000`). |
| `LOG_LEVEL` | Optional | `INFO` | `string` | Logging verbosity level (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`). |
| `RATE_LIMIT_CHAT` | Optional | `20/minute` | `string` | SlowAPI rate limit expression applied to `/api/chat` per client IP address. |
| `MAX_IMAGE_SIZE_MB`| Optional | `5` | `integer` | Maximum permitted file size in megabytes for Base64 image uploads. |
| `GEMINI_API_KEY` | **Required for Cloud** | `""` (empty string) | `string` | Secret API key for Google GenAI SDK. Required for Gatekeeper, Refiner, and Cloud Fallback. |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | `string` | Primary Google Gemini model used for Gatekeeper triage, clinical fallback, and refiner. |
| `GEMINI_FALLBACK_MODEL` | Optional | `gemini-2.0-flash` | `string` | Secondary Google Gemini model invoked by Tenacity if primary model throws 503/429. |
| `MODEL_PATH` | Optional | `./backend/model.gguf` | `string` | Filesystem path to the local GGUF quantized model weights. |
| `CONTEXT_SIZE` | Optional | `2048` | `integer` | Context window token capacity (`n_ctx`) allocated for embedded `llama.cpp`. |
| `LLAMA_THREADS` | Optional | `4` | `integer` | Number of CPU compute threads (`n_threads`) assigned to `llama.cpp`. |
| `MAX_CONCURRENT_INFERENCES` | Optional | `2` | `integer` | Capacity of `asyncio.Semaphore` governing concurrent local GGUF model executions. |
| `LOCAL_LLM_URL` | Optional | `http://127.0.0.1:1234/v1/chat/completions` | `string` | Secondary HTTP endpoint for an external OpenAI-compatible inference server (LM Studio). |
| `LOCAL_LLM_MODEL`| Optional | `medgemma-1.5-4b-it` | `string` | Model identifier passed in the JSON payload to the secondary local inference server. |
| `VITE_CLINIC_WA_NUMBER` | Optional | `6281273933399` | `string` | WhatsApp phone number for direct patient clinic reservations. |

---

## 7. Available Scripts

The following commands are available across the workspace:

### Workspace Root Scripts (`package.json`)
| Command | Action |
| :--- | :--- |
| `npm run dev` | Launches the Vite frontend development server on port 3000 (`-w frontend`). |
| `npm run dev:backend` | Starts the FastAPI backend with auto-reload enabled on port 8000. |
| `npm run build` | Compiles the production frontend bundle into `frontend/dist/`. |
| `npm run preview` | Serves the compiled production frontend locally for inspection. |
| `npm run lint` | Runs TypeScript compiler checks (`tsc --noEmit`) across the frontend. |
| `npm run start` | Starts the production backend on `0.0.0.0:8000`. |

### Backend Test & Verification Commands
| Command | Action |
| :--- | :--- |
| `python -m pytest backend/tests/ -v` | Executes the complete Pytest suite (29 tests) with verbose output. |
| `python -m pytest backend/tests/ -k "test_client_error"` | Runs specific diagnostic error tests. |
| `python -m uvicorn backend.main:app --port 8080` | Starts the backend server on port 8080. |

---

## 8. Automated Testing

The backend includes a comprehensive automated test harness in [`backend/tests/test_backend.py`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/backend/tests/test_backend.py) covering 29 critical clinical and system scenarios:

```bash
# Execute entire test suite
python -m pytest backend/tests/ -v
```

### Test Suite Coverage Breakdown

```
collected 29 items

backend/tests/test_backend.py::test_liveness_probe PASSED                         [  3%]
backend/tests/test_backend.py::test_readiness_probe PASSED                        [  6%]
backend/tests/test_backend.py::test_emergency_triage_keywords PASSED              [ 10%]
backend/tests/test_backend.py::test_clinic_schedule_regex PASSED                  [ 13%]
backend/tests/test_backend.py::test_build_clinical_context PASSED                 [ 17%]
backend/tests/test_backend.py::test_clean_clinical_output PASSED                  [ 20%]
backend/tests/test_backend.py::test_chat_endpoint_validation_empty_history PASSED  [ 24%]
backend/tests/test_backend.py::test_chat_endpoint_emergency_triage PASSED        [ 27%]
backend/tests/test_backend.py::test_chat_endpoint_schedule_intercept PASSED      [ 31%]
backend/tests/test_backend.py::test_chat_endpoint_oversized_image_validation PASSED [ 34%]
backend/tests/test_backend.py::test_chat_endpoint_unsupported_mime_type_validation PASSED [ 37%]
backend/tests/test_backend.py::test_safety_guardrail_prescription_redaction PASSED [ 41%]
backend/tests/test_backend.py::test_chat_endpoint_graceful_degradation PASSED    [ 44%]
backend/tests/test_backend.py::test_security_headers_present PASSED               [ 48%]
backend/tests/test_backend.py::test_sanitize_user_input_prompt_injection PASSED  [ 51%]
backend/tests/test_backend.py::test_get_real_client_ip_resolution PASSED          [ 55%]
backend/tests/test_backend.py::test_spa_static_files_and_manifest PASSED          [ 58%]
backend/tests/test_backend.py::test_mask_sensitive_pii PASSED                     [ 62%]
backend/tests/test_backend.py::test_privacy_purge_endpoint PASSED                 [ 65%]
backend/tests/test_backend.py::test_clinic_faq_resolution_fast_path PASSED        [ 68%]
backend/tests/test_backend.py::test_api_404_returns_structured_json PASSED       [ 72%]
backend/tests/test_backend.py::test_client_error_400 PASSED                       [ 75%]
backend/tests/test_backend.py::test_client_error_403 PASSED                       [ 79%]
backend/tests/test_backend.py::test_client_error_429_rate_limit PASSED            [ 82%]
backend/tests/test_backend.py::test_server_error_500_global_exception_handler PASSED [ 86%]
backend/tests/test_backend.py::test_server_error_502_bad_gateway PASSED           [ 89%]
backend/tests/test_backend.py::test_server_error_503_service_unavailable PASSED   [ 93%]
backend/tests/test_backend.py::test_server_error_504_gateway_timeout PASSED       [ 96%]
backend/tests/test_backend.py::test_spa_browser_route_404_serves_html PASSED     [100%]

======================== 29 passed in ~3.5s ========================
```

---

## 9. Containerization & Production Deployment

The repository includes an enterprise-ready, multi-stage production [`Dockerfile`](file:///c:/Users/Kmsmr/OneDrive/Dokumen/medgemma-Obgyn-Consultation/Dockerfile) with unprivileged non-root security (`appuser:appgroup`) and NVIDIA CUDA acceleration:

### Multi-Stage Build Architecture
1. **Stage 1 (`frontend-builder`)**: Uses `node:22-bookworm-slim` to install dependencies and run `npm run build`, producing optimized static assets in `/app/frontend/dist`.
2. **Stage 2 (`runtime`)**: Uses `nvidia/cuda:12.2.2-runtime-ubuntu22.04` to install Python 3.10, compile `llama-cpp-python` with `-DGGML_CUDA=on`, copy built SPA assets from Stage 1, mount FastAPI backend code, provision non-root user `appuser` (UID 10001), and expose ports.

### Building & Running with Docker

#### Option A: Build with Model Downloaded at Build Time
```bash
docker build \
  --build-arg DOWNLOAD_MODEL=true \
  -t medgemma-obgyn:latest .
```

#### Option B: Build Lightweight Image (Mount Model Volume at Runtime)
```bash
docker build \
  --build-arg DOWNLOAD_MODEL=false \
  -t medgemma-obgyn:latest .
```

#### Run Container with NVIDIA GPU Pass-Through
```bash
docker run -d \
  --name medgemma-service \
  --restart unless-stopped \
  --gpus all \
  -p 8080:8080 \
  -e GEMINI_API_KEY="AIzaSy...your_gemini_key" \
  -e PORT=8080 \
  -e LOG_LEVEL=INFO \
  -e MAX_CONCURRENT_INFERENCES=2 \
  -v /opt/models/medgemma-1.5-4b-it-Q4_K_S.gguf:/app/backend/model.gguf:ro \
  --memory=8g \
  --cpus=4 \
  medgemma-obgyn:latest
```

### Healthcheck Configuration
The Docker container implements native health checks:
```dockerfile
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:${PORT:-8080}/healthz || exit 1
```

* **Liveness Probe**: `GET /healthz` -> Returns `{"status": "ok"}`.
* **Readiness Probe**: `GET /ready` -> Returns `{"status": "ready", "model_loaded": true, "gemini_configured": true, "version": "1.1.0"}`.

---

## 10. Troubleshooting

### 10.1 Diagnostic & HTTP Error Codes

* **Error 400 (Bad Request)**:
  * *Cause*: Payload missing required `chatHistory` array or contains invalid characters.
  * *Resolution*: Ensure request body includes at least one user message (`chatHistory: [{role: "user", content: "..."}]`).
* **Error 403 (Forbidden - UU PDP Timeout)**:
  * *Cause*: Inactivity timeout triggered to protect sensitive medical chat data.
  * *Resolution*: Click "Mulai Sesi Baru" on the `ErrorPage` to clear temporary memory and start fresh.
* **Error 404 (Route Not Found)**:
  * *Cause*: Browser visited an expired Linktree/Instagram link or an unmapped `/api/*` endpoint.
  * *Resolution*: The app automatically renders the medical-themed `ErrorPage`. Click "Kembali ke Beranda" to return to the consultation wizard.
* **Error 429 (Batas Frekuensi / Rate Limit Exceeded)**:
  * *Cause*: Client IP sent more than 20 requests in a 60-second window.
  * *Resolution*: Wait 30–60 seconds for the SlowAPI sliding window to expire. The UI will display a friendly countdown toast.
* **Error 500 (Internal Server Error)**:
  * *Cause*: Unhandled Python backend exception.
  * *Resolution*: The global 500 handler suppresses raw stack traces to prevent PII leakage. Inspect backend logs (`LOG_LEVEL=DEBUG`) to locate the source.
* **Error 502 / 503 / 504 (Service & Gateway Issues)**:
  * *Cause*: Upstream inference timeout (>60s) or offline model weights.
  * *Resolution*: Ensure `GEMINI_API_KEY` is set in `.env` for cloud failover, or verify that `MODEL_PATH` exists on disk.

### 10.2 Local Setup Issues

* **`pytest: The term 'pytest' is not recognized`**:
  * *Cause*: Virtual environment scripts folder is not in your current shell's `PATH`.
  * *Solution*: Use `python -m pytest backend/tests/ -v` which invokes pytest directly through the Python executable.
* **`llama-cpp-python` compilation failure during `pip install`**:
  * *Cause*: Missing CMake or C++ build tools.
  * *Solution*: Ensure Visual Studio Desktop C++ workload (Windows) or `build-essential cmake` (Linux) is installed. Alternatively, install pre-built wheels via:
    `pip install llama-cpp-python --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cu122`
* **Vite Dev Server Port Conflict (Port 3000 in use)**:
  * *Solution*: Change `VITE_PORT` in `.env` or run `npm run dev -- --port 3001`.

---

## 11. Clinical Safety Disclaimer & Ethical Guidelines

> **IMPORTANT CLINICAL NOTICE**:
> The MedGemma OB/GYN Consultation Gateway is an artificial intelligence-assisted educational and triage support tool. It is **NOT** a replacement for direct, in-person clinical examination, ultrasound imaging, or formal diagnosis by a licensed Obstetrician & Gynecologist (SpOG).
>
> In accordance with medical ethics and Indonesian healthcare regulations:
> 1. The system **never prescribes** controlled drugs, antibiotics, or abortifacients.
> 2. Red-flag obstetric emergencies are immediately directed to the nearest Emergency Room (IGD / 119).
> 3. Patients are routinely encouraged to book in-person physical examinations with **dr. Kemas Anhar, SpOG, MARS** at **Klinik Arissa**.

---

## 12. License

This project is licensed under the **Apache License 2.0**. See the [LICENSE](LICENSE) file for complete terms and copyright notices.
