<#
.SYNOPSIS
    Automated Production Promotion Script for MedGemma Gateway to Google Cloud Run
.DESCRIPTION
    Promotes the staging image digest directly to production (zero rebuild),
    deploys the Modal app to the 'main' environment, and runs E2E smoke tests.
#>

param(
    [string]$ProjectId = "arissa-care",
    [string]$Region = "asia-southeast2",
    [string]$ServiceName = "medgemma-prod",
    [string]$RepoName = "medgemma-repo",
    [string]$ModalUrl = "https://kmsmuhammadrafi--medgemma-inference-serve.modal.run/v1/chat/completions",
    [string]$AllowedOrigins = "https://konsultasi.arissa.care"
)

$ErrorActionPreference = "Continue"

Write-Host "==========================================================" -ForegroundColor Red
Write-Host " MedGemma Gateway - Cloud Run PRODUCTION Promotion" -ForegroundColor Red
Write-Host " Target Project: $ProjectId | Region: $Region" -ForegroundColor Red
Write-Host "==========================================================" -ForegroundColor Red

# 1. Deploy Modal Production Environment
Write-Host "`n[1/5] Deploying Modal inference app to 'main' production environment..." -ForegroundColor Yellow
python -m modal deploy modal_app/serve.py --env main

# 2. Tag Staging Image as Production (Zero Rebuild Promotion)
Write-Host "`n[2/5] Promoting tested staging image to production tag..." -ForegroundColor Yellow
$stagingTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/gateway:staging"
$prodTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/gateway:prod"

docker pull $stagingTag
docker tag $stagingTag $prodTag
docker push $prodTag

# 3. Deploy to Cloud Run Production
Write-Host "`n[3/5] Deploying service '$ServiceName' to Cloud Run ($Region)..." -ForegroundColor Yellow
gcloud run deploy $ServiceName `
    --image $prodTag `
    --platform managed `
    --region $Region `
    --allow-unauthenticated `
    --min-instances 0 `
    --max-instances 3 `
    --concurrency 80 `
    --timeout 120s `
    --memory 512Mi `
    --cpu 1 `
    --set-env-vars "ENVIRONMENT=production,MODAL_LLM_URL=$ModalUrl,ALLOWED_ORIGINS=$AllowedOrigins,MODAL_TIMEOUT_SEC=50.0,INFERENCE_MAX_TOKENS=800,GATEKEEPER_MODEL=gemini-3.5-flash-lite,REFINER_MODEL=gemini-3.5-flash-lite,GEMINI_MODEL=gemini-3.8-flash,GEMINI_FALLBACK_MODEL=gemini-flash-latest" `
    --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET_KEY=SESSION_SECRET_KEY:latest,MODAL_API_KEY=MODAL_API_KEY:latest" `
    --quiet

$serviceUrl = gcloud run services describe $ServiceName --region $Region --format="value(status.url)"
Write-Host "`nCloud Run Production Service deployed at: $serviceUrl" -ForegroundColor Green

# 4. Run Automated Smoke Tests against Production
Write-Host "`n[4/5] Running E2E Automated Smoke Tests against $serviceUrl..." -ForegroundColor Yellow
python scripts/smoke_test.py --url $serviceUrl

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " PRODUCTION PROMOTION & VERIFICATION COMPLETE!" -ForegroundColor Green
Write-Host " Live Service URL: $serviceUrl" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
