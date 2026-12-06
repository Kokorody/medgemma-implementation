#!/usr/bin/env bash
# ==============================================================================
# Automated Production Promotion Script for MedGemma Gateway to Google Cloud Run
# ==============================================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-arissa-care}"
REGION="${REGION:-asia-southeast2}"
SERVICE_NAME="${SERVICE_NAME:-medgemma-prod}"
REPO_NAME="${REPO_NAME:-medgemma-repo}"
MODAL_URL="${MODAL_URL:-https://kmsmuhammadrafi--medgemma-inference-serve.modal.run/v1/chat/completions}"
ALLOWED_ORIGINS="${ALLOWED_ORIGINS:-https://aris.mom,https://www.aris.mom}"

STAGING_TAG="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/gateway:staging"
PROD_TAG="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/gateway:prod"

echo "=== MedGemma Gateway Production Promotion (${REGION}) ==="

# 1. Deploy Modal Production
echo "[1/4] Deploying Modal inference app to 'main' production environment..."
python3 -m modal deploy modal_app/serve.py --env main

# 2. Re-tag staging image to prod in Artifact Registry (Zero Rebuild, No Local Docker Pull Needed)
echo "[2/4] Promoting tested image digest from staging to prod..."
gcloud artifacts docker tags add "${STAGING_TAG}" "${PROD_TAG}" --quiet

# 3. Deploy to Cloud Run
echo "[3/4] Deploying to Cloud Run Production..."
if ! gcloud secrets describe EDGE_AUTH_SECRET --project="${PROJECT_ID}" &>/dev/null; then
    echo "ERROR: EDGE_AUTH_SECRET is missing in GCP Secret Manager (${PROJECT_ID}). Provision it before deploying production behind Cloudflare." >&2
    exit 1
fi

gcloud run deploy "${SERVICE_NAME}" \
    --project="${PROJECT_ID}" \
    --image="${PROD_TAG}" \
    --platform=managed \
    --region="${REGION}" \
    --allow-unauthenticated \
    --min-instances=0 \
    --max-instances=3 \
    --concurrency=80 \
    --timeout=120s \
    --memory=512Mi \
    --cpu=1 \
    --set-env-vars="^;^ENVIRONMENT=production;MODAL_LLM_URL=${MODAL_URL};ALLOWED_ORIGINS=${ALLOWED_ORIGINS};MODAL_TIMEOUT_SEC=50.0;INFERENCE_MAX_TOKENS=800;GATEKEEPER_MODEL=gemini-3.5-flash-lite;REFINER_MODEL=gemini-3.5-flash-lite;GEMINI_MODEL=gemini-3.8-flash;GEMINI_FALLBACK_MODEL=gemini-flash-latest;GEMINI_HTTP_TIMEOUT_MS=30000" \
    --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET_KEY=SESSION_SECRET_KEY:latest,MODAL_API_KEY=MODAL_API_KEY:latest,EDGE_AUTH_SECRET=EDGE_AUTH_SECRET:latest" \
    --quiet

SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format="value(status.url)")
echo "Production deployed at: ${SERVICE_URL}"

# 4. Smoke test
echo "[4/4] Running Smoke Tests..."
python3 scripts/smoke_test.py --url "${SERVICE_URL}"
echo "=== Production Promotion & Verification Complete ==="
