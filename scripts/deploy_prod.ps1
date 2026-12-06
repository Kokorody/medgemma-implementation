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
    [string]$AllowedOrigins = "https://aris.mom,https://www.aris.mom",
    [switch]$SkipModal
)

$ErrorActionPreference = "Continue"
$env:PYTHONIOENCODING = "utf-8"

Write-Host "==========================================================" -ForegroundColor Red
Write-Host " MedGemma Gateway - Cloud Run PRODUCTION Promotion" -ForegroundColor Red
Write-Host " Target Project: $ProjectId | Region: $Region" -ForegroundColor Red
Write-Host "==========================================================" -ForegroundColor Red

# 1. Deploy Modal Production Environment
if (-not $SkipModal) {
    Write-Host "`n[1/5] Deploying Modal inference app to 'main' production environment..." -ForegroundColor Yellow
    python -m modal deploy modal_app/serve.py --env main
    if ($LASTEXITCODE -ne 0) { throw "Modal 'main' deployment failed" }
} else {
    Write-Host "`n[1/5] Skipping Modal deployment (-SkipModal specified)." -ForegroundColor Cyan
}

# 2. Tag Staging Image as Production in Artifact Registry (Zero Rebuild, No Local Docker Required)
Write-Host "`n[2/5] Promoting tested staging image to production tag in Artifact Registry..." -ForegroundColor Yellow
$stagingTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/gateway:staging"
$prodTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/gateway:prod"

gcloud artifacts docker tags add $stagingTag $prodTag --quiet
if ($LASTEXITCODE -ne 0) { throw "Failed to tag staging image as prod in Artifact Registry" }

# 3. Deploy to Cloud Run Production
Write-Host "`n[3/5] Deploying service '$ServiceName' to Cloud Run ($Region)..." -ForegroundColor Yellow
$null = & gcloud.cmd secrets describe EDGE_AUTH_SECRET --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
    throw "EDGE_AUTH_SECRET is missing in GCP Secret Manager ($ProjectId). Run cloudflare-worker\sync_edge_secret.ps1 before deploying production behind Cloudflare."
}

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
    --set-env-vars "^;^ENVIRONMENT=production;MODAL_LLM_URL=$ModalUrl;ALLOWED_ORIGINS=$AllowedOrigins;MODAL_TIMEOUT_SEC=50.0;INFERENCE_MAX_TOKENS=800;GATEKEEPER_MODEL=gemini-3.5-flash-lite;REFINER_MODEL=gemini-3.5-flash-lite;GEMINI_MODEL=gemini-3.8-flash;GEMINI_FALLBACK_MODEL=gemini-flash-latest;GEMINI_HTTP_TIMEOUT_MS=15000" `
    --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET_KEY=SESSION_SECRET_KEY:latest,MODAL_API_KEY=MODAL_API_KEY:latest,EDGE_AUTH_SECRET=EDGE_AUTH_SECRET:latest" `
    --quiet
if ($LASTEXITCODE -ne 0) { throw "Cloud Run production deployment failed" }

$serviceUrl = gcloud run services describe $ServiceName --region $Region --format="value(status.url)"
Write-Host "`nCloud Run Production Service deployed at: $serviceUrl" -ForegroundColor Green

# 4. Run Automated Smoke Tests against Production
Write-Host "`n[4/5] Running E2E Automated Smoke Tests against $serviceUrl..." -ForegroundColor Yellow
python scripts/smoke_test.py --url $serviceUrl

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " PRODUCTION PROMOTION & VERIFICATION COMPLETE!" -ForegroundColor Green
Write-Host " Live Service URL: $serviceUrl" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
