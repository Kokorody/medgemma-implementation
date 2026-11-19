# MedGemma OB/GYN Consultation Gateway — Deployment Runbook

## 1. Architecture Overview

The system runs as a hybrid multi-cloud architecture optimized for low-latency in Indonesia (Palembang), high clinical safety, and a strict **$30/month monthly spending cap** with scale-to-zero economics.

```mermaid
graph TD
    User["End User (Mobile 3G / Desktop)<br/>Palembang, Indonesia"]
    
    subgraph GCP["Google Cloud Platform (asia-southeast2: Jakarta)"]
        GFE["Google Front End (GFE)<br/>HTTPS / TLS 1.3 / Custom Domain"]
        
        subgraph CloudRun["Cloud Run Service (medgemma-staging / medgemma-prod)"]
            SPA["React 19 SPA<br/>(Vite, Static Assets)"]
            FastAPI["FastAPI Gateway (backend/main.py)<br/>• Non-root container (appuser)<br/>• SlowAPI IP Limiter (20/min)<br/>• HMAC Session Validator<br/>• Clinical Red-Flag Triage<br/>• PII De-identification<br/>• Multi-Tier Modality Router<br/>• MODAL_LLM_URL Env Var"]
        end
        
        SM["GCP Secret Manager<br/>• GEMINI_API_KEY<br/>• SESSION_SECRET_KEY<br/>• MODAL_API_KEY"]
        AR["Artifact Registry<br/>asia-southeast2-docker.pkg.dev"]
    end
    
    subgraph ModalCloud["Modal.com (Serverless GPU)"]
        vLLM["MedGemma-1.5-4b-it on NVIDIA L4 (24GB VRAM)<br/>• vLLM OpenAI-compatible Server<br/>• Scale-to-zero (cooldown: 300s)<br/>• Bearer Token Authentication<br/>• Zero Prompt/Completion Logging"]
        Volume[("Modal Persistent Volume<br/>medgemma-cache (8.01 GiB)")]
    end
    
    subgraph GoogleAI["Google Gemini API"]
        Gemini["Gemini 3.5 Flash Lite / Gemini 3.8 Flash<br/>• Gatekeeper Classifier & Refiner (3.5 Flash Lite)<br/>• Single-Pass Direct Medical (3.8 Flash)<br/>• Automatic Multi-Model Cloud Failover<br/>• 500 calls/hr spend breaker"]
    end

    User -->|HTTPS| GFE
    GFE --> CloudRun
    CloudRun -->|Read on startup| SM
    FastAPI -->|Non-USG Clinical Images: Bearer Auth / 50s budget| vLLM
    vLLM --> Volume
    FastAPI -->|Direct Medical Text & Fallback: Tenacity + 85s Client Abort| Gemini
    FastAPI -->|Gatekeeper & Refiner| Gemini
```

---

## 2. Cost Analysis & Budget Forecast ($30/Month Hard Cap)

### Pricing Assumptions
1. **Modal NVIDIA L4 GPU**: $0.80/hour ($0.000222/second). Idle = $0.00. Scaledown window = 300 seconds (5 minutes).
2. **GCP Cloud Run (CPU: 1 vCPU, 512MiB RAM, Jakarta `asia-southeast2`)**: 
   - Free tier includes 2,000,000 requests and 360,000 vCPU-seconds per month.
   - Idle (`min-instances=0`) = $0.00.
3. **GCP Secret Manager**: 6 active secret versions = ~$0.36/month.
4. **GCP Artifact Registry**: ~200MB slim CPU container image = ~$0.02/month.
5. **Google Gemini API**: Free tier + `Gemini 3.5 Flash Lite` (Gatekeeper & Refiner) and `Gemini 3.8 Flash` (Direct Medical & Fallback) pay-as-you-go.

### Monthly Cost Estimation Table

