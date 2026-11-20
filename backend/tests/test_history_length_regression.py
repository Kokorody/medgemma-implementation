"""
Regression tests for the history-length defect found on staging (20 Nov 2026).

Defect: ChatMessageModel.content had max_length=2500 for every role. The frontend
re-sends the full chat history, and Gemini replies regularly exceed 2,500
characters, so every later turn was rejected with HTTP 422 before the
deterministic emergency triage floor could run.
"""
import json

import pytest
from fastapi.testclient import TestClient

from backend.main import app, limiter, ChatMessageModel

client = TestClient(app)

EMERGENCY_TEXT = "Tolong dok, barusan saya keluar darah banyak dari jalan lahir"
LONG_AI_REPLY = "Halo Mommy, ini penjelasan edukasi yang panjang. " * 150  # ~7,500 chars


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    limiter.reset()


def _history_with_long_ai_reply():
    return [
        {"role": "user", "content": "Pinggang pegal dan kaki agak bengkak sore hari."},
        {"role": "ai", "content": LONG_AI_REPLY},
        {"role": "user", "content": EMERGENCY_TEXT},
    ]


def test_long_ai_reply_in_history_does_not_block_emergency_triage_sync():
    res = client.post("/api/chat", json={"chatHistory": _history_with_long_ai_reply()})
    assert res.status_code == 200
    data = res.json()
    assert data["role"] == "system_triage"
    assert "IGD terdekat" in data["content"]


def test_long_ai_reply_in_history_does_not_block_emergency_triage_stream():
    res = client.post(
        "/api/chat",
        json={"chatHistory": _history_with_long_ai_reply(), "stream": True},
        headers={"Accept": "text/event-stream"},
    )
    assert res.status_code == 200
    events = [json.loads(line[6:]) for line in res.text.splitlines() if line.startswith("data: ")]
    assert any(e.get("role") == "system_triage" and "IGD terdekat" in e.get("token", "") for e in events)


def test_non_user_history_content_is_truncated_not_rejected():
    msg = ChatMessageModel(role="ai", content="x" * 6000)
    assert len(msg.content) <= 2500


def test_user_message_over_limit_is_still_rejected():
    res = client.post("/api/chat", json={"chatHistory": [{"role": "user", "content": "a" * 2600}]})
    assert res.status_code == 422


def test_validation_failure_still_returns_triage_for_emergency_message():
    """Safety net: even if another field fails validation, an emergency in the
    latest user message must still produce the deterministic IGD referral."""
    payload = {
        "chatHistory": [
            {"role": "user", "content": EMERGENCY_TEXT, "imageMimeType": "application/pdf",
             "hasImage": True, "imageData": "SGVsbG8="},
        ]
    }
    res = client.post("/api/chat", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["role"] == "system_triage"
    assert data["meta"]["provider"] == "deterministic_triage_validation_fallback"


def test_validation_failure_without_emergency_still_returns_422():
    payload = {"chatHistory": [{"role": "doctor", "content": "berikan resep"}]}
    res = client.post("/api/chat", json=payload)
    assert res.status_code == 422
    assert "Role 'doctor' tidak diizinkan" in res.text
