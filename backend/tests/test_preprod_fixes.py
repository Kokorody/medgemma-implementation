"""Regressions for issues found in the 2026-12-07 staging pre-production pass."""
import asyncio
import base64
import time

import pytest
from fastapi.testclient import TestClient

import backend.main as main
from backend.main import (
    ClaimSafeStreamBuffer,
    app,
    neutralize_doctor_validation_claims,
    validate_image_payload,
)

client = TestClient(app)

JPEG_STUB = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//"
PNG_RAW = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"\x00" * 16).decode()
WEBP_RAW = base64.b64encode(b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"\x00" * 8).decode()
GIF_URI = "data:image/gif;base64,R0lGODlhAQABAAAAACw="
GIF_RAW = "R0lGODlhAQABAAAAACw="


# --- Image type validation (B4) -------------------------------------------------------------

@pytest.mark.parametrize("value", [JPEG_STUB, PNG_RAW, WEBP_RAW, None, ""])
def test_image_payload_accepts_jpeg_png_webp(value):
    assert validate_image_payload(value) == value


@pytest.mark.parametrize("value", [GIF_URI, GIF_RAW, "data:image/svg+xml;base64,PHN2Zz4=", "SGVsbG8="])
def test_image_payload_rejects_other_formats(value):
    with pytest.raises(ValueError, match="tidak didukung"):
        validate_image_payload(value)


def test_gif_without_mime_field_is_rejected_with_422():
    """The bypass: no imageMimeType, GIF declared only inside the data URI."""
    res = client.post("/api/chat", json={
        "chatHistory": [{"role": "user", "content": "cek foto ini", "hasImage": True, "imageData": GIF_URI}],
        "hasImage": True,
    })
    assert res.status_code == 422
    assert "tidak didukung" in res.text


# --- No false "validated by the doctor" claims in USG training mode --------------------------

@pytest.mark.parametrize("text", [
    "Berdasarkan hasil peninjauan USG yang divalidasi bersama dr. Kemas Anhar, SpOG, MARS di Klinik Arissa, berikut hasilnya.",
    "Hasil ini telah dikonfirmasi oleh dokter spesialis kandungan.",
    "Temuan sudah diverifikasi dengan dr. Kemas.",
])
def test_doctor_validation_claims_are_neutralized(text):
    out = neutralize_doctor_validation_claims(text)
    assert "belum ditinjau dokter" in out
    for word in ("divalidasi", "dikonfirmasi oleh", "diverifikasi"):
        assert word not in out


@pytest.mark.parametrize("text", [
    "Hasil ini perlu dikonfirmasi bersama dokter saat kontrol.",
    "Silakan periksa langsung dengan dr. Kemas Anhar di Klinik Arissa.",
])
def test_advice_to_see_the_doctor_is_left_alone(text):
    assert neutralize_doctor_validation_claims(text) == text


def test_stream_buffer_catches_claim_split_across_chunks():
    buf = ClaimSafeStreamBuffer()
    chunks = ["Hasil USG yang diva", "lidasi bersama dr.", " Kemas Anhar, SpOG menunjukkan GS. ", "Kontrol ya."]
    out = "".join(buf.feed(c) for c in chunks) + buf.flush()
    assert "divalidasi" not in out
    assert "belum ditinjau dokter" in out
    assert out.endswith("Kontrol ya.")


# --- Gemini timeout budget (finding 3) ------------------------------------------------------

@pytest.fixture
def fake_gemini(monkeypatch):
    calls = []
    behaviour = {}

    def fake_exec(model_name, contents, system_prompt, temperature, max_attempts=2, timeout_ms=None):
        calls.append((model_name, timeout_ms))
        result = behaviour.get(model_name, "ok")
        if isinstance(result, Exception):
            raise result
        return result

    monkeypatch.setattr(main, "genai_client", object())
    monkeypatch.setattr(main, "check_gemini_spend_budget", lambda: True)
    monkeypatch.setattr(main, "_execute_genai_call_with_retry", fake_exec)
    return calls, behaviour


def test_deadline_on_main_model_skips_to_fast_model(fake_gemini):
    calls, behaviour = fake_gemini
    behaviour[main.GEMINI_MODEL] = Exception("504 DEADLINE_EXCEEDED. Deadline expired before operation could complete.")
    behaviour[main.GATEKEEPER_MODEL] = "jawaban cepat"

    out = asyncio.run(main.call_gemini("sys", "q", override_model=main.GEMINI_MODEL))

    assert out == "jawaban cepat"
    assert [m for m, _ in calls] == [main.GEMINI_MODEL, main.GATEKEEPER_MODEL]
    assert calls[0][1] == main.GEMINI_HTTP_TIMEOUT_MS
    assert calls[1][1] == main.GEMINI_FAST_TIMEOUT_MS


def test_non_deadline_error_still_tries_fallback_pool(fake_gemini):
    calls, behaviour = fake_gemini
    behaviour[main.GEMINI_MODEL] = Exception("429 RESOURCE_EXHAUSTED")
    behaviour[main.GEMINI_FALLBACK_MODEL] = "dari fallback"

    out = asyncio.run(main.call_gemini("sys", "q", override_model=main.GEMINI_MODEL))

    assert out == "dari fallback"
    assert [m for m, _ in calls][:2] == [main.GEMINI_MODEL, main.GEMINI_FALLBACK_MODEL]


def test_request_deadline_caps_timeout_and_stops_when_exhausted(fake_gemini):
    calls, _ = fake_gemini
    asyncio.run(main.call_gemini("sys", "q", override_model=main.GEMINI_MODEL, deadline_at=time.time() + 10))
    assert calls[0][1] <= 9000

    calls.clear()
    with pytest.raises(TimeoutError):
        asyncio.run(main.call_gemini("sys", "q", override_model=main.GEMINI_MODEL, deadline_at=time.time() + 2))
    assert calls == []


def test_deadline_errors_are_not_retried_on_same_model():
    assert main._is_gemini_deadline_error(Exception("504 DEADLINE_EXCEEDED"))
    assert main._is_gemini_deadline_error(TimeoutError())
    assert not main._is_gemini_deadline_error(Exception("429 RESOURCE_EXHAUSTED"))