| Component | Idle Scenario (0 traffic) | Typical Usage (~20 consults/day, 600 sessions/mo) | Burst Scenario (Up to 16 concurrent GPU seqs; >16 spills to Gemini) |
| :--- | :--- | :--- | :--- |
| **Modal NVIDIA L4** | **$0.00** (scale-to-zero) | **~$18.91** (~20 consults/day × ~142s compute + cooldown @ $0.000222/s; text consults bypass Modal) | **$28.50** (hard cap enforced at $30 workspace limit; max `2` containers × `8` seqs) |
| **GCP Cloud Run** | **$0.00** (min-instances=0) | **$0.00** (fully within 2M requests free tier) | **$0.85** (~60,000 requests) |
| **GCP Secret Manager** | **$0.36** | **$0.36** | **$0.36** |
| **GCP Artifact Registry**| **$0.02** | **$0.02** | **$0.05** |
| **Gemini API** | **$0.00** | **~$0.25–$0.80** (Gatekeeper + direct medical / fallbacks) | **$2.20** (Spend breaker limits to 500/hr per instance) |
| **Total Estimated Cost** | **~$0.38 / month** | **~$19.54–$20.09 / month** | **~$31.96 / month** (Modal capped at $30) |

---

## 3. Deployment Guide

### Prerequisites
- Google Cloud SDK (`gcloud`) authenticated (`gcloud auth login`).
- Modal CLI configured (`python -m modal setup`).
- Docker engine running locally or Cloud Build enabled.

### One-Command Deployment: STAGING

Run the automated staging deploy script:
```powershell
# Windows PowerShell
.\scripts\deploy_staging.ps1
```
Or on Linux/macOS:
```bash
./scripts/deploy_staging.sh
```

#### What the script does automatically:
1. Validates prerequisites (`gcloud`, `modal`, `docker`).
2. Deploys the Modal inference app to the `staging` environment:
   ```bash
   modal deploy modal_app/serve.py --env staging
   ```
3. Authenticates Docker with Google Artifact Registry:
   ```bash
   gcloud auth configure-docker asia-southeast2-docker.pkg.dev --quiet
   ```
4. Builds the slim production container (`Dockerfile.cloudrun`):
   ```bash
   docker build -f Dockerfile.cloudrun -t asia-southeast2-docker.pkg.dev/arissa-care/medgemma-repo/gateway:staging .
   docker push asia-southeast2-docker.pkg.dev/arissa-care/medgemma-repo/gateway:staging
   ```
5. Mounts existing GCP Secret Manager secrets (`GEMINI_API_KEY`, `SESSION_SECRET_KEY`, `MODAL_API_KEY`; provision/sync beforehand via `scripts/setup_gcp_secrets.py` or `scripts/sync_secrets.py`).
6. Deploys `medgemma-staging` to Cloud Run in `asia-southeast2` with:
   - `min-instances=0`, `max-instances=2`, `concurrency=80`, `timeout=120s`, `memory=512Mi`, `cpu=1`.
   - Environment variables: `MODAL_TIMEOUT_SEC=50.0`, `INFERENCE_MAX_TOKENS=800`, `GATEKEEPER_MODEL=gemini-3.5-flash-lite`, `REFINER_MODEL=gemini-3.5-flash-lite`, `GEMINI_MODEL=gemini-3.8-flash`, `GEMINI_FALLBACK_MODEL=gemini-flash-latest`.
7. Executes `python scripts/smoke_test.py --url <STAGING_URL>` to verify clinical safety, triage, and inference endpoints (11 assertions across 10 sections).

---

### One-Command Deployment: PRODUCTION Promotion

To promote the tested staging image directly to production without rebuilding:
```powershell
.\scripts\deploy_prod.ps1
```

#### Promotion Strategy:
- **Zero Rebuild**: Reuses the exact image digest tested in staging (`gateway:staging` tagged as `gateway:prod`).
- **Modal Main**: Deploys `modal_app/serve.py` to Modal's `main` production environment.
- **Scale Settings**: `min-instances=0` (or `min-instances=1` if instant response is prioritized over idle savings), `max-instances=3`.

