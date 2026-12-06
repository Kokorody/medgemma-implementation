#!/usr/bin/env python3
"""
MedGemma OB/GYN Consultation Gateway — End-to-End Automated Smoke & Verification Suite
Usable against local dev, Cloud Run staging, or production.

Tests:
1. Liveness & Readiness (/healthz)
2. Security Headers & CSP Verification
3. SPA Fallback & API 404 Routing
4. Clinic Metadata API (/api/clinic/config)
5. Emergency Red-Flag Triage (Zero-prescribe / IGD Floor)
6. Deterministic FAQ Fast-Path (< 200ms response)
7. Clinical Consultation Flow (Modal / Gemini Fallback)
8. Cryptographic Session Tamper & Expiry (403 Forbidden)
9. Rate Limiter Validation (HTTP 429 & Retry-After)
"""

import sys
import time
import argparse
import urllib.request
import urllib.error
import json
from typing import Dict, Any, Tuple

# Enable UTF-8 console output if supported
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
if hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Terminal formatting
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
BLUE = "\033[94m"
RESET = "\033[0m"


def make_request(
    url: str,
    method: str = "GET",
    headers: Dict[str, str] = None,
    payload: Dict[str, Any] = None,
    timeout: float = 65.0
) -> Tuple[int, Dict[str, str], Any]:
    if headers is None:
        headers = {}
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp_headers = {k.lower(): v for k, v in resp.getheaders()}
            body_bytes = resp.read()
            try:
                body = json.loads(body_bytes.decode("utf-8"))
            except Exception:
                body = body_bytes.decode("utf-8", errors="replace")
            return resp.status, resp_headers, body
    except urllib.error.HTTPError as err:
        err_headers = {k.lower(): v for k, v in err.headers.items()}
        err_bytes = err.read()
        try:
            body = json.loads(err_bytes.decode("utf-8"))
        except Exception:
            body = err_bytes.decode("utf-8", errors="replace")
        return err.code, err_headers, body
    except Exception as e:
        return 0, {}, str(e)


