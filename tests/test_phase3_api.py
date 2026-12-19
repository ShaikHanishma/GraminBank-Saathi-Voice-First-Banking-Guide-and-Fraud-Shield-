"""Phase 3 FastAPI endpoint, SSE streaming, memory revision, rate limit, and eval tests."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
TESTS_DIR = Path(__file__).resolve().parent
for p in (BACKEND_DIR, TESTS_DIR):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from app.main import agent_rate_limiter, app
from app.seed import seed_database
from eval_agent_routing import evaluate_routing


def test_agent_eval_25_questions():
    passed, total, _ = asyncio.run(evaluate_routing())
    assert total >= 20
    assert passed == total


def test_api_endpoints_and_sse(tmp_path: Path, monkeypatch):
    db_file = str(tmp_path / "api_test.db")
    monkeypatch.setenv("SQLITE_DB_PATH", db_file)
    seed_database(db_file)
    agent_rate_limiter.buckets.clear()

    with TestClient(app) as client:
        # Health & data
        h = client.get("/api/health")
        assert h.status_code == 200
        assert "not an official banking app" in h.json()["disclaimer"].lower()

        tr = client.get("/api/translations/te")
        assert tr.status_code == 200
        assert "app_name" in tr.json()

        dash = client.get("/api/demo-dashboard")
        assert dash.status_code == 200
        assert "DEMO with sample data" in dash.json()["banner"]
        assert len(dash.json()["accounts"]) >= 3

        # Record a mistake in SQLite and ensure agent mentions revision
        m = client.post(
            "/api/memory/record",
            json={"source_type": "quiz", "topic": "repo_rate", "item_id": "tip_01", "correct": False},
        )
        assert m.status_code == 200

        # Agent chat JSON
        chat = client.post(
            "/api/agent/chat",
            json={"message": "Calculate EMI for Rs 100000 at 10% for 12 months", "lang": "en", "use_llm": False},
        )
        assert chat.status_code == 200
        body = chat.json()
        assert "emi_calculator" in body["tools_used"]
        assert body["steps_count"] <= 5
        assert "repo rate" in body["answer"].lower()

        # Unknown out-of-domain question -> "I am not sure"
        unk = client.post(
            "/api/agent/chat",
            json={"message": "Who won the cricket world cup match yesterday on Mars?", "lang": "en", "use_llm": False},
        )
        assert unk.status_code == 200
        assert "i am not sure" in unk.json()["answer"].lower()

        # SSE stream endpoint
        with client.stream(
            "POST",
            "/api/agent/stream",
            json={"message": "Check https://bit.ly/fake-kyc", "lang": "en", "use_llm": False},
        ) as stream_resp:
            assert stream_resp.status_code == 200
            raw = "".join(stream_resp.iter_text())
            assert "event: step" in raw
            assert "event: done" in raw
            assert "fraud_link_checker" in raw


def test_agent_rate_limit(tmp_path: Path, monkeypatch):
    db_file = str(tmp_path / "rl_test.db")
    monkeypatch.setenv("SQLITE_DB_PATH", db_file)
    seed_database(db_file)

    orig_max = agent_rate_limiter.max_requests
    agent_rate_limiter.buckets.clear()
    agent_rate_limiter.max_requests = 3
    try:
        with TestClient(app) as client:
            for _ in range(3):
                r = client.post("/api/agent/chat", json={"message": "read today's tip", "lang": "en", "use_llm": False})
                assert r.status_code == 200
            r4 = client.post("/api/agent/chat", json={"message": "read today's tip", "lang": "en", "use_llm": False})
            assert r4.status_code == 429
    finally:
        agent_rate_limiter.max_requests = orig_max
        agent_rate_limiter.buckets.clear()
