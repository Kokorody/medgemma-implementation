<#
.SYNOPSIS
    Generates a cryptographic EDGE_AUTH_SECRET in memory and synchronizes it to
    both GCP Secret Manager (arissa-care) and Cloudflare Worker secrets without printing it.
.EXAMPLE
    .\sync_edge_secret.ps1 -IncludeStaging
#>

param(
    [string]$ProjectId = "arissa-care",
    [string]$CloudRunServiceAccount = "832731046843-compute@developer.gserviceaccount.com",
    [switch]$IncludeStaging
)

# Use Continue so native stderr on Windows PowerShell 5.1 never aborts before $LASTEXITCODE checks
$ErrorActionPreference = "Continue"

# 1. Generate 32-byte (256-bit) random secret in memory; never echo to console
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$edgeSecret = -join ($bytes | ForEach-Object { $_.ToString("x2") })

try {
    Write-Host "[1/4] Ensuring EDGE_AUTH_SECRET exists in GCP Secret Manager ($ProjectId)..." -ForegroundColor Cyan
    $null = & gcloud.cmd secrets describe EDGE_AUTH_SECRET --project=$ProjectId 2>$null
    if ($LASTEXITCODE -ne 0) {
        & gcloud.cmd secrets create EDGE_AUTH_SECRET --replication-policy="automatic" --project=$ProjectId --quiet
        if ($LASTEXITCODE -ne 0) { throw "Failed to create GCP secret EDGE_AUTH_SECRET" }
        Write-Host "Created EDGE_AUTH_SECRET in GCP Secret Manager." -ForegroundColor Green
    }

    Write-Host "[2/4] Adding new secret version to GCP Secret Manager..." -ForegroundColor Cyan
    $edgeSecret | & gcloud.cmd secrets versions add EDGE_AUTH_SECRET --data-file=- --project=$ProjectId --quiet
    if ($LASTEXITCODE -ne 0) { throw "Failed to upload secret version to GCP Secret Manager" }

    Write-Host "[3/4] Granting Secret Accessor role to Cloud Run runtime SA ($CloudRunServiceAccount)..." -ForegroundColor Cyan
    $null = & gcloud.cmd secrets add-iam-policy-binding EDGE_AUTH_SECRET `
        --member="serviceAccount:$CloudRunServiceAccount" `
        --role="roles/secretmanager.secretAccessor" `
        --project=$ProjectId `
        --quiet

    Write-Host "[4/4] Uploading EDGE_AUTH_SECRET to Cloudflare Worker (production)..." -ForegroundColor Cyan
    Push-Location $PSScriptRoot
    try {
        $edgeSecret | & npx.cmd wrangler secret put EDGE_AUTH_SECRET --env=""
        if ($LASTEXITCODE -ne 0) { throw "Failed to set Cloudflare production Worker secret" }

        if ($IncludeStaging) {
            Write-Host "Uploading EDGE_AUTH_SECRET to Cloudflare Worker (staging)..." -ForegroundColor Cyan
            $edgeSecret | & npx.cmd wrangler secret put EDGE_AUTH_SECRET --env staging
            if ($LASTEXITCODE -ne 0) { throw "Failed to set Cloudflare staging Worker secret" }
        }
    } finally {
        Pop-Location
    }

    Write-Host "`nEDGE_AUTH_SECRET synchronized across GCP Secret Manager and Cloudflare Worker!" -ForegroundColor Green
} finally {
    $edgeSecret = $null
    [Array]::Clear($bytes, 0, $bytes.Length)
}