---

## 4. Rollback Runbook

### Instant Cloud Run Rollback (Single Command)
If an issue occurs in production, route 100% of traffic back to the previous stable revision in seconds:
```bash
# List recent revisions
gcloud run revisions list --service medgemma-prod --region asia-southeast2

# Roll back immediately to previous revision (e.g. medgemma-prod-00004-abc)
gcloud run services update-traffic medgemma-prod \
  --region asia-southeast2 \
  --to-revisions PREVIOUS_REVISION_NAME=100
```

### Modal Inference Rollback
To roll back the Modal inference deployment to an earlier state:
```bash
modal app list --env main
modal app rollback medgemma-inference --env main
```

---

## 5. Secrets Management & Rotation

All credentials are encrypted and stored in **Google Cloud Secret Manager** and **Modal Secrets**.

| Secret Name | Location | Usage | Rotation Command |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | GCP Secret Manager | Gemini triage & fallback | `gcloud secrets versions add GEMINI_API_KEY --data-file=-` |
| `SESSION_SECRET_KEY` | GCP Secret Manager | HMAC-SHA256 session tokens | `gcloud secrets versions add SESSION_SECRET_KEY --data-file=-` |
| `MODAL_API_KEY` | GCP Secret Manager & Modal | Shared Bearer token for vLLM | Update in Modal Secret `medgemma-api-key` & GCP Secret Manager |

---

## 6. Monitoring, Observability & Guardrails

### 1. Spending Guardrails
- **GCP Budget Alert**: Configured for $30/month with alert triggers at 50% ($15), 90% ($27), and 100% ($30).
- **Modal Workspace Spend Limit**: Enforced at $30/month directly in the Modal account dashboard.
- **In-Memory Gemini Breaker**: Hard cap of 500 calls/hour in `backend/main.py:1148-1160` prevents cascading API spend across `call_gemini`, `stream_generator`, and synchronous `/api/chat`.

### 2. Uptime Health Probes
- **Internal Container Liveness Probe**: `GET /healthz` (used by `Dockerfile.cloudrun` `HEALTHCHECK` on `localhost:8080/healthz`). Note: Google Front End (GFE) reserves `/healthz` externally (returns HTTP 404), so external monitoring probes must use `GET /ready` or `GET /api/healthz`.
- **Readiness Probe**: `GET /ready` (or `GET /api/ready`, verifies metadata and gateway readiness).
- **Container Warmup Ping**: `POST /api/warmup` (rate-limited at `2/minute` via SlowAPI in `backend/main.py:1085`; automatic landing/consent-screen warmup ping was removed from the frontend to prevent Denial-of-Wallet GPU activation).

### 3. Client IP Rate Limiting & Environment Hygiene
- **GFE IP Resolution**: Handled via `backend/main.py:112-141`: `get_real_client_ip` extracts the real client IP from `X-Forwarded-For` by reading the verified last IP appended by the Google Cloud Run Front End (GFE) when `K_SERVICE` is set, preventing header spoofing and shared IP throttling across different patients.
- **Search Index & Diagnostic Protection**: Non-production environments (`ENVIRONMENT != "production"`) emit `X-Robots-Tag: noindex, nofollow` (`backend/main.py:185-186`), while `/api/test/error/{code}` returns HTTP 404 when `ENVIRONMENT == "production"` (`backend/main.py:2197-2198`).

---

## 7. Custom Domain Setup for Production

1. Verify domain ownership in Google Cloud:
   ```bash
   gcloud domains verify yourdomain.com
   ```
2. Map the custom domain to the production Cloud Run service:
   ```bash
   gcloud beta run domain-mappings create \
     --service medgemma-prod \
     --domain konsultasi.yourdomain.com \
     --region asia-southeast2
   ```
3. Add the DNS records provided by Google Cloud (CNAME or A/AAAA records) to your DNS registrar (e.g. Cloudflare, Niagahoster, Namecheap). Google automatically issues and renews an SSL/TLS certificate.
