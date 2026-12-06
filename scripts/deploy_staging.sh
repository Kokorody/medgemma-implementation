#!/usr/bin/env bash
# ==============================================================================
# Automated Deployment Script for MedGemma Gateway to Google Cloud Run (Staging)
# ==============================================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-arissa-care}"
REGION="${REGION:-asia-southeast2}"
SERVICE_NAME="${SERVICE_NAME:-medgemma-staging}"
REPO_NAME="${REPO_NAME:-medgemma-repo}"
MODAL_URL="${MODAL_URL:-https://kmsmuhammadrafi-staging--medgemma-inference-serve.modal.run/v1/chat/completions}"
IMAGE_TAG="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/gateway:staging"

echo "=== MedGemma Gateway Staging Deploy (${REGION}) ==="

# 1. Enable services
echo "[1/5] Enabling GCP APIs..."
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --project="${PROJECT_ID}" --quiet

# 2. Ensure repository
echo "[2/5] Checking Artifact Registry..."
if ! gcloud artifacts repositories describe "${REPO_NAME}" --location="${REGION}" --project="${PROJECT_ID}" &>/dev/null; then
    gcloud artifacts repositories create "${REPO_NAME}" \
        --repository-format=docker \
        --location="${REGION}" \
        --project="${PROJECT_ID}" \
        --description="Docker repository for MedGemma Gateway" \
        --quiet
fi

# 3. Build & push
echo "[3/5] Building & pushing container..."
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet
docker build -f Dockerfile.cloudrun -t "${IMAGE_TAG}" .
docker push "${IMAGE_TAG}"

# 4. Deploy Cloud Run
echo "[4/5] Deploying to Cloud Run..."
SECRET_BINDINGS="GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET_KEY=SESSION_SECRET_KEY:latest,MODAL_API_KEY=MODAL_API_KEY:latest"
if gcloud secrets describe EDGE_AUTH_SECRET --project="${PROJECT_ID}" &>/dev/null; then
    SECRET_BINDINGS="${SECRET_BINDINGS},EDGE_AUTH_SECRET=EDGE_AUTH_SECRET:latest"
    echo "Mounting EDGE_AUTH_SECRET from Secret Manager."
else
    echo "Note: EDGE_AUTH_SECRET not in Secret Manager yet; direct GFE IP fallback remains active."
fi

gcloud run deploy "${SERVICE_NAME}" \
    --project="${PROJECT_ID}" \
    --image="${IMAGE_TAG}" \
    --platform=managed \
    --region="${REGION}" \
    --allow-unauthenticated \
    --min-instances=0 \
    --max-instances=2 \
    --concurrency=80 \
    --timeout=120s \
    --memory=512Mi \
    --cpu=1 \
    --set-env-vars="^;^ENVIRONMENT=staging;ENABLE_MEDGEMMA_USG_PROCESSING=true;MODAL_LLM_URL=${MODAL_URL};ALLOWED_ORIGINS=*;MODAL_TIMEOUT_SEC=50.0;INFERENCE_MAX_TOKENS=800;GATEKEEPER_MODEL=gemini-3.5-flash-lite;REFINER_MODEL=gemini-3.5-flash-lite;GEMINI_MODEL=gemini-3.8-flash;GEMINI_FALLBACK_MODEL=gemini-flash-latest;GEMINI_HTTP_TIMEOUT_MS=30000" \
    --set-secrets="${SECRET_BINDINGS}" \
    --quiet

SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format="value(status.url)")
echo "Staging deployed at: ${SERVICE_URL}"

# 5. Smoke test
echo "[5/5] Running Smoke Tests..."
python3 scripts/smoke_test.py --url "${SERVICE_URL}"
echo "=== Deployment & Verification Complete ==="
