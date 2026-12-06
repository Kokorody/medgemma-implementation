# ArisMom Cloudflare Edge Worker (`aris.mom` → Jakarta Cloud Run)

Routes `https://aris.mom` (and `https://staging.aris.mom`) on Cloudflare's **Free Plan ($0/month)** to Google Cloud Run in `asia-southeast2` (Jakarta) with SSE streaming and authenticated client IP forwarding (`X-Edge-Auth` + `CF-Connecting-IP`).

---

## Setup Checklist

### 1. Move `aris.mom` DNS to Cloudflare (Free Plan)
1. Add `aris.mom` as a site in your [Cloudflare Dashboard](https://dash.cloudflare.com/) (Free plan).
2. At your domain registrar (currently using `cosmos.dns-parking.com` / `nova.dns-parking.com`), replace the nameservers with the 2 Cloudflare nameservers shown during onboarding.
3. Wait until Cloudflare marks the zone **Active** (usually 5–30 minutes).
4. In Cloudflare **DNS → Records**, **delete** any auto-imported parking `A` / `CNAME` records on `@` (`aris.mom`, e.g. `2.57.91.91`) and `www` so Wrangler can attach the Worker Custom Domain records without conflict.

### 2. Authenticate Wrangler & Sync `EDGE_AUTH_SECRET`
From PowerShell:

```powershell
cd c:\Users\Kmsmr\OneDrive\Dokumen\medgemma-Obgyn-Consultation\cloudflare-worker

# Login to Cloudflare once
npx wrangler login

# Deploy Worker first (creates `aris-mom-edge` and `aris-mom-edge-staging` + Custom Domain TLS certs)
npx wrangler deploy --env staging
npx wrangler deploy

# Generate & push matching EDGE_AUTH_SECRET to GCP Secret Manager + Cloudflare Workers (never printed)
.\sync_edge_secret.ps1 -IncludeStaging
```

### 3. Deploy Cloud Run Staging & Production
From the repo root (`c:\Users\Kmsmr\OneDrive\Dokumen\medgemma-Obgyn-Consultation`):

```powershell
# 1) Deploy staging (mounts EDGE_AUTH_SECRET automatically) & test https://staging.aris.mom/ready
.\scripts\deploy_staging.ps1

# 2) Promote to production (medgemma-prod)
.\scripts\deploy_prod.ps1
```

> **Check Production Origin URL:** After the first `deploy_prod.ps1`, verify the printed Cloud Run URL matches `CLOUD_RUN_ORIGIN` in `wrangler.toml`. If Cloud Run assigns a different URL hash, update `CLOUD_RUN_ORIGIN` in `wrangler.toml` and run `npx wrangler deploy` inside `cloudflare-worker/`.

### 4. Verify End-to-End
1. In `arismom-admin` (`http://127.0.0.1:8501`), switch to **Production** and click **Run Read-Only Smoke Checks** (`https://aris.mom`).
2. Verify direct `.run.app` spoofing protection: calling the `.run.app` URL directly with a forged `CF-Connecting-IP: 1.2.3.4` header without `X-Edge-Auth` ignores `1.2.3.4` and rate-limits by Google Front End's verified caller IP.
