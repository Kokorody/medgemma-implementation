<#
.SYNOPSIS
    Automated Deployment Script for MedGemma Gateway to Google Cloud Run (Staging)
.DESCRIPTION
    Builds the slim CPU container, configures Secret Manager, pushes to Artifact Registry,
    deploys to Cloud Run in asia-southeast2 (Jakarta), and runs end-to-end smoke tests.
#>

param(
    [string]$ProjectId = "arissa-care",
    [string]$Region = "asia-southeast2",
    [string]$ServiceName = "medgemma-staging",
    [string]$RepoName = "medgemma-repo",
    [string]$ModalUrl = "https://kmsmuhammadrafi-staging--medgemma-inference-serve.modal.run/v1/chat/completions"
)

$ErrorActionPreference = "Continue"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " MedGemma Gateway - Cloud Run Staging Deployment" -ForegroundColor Cyan
Write-Host " Target Project: $ProjectId | Region: $Region" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Verify Tools
Write-Host "`n[1/7] Verifying dependencies (gcloud, docker, python)..." -ForegroundColor Yellow
Get-Command gcloud -ErrorAction Stop | Out-Null
Get-Command docker -ErrorAction Stop | Out-Null
Get-Command python -ErrorAction Stop | Out-Null
Write-Host "All CLI dependencies verified." -ForegroundColor Green

# 2. Set Project
Write-Host "`n[2/7] Setting active GCP project to $ProjectId..." -ForegroundColor Yellow
gcloud config set project $ProjectId --quiet

# 3. Enable Required Google Cloud Services
Write-Host "`n[3/7] Enabling Cloud Run, Artifact Registry, and Secret Manager APIs..." -ForegroundColor Yellow
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --quiet

# 4. Create Artifact Registry Repository if needed
Write-Host "`n[4/7] Ensuring Artifact Registry repository exists..." -ForegroundColor Yellow
$repoCheck = gcloud artifacts repositories list --location=$Region --format="value(name)" 2>$null
if ($repoCheck -notmatch $RepoName) {
    Write-Host "Creating Artifact Registry repository '$RepoName' in $Region..." -ForegroundColor Cyan
    gcloud artifacts repositories create $RepoName `
        --repository-format=docker `
        --location=$Region `
        --description="Docker repository for MedGemma Gateway" `
        --quiet
} else {
    Write-Host "Repository '$RepoName' already exists." -ForegroundColor Green
}

# 5. Configure Docker Auth & Build Image
Write-Host "`n[5/7] Building and pushing slim container image..." -ForegroundColor Yellow
$imageTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/gateway:staging"

# Check if Docker daemon is running; otherwise fallback to Google Cloud Build
$dockerRunning = $false
try {
    $null = docker info 2>$null
    if ($LASTEXITCODE -eq 0) { $dockerRunning = $true }
} catch {
    $dockerRunning = $false
}

if ($dockerRunning) {
    Write-Host "Building locally with Docker daemon..." -ForegroundColor Cyan
    gcloud auth configure-docker "$Region-docker.pkg.dev" --quiet
    docker build -f Dockerfile.cloudrun -t $imageTag .
    if ($LASTEXITCODE -ne 0) { throw "Docker build failed" }
    docker push $imageTag
    if ($LASTEXITCODE -ne 0) { throw "Docker push failed" }
} else {
    Write-Host "Docker daemon not running locally. Submitting build to Google Cloud Build..." -ForegroundColor Cyan
    gcloud builds submit --config=cloudbuild.staging.yaml .
    if ($LASTEXITCODE -ne 0) { throw "Cloud Build failed" }
}

# 6. Deploy to Cloud Run
Write-Host "`n[6/7] Deploying service '$ServiceName' to Cloud Run ($Region)..." -ForegroundColor Yellow
$secretBindings = "GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET_KEY=SESSION_SECRET_KEY:latest,MODAL_API_KEY=MODAL_API_KEY:latest"
$null = & gcloud.cmd secrets describe EDGE_AUTH_SECRET --project=$ProjectId 2>$null
if ($LASTEXITCODE -eq 0) {
    $secretBindings = "$secretBindings,EDGE_AUTH_SECRET=EDGE_AUTH_SECRET:latest"
    Write-Host "Mounting EDGE_AUTH_SECRET from Secret Manager." -ForegroundColor Cyan
} else {
    Write-Host "Note: EDGE_AUTH_SECRET not in Secret Manager yet; direct GFE IP fallback remains active." -ForegroundColor Yellow
}

gcloud run deploy $ServiceName `
    --image $imageTag `
    --platform managed `
    --region $Region `
    --allow-unauthenticated `
    --min-instances 0 `
    --max-instances 2 `
    --concurrency 80 `
    --timeout 120s `
    --memory 512Mi `
    --cpu 1 `
    --set-env-vars "^;^ENVIRONMENT=staging;ENABLE_MEDGEMMA_USG_PROCESSING=true;MODAL_LLM_URL=$ModalUrl;ALLOWED_ORIGINS=*;MODAL_TIMEOUT_SEC=50.0;INFERENCE_MAX_TOKENS=800;GATEKEEPER_MODEL=gemini-3.5-flash-lite;REFINER_MODEL=gemini-3.5-flash-lite;GEMINI_MODEL=gemini-3.8-flash;GEMINI_FALLBACK_MODEL=gemini-flash-latest;GEMINI_HTTP_TIMEOUT_MS=15000" `
    --set-secrets $secretBindings `
    --quiet
if ($LASTEXITCODE -ne 0) { throw "Cloud Run deployment failed" }

$serviceUrl = gcloud run services describe $ServiceName --region $Region --format="value(status.url)"
Write-Host "`nCloud Run Staging Service deployed at: $serviceUrl" -ForegroundColor Green

# 7. Run Automated Smoke Tests
Write-Host "`n[7/7] Running E2E Automated Smoke Tests against $serviceUrl..." -ForegroundColor Yellow
python scripts/smoke_test.py --url $serviceUrl

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " STAGING DEPLOYMENT & VERIFICATION COMPLETE!" -ForegroundColor Green
Write-Host " Live URL: $serviceUrl" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