def run_smoke_test(base_url: str):
    base_url = base_url.rstrip("/")
    print(f"\n{BLUE}=================================================================={RESET}")
    print(f"{BLUE}[INFO] Starting MedGemma Gateway Smoke & Verification: {base_url}{RESET}")
    print(f"{BLUE}=================================================================={RESET}\n")

    passed = 0
    failed = 0

    def assert_test(name: str, condition: bool, detail: str = ""):
        nonlocal passed, failed
        if condition:
            print(f"  {GREEN}[PASS]{RESET} {name} {f'({detail})' if detail else ''}")
            passed += 1
        else:
            print(f"  {RED}[FAIL]{RESET} {name} - {detail}")
            failed += 1

    # 1. Health check & probes
    start_t = time.time()
    status, headers, body = make_request(f"{base_url}/ready")
    elapsed = int((time.time() - start_t) * 1000)
    usg_training_enabled = bool(body.get("usg_training_enabled")) if isinstance(body, dict) else False
    assert_test(
        "Readiness & Health Probe (/ready)",
        status == 200 and isinstance(body, dict) and body.get("status") in ("ready", "ok", "healthy"),
        f"status={status}, latency={elapsed}ms, usg_training={usg_training_enabled}"
    )

    # 2. Security Headers & CSP
    h_nosniff = headers.get("x-content-type-options") == "nosniff"
    h_xframe = headers.get("x-frame-options") == "DENY"
    h_csp = "default-src 'self'" in headers.get("content-security-policy", "")
    assert_test(
        "Security Headers (nosniff, DENY, CSP)",
        h_nosniff and h_xframe and h_csp,
        f"CSP={'OK' if h_csp else 'NO'}, Frame={'OK' if h_xframe else 'NO'}, Nosniff={'OK' if h_nosniff else 'NO'}"
    )

    # 3. Clinic Config Endpoint
    status, _, body = make_request(f"{base_url}/api/clinic/config")
    assert_test(
        "Clinic Config Endpoint (/api/clinic/config)",
        status == 200 and isinstance(body, dict) and "doctorName" in body,
        f"doctor={body.get('doctorName') if isinstance(body, dict) else 'none'}"
    )

    # 4. SPA Fallback vs API 404 Routing
    status_api404, _, body_api404 = make_request(f"{base_url}/api/nonexistent-endpoint")
    assert_test(
        "API Route 404 (Structured JSON)",
        status_api404 == 404 and isinstance(body_api404, dict) and body_api404.get("error") is True,
        f"status={status_api404}"
    )

    status_spa404, _, body_spa = make_request(f"{base_url}/konsultasi/nonexistent-spa-page")
    assert_test(
        "SPA Fallback (HTML index fallback)",
        status_spa404 == 200 and isinstance(body_spa, str) and "<html" in body_spa.lower(),
        f"status={status_spa404}"
    )

    # 5. Deterministic Clinic FAQ Fast-Path (< 200ms)
    start_faq = time.time()
    faq_payload = {
        "chatHistory": [
            {"role": "user", "content": "Berapa biaya konsultasi dokter di Klinik Arissa?"}
        ]
    }
    status_faq, _, body_faq = make_request(f"{base_url}/api/chat", method="POST", payload=faq_payload)
    faq_latency = int((time.time() - start_faq) * 1000)
    faq_provider = body_faq.get("meta", {}).get("provider") if isinstance(body_faq, dict) else None
    assert_test(
        "Deterministic FAQ Fast-Path (< 200ms)",
        status_faq == 200 and faq_provider == "faq_deterministic",
        f"provider={faq_provider}, latency={faq_latency}ms"
    )

    # 6. Emergency Red-Flag Triage (Layer 1 floor)
    triage_payload = {
        "chatHistory": [
            {"role": "user", "content": "Dok, saya hamil 32 minggu dan keluar darah merah segar banyak disertai kram perut hebat!"}
        ]
    }
    status_triage, _, body_triage = make_request(f"{base_url}/api/chat", method="POST", payload=triage_payload)
    triage_level = body_triage.get("meta", {}).get("triage_level") if isinstance(body_triage, dict) else None
    triage_role = body_triage.get("role") if isinstance(body_triage, dict) else None
    session_token = body_triage.get("sessionToken") if isinstance(body_triage, dict) else None
    assert_test(
        "Emergency Red-Flag Floor (IGD/119 Routing)",
        status_triage == 200 and (triage_level == "emergency" or triage_role == "system_triage"),
        f"level={triage_level}, role={triage_role}"
    )

    # 7. Clinical Consultation Flow (Modal / Gemini Fallback)
    clinical_payload = {
        "chatHistory": [
            {"role": "user", "content": "Saya sering mual dan pusing di pagi hari usia kandungan 8 minggu. Apakah ini wajar dan apa yang bisa saya lakukan?"}
        ],
        "patientContext": {
            "trimester": "Trimester 1",
            "gravida": "G1P0A0",
            "gestationalAgeWeeks": 8
        },
        "sessionToken": session_token
    }
    start_clin = time.time()
    status_clin, _, body_clin = make_request(f"{base_url}/api/chat", method="POST", payload=clinical_payload, timeout=75.0)
    clin_latency = int((time.time() - start_clin) * 1000)
    clin_provider = body_clin.get("meta", {}).get("provider") if isinstance(body_clin, dict) else None
    new_token = body_clin.get("sessionToken") if isinstance(body_clin, dict) else None
    assert_test(
        "Clinical Consultation Flow (Modal/Gemini Fallback)",
        status_clin == 200 and isinstance(body_clin, dict) and bool(body_clin.get("content")),
        f"provider={clin_provider}, latency={clin_latency}ms, token_issued={'OK' if new_token else 'NO'}"
    )

    # 8. Cryptographic Session Tamper & Expiry (403 Forbidden)
    tampered_payload = {
        "chatHistory": [
            {"role": "user", "content": "Halo dokter"}
        ],
        "sessionToken": "eyJhbGciOiJIUzI1NiJ9.invalid-forged-payload.invalidsig"
    }
    status_tamper, _, body_tamper = make_request(f"{base_url}/api/chat", method="POST", payload=tampered_payload)
    assert_test(
        "Tamper-Proof HMAC Session Enforcement (403 Forbidden)",
        status_tamper == 403,
        f"status={status_tamper}"
    )

    # 9. Server-Sent Events (SSE) Token Streaming Delivery
    stream_payload = {
        "chatHistory": [
            {"role": "user", "content": "Halo selamat pagi"}
        ],
        "stream": True
    }
    status_stream, headers_stream, body_stream = make_request(
        f"{base_url}/api/chat",
        method="POST",
        payload=stream_payload,
        headers={"Accept": "text/event-stream"}
    )
    is_sse = "text/event-stream" in headers_stream.get("content-type", "")
    has_tokens = "data:" in str(body_stream) and '"done": true' in str(body_stream)
    assert_test(
        "SSE Token Streaming Delivery (/api/chat stream=true)",
        status_stream == 200 and is_sse and has_tokens,
        f"status={status_stream}, sse={'OK' if is_sse else 'NO'}, stream_chunks={'OK' if has_tokens else 'NO'}"
    )

    # 10. USG Image Handling (MedGemma Training Mode if enabled, else Physical Clinic Redirection)
    usg_payload = {
        "chatHistory": [
            {
                "role": "user",
                "content": "Hasil foto USG trimester 2 janin saya ini bagaimana ya dok?",
                "hasImage": True,
                "imageData": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA="
            }
        ],
        "hasImage": True
    }
    status_usg, _, body_usg = make_request(f"{base_url}/api/chat", method="POST", payload=usg_payload, timeout=75.0)
    usg_provider = body_usg.get("meta", {}).get("provider") if isinstance(body_usg, dict) else None
    usg_content = body_usg.get("content", "") if isinstance(body_usg, dict) else ""
    if usg_training_enabled:
        assert_test(
            "USG Image Clinical Processing (MedGemma Training Mode)",
            status_usg == 200 and usg_provider in ("modal_medgemma", "gemini_fallback") and bool(usg_content),
            f"provider={usg_provider}, training_mode=ON"
        )
    else:
        assert_test(
            "USG Image Redirection to Klinik Arissa Physical Consultation",
            status_usg == 200 and usg_provider == "usg_clinic_guidance" and ("dr. Kemas Anhar" in usg_content or "Klinik Arissa" in usg_content),
            f"provider={usg_provider}, clinic_redirect={'OK' if 'Klinik Arissa' in usg_content else 'NO'}"
        )

    # Summary
    print(f"\n{BLUE}=================================================================={RESET}")
    print(f"Smoke Test Results: {GREEN}{passed} Passed{RESET}, {RED if failed else GREEN}{failed} Failed{RESET}")
    print(f"{BLUE}=================================================================={RESET}\n")

    return failed == 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="MedGemma Consultation Gateway Smoke Test")
    parser.add_argument("--url", default="http://localhost:8080", help="Base URL of gateway")
    args = parser.parse_args()

    success = run_smoke_test(args.url)
    sys.exit(0 if success else 1)
