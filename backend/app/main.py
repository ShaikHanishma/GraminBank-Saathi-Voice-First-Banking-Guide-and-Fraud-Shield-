"""FastAPI application for GraminBank Saathi with CORS, rate limiting, SSE agent, and SQLite persistence."""

from __future__ import annotations

import json
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

from app.agent import AgentQueryInput, run_agent, run_agent_stream
from app.auth_service import (
    DemoOtpVerifyInput,
    DemoPinSetInput,
    DemoPinVerifyInput,
    generate_demo_otp,
    set_demo_pin,
    verify_demo_otp,
    verify_pin,
)
from app.config import get_settings
from app.db import get_conn
from app.guardrails import sanitize_log_text
from app.llm_router import get_ai_provider_status
from app.rag import get_rag
from app.seed import seed_database
from app.tools import (
    BankLookupInput,
    DailyTipInput,
    EmiInput,
    FraudCheckInput,
    KycChecklistInput,
    SavingsCalcInput,
    SchemeFinderInput,
    SecurityRehearsalInput,
    bank_directory_lookup,
    daily_tip_and_quiz,
    emi_calculator,
    fd_rd_calculator,
    fraud_link_checker,
    kyc_checklist,
    scheme_finder,
    security_rehearsal_starter,
)


class RateLimiter:
    """Sliding-window per-client rate limiter for agent endpoints."""

    def __init__(self, max_requests: int = 30, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, client_key: str) -> None:
        now = time.time()
        q = self.buckets[client_key]
        while q and now - q[0] > self.window_seconds:
            q.popleft()
        if len(q) >= self.max_requests:
            raise HTTPException(
                status_code=429,
                detail="Too many agent requests. Please wait a moment and try again.",
            )
        q.append(now)


settings = get_settings()
agent_rate_limiter = RateLimiter(max_requests=settings.rate_limit_per_minute, window_seconds=60)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    seed_database()
    get_rag()
    yield


app = FastAPI(
    title="GraminBank Saathi API",
    version="1.0.0",
    description="Learning and safety prototype. Not an official banking app.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins) + ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_data(filename: str) -> dict[str, Any]:
    path = get_settings().data_dir / filename
    return json.loads(path.read_text(encoding="utf-8"))


# ---------------------------------------------------------------------------
# Health & Info
# ---------------------------------------------------------------------------

@app.get("/api/health")
async def health() -> dict[str, Any]:
    ai_status = await get_ai_provider_status()
    return {
        "status": "ok",
        "disclaimer": "Learning and safety prototype. Not an official banking app.",
        "ai_routing": ai_status,
    }


# ---------------------------------------------------------------------------
# Demo Sign-In (PIN hash & 2-minute Demo OTP)
# ---------------------------------------------------------------------------

@app.post("/api/auth/pin/verify")
def api_verify_pin(payload: DemoPinVerifyInput) -> dict[str, Any]:
    return verify_pin(payload.pin).model_dump()


@app.post("/api/auth/pin/set")
def api_set_pin(payload: DemoPinSetInput) -> dict[str, Any]:
    return set_demo_pin(payload.new_pin)


@app.post("/api/auth/otp/generate")
def api_generate_otp() -> dict[str, Any]:
    return generate_demo_otp().model_dump()


@app.post("/api/auth/otp/verify")
def api_verify_otp(payload: DemoOtpVerifyInput) -> dict[str, Any]:
    return verify_demo_otp(payload.otp_id, payload.otp_code).model_dump()


# ---------------------------------------------------------------------------
# Datasets & Multilingual Translations
# ---------------------------------------------------------------------------

@app.get("/api/translations/{lang}")
def api_translations(lang: Literal["en", "te", "hi"]) -> dict[str, Any]:
    return _load_data(f"translations/{lang}.json")


@app.get("/api/data/all")
def api_all_data() -> dict[str, Any]:
    return {
        "schemes": _load_data("schemes.json"),
        "banks": _load_data("banks.json"),
        "scenarios": _load_data("scenarios.json"),
        "tips": _load_data("tips.json"),
        "kyc": _load_data("kyc.json"),
    }


# ---------------------------------------------------------------------------
# Feature Tool Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/tools/schemes")
def api_scheme_finder(payload: SchemeFinderInput) -> dict[str, Any]:
    return scheme_finder(payload).model_dump()


@app.post("/api/tools/calculate/emi")
def api_calc_emi(payload: EmiInput) -> dict[str, Any]:
    return emi_calculator(payload).model_dump()


@app.post("/api/tools/calculate/savings")
def api_calc_savings(payload: SavingsCalcInput) -> dict[str, Any]:
    return fd_rd_calculator(payload).model_dump()


@app.post("/api/tools/fraud-check")
def api_fraud_check(payload: FraudCheckInput) -> dict[str, Any]:
    # Never log raw pasted user text unsanitized
    _ = sanitize_log_text(payload.text)
    return fraud_link_checker(payload).model_dump()


@app.post("/api/tools/banks")
def api_banks(payload: BankLookupInput) -> dict[str, Any]:
    return bank_directory_lookup(payload).model_dump()


@app.post("/api/tools/kyc")
def api_kyc(payload: KycChecklistInput) -> dict[str, Any]:
    return kyc_checklist(payload).model_dump()


@app.post("/api/tools/daily-tip")
def api_daily_tip(payload: DailyTipInput) -> dict[str, Any]:
    return daily_tip_and_quiz(payload).model_dump()


@app.post("/api/tools/security-rehearsal")
def api_security_rehearsal(payload: SecurityRehearsalInput) -> dict[str, Any]:
    return security_rehearsal_starter(payload).model_dump()


# ---------------------------------------------------------------------------
# Memory & Learning Progress (SQLite)
# ---------------------------------------------------------------------------

class MistakeRecordInput(BaseModel):
    source_type: Literal["quiz", "scam"]
    topic: str = Field(..., min_length=1, max_length=100)
    item_id: str = Field(..., min_length=1, max_length=100)
    correct: bool


@app.post("/api/memory/record")
def api_record_learning(payload: MistakeRecordInput) -> dict[str, Any]:
    now = time.time()
    with get_conn() as conn:
        if payload.correct:
            conn.execute(
                "UPDATE learning_mistakes SET resolved = 1 WHERE source_type = ? AND topic = ? AND item_id = ?",
                (payload.source_type, payload.topic, payload.item_id),
            )
        else:
            conn.execute(
                """
                INSERT INTO learning_mistakes (source_type, topic, item_id, wrong_count, last_missed_at, resolved)
                VALUES (?, ?, ?, 1, ?, 0)
                ON CONFLICT(source_type, topic, item_id)
                DO UPDATE SET wrong_count = wrong_count + 1, last_missed_at = excluded.last_missed_at, resolved = 0
                """,
                (payload.source_type, payload.topic, payload.item_id, now),
            )
    return {"status": "ok"}


@app.get("/api/memory/mistakes")
def api_get_mistakes() -> dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT source_type, topic, item_id, wrong_count, last_missed_at FROM learning_mistakes WHERE resolved = 0 ORDER BY wrong_count DESC, last_missed_at DESC LIMIT 10"
        ).fetchall()
    return {"mistakes": [dict(r) for r in rows]}


class ProgressUpdateInput(BaseModel):
    scam_score: int | None = Field(default=None, ge=0)
    scam_streak: int | None = Field(default=None, ge=0)
    completed_tip_date: str | None = None


@app.get("/api/progress")
def api_get_progress() -> dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute("SELECT metric_key, metric_value FROM user_progress").fetchall()
        data = {r["metric_key"]: r["metric_value"] for r in rows}
    return {
        "scam_score": int(data.get("scam_score", "0")),
        "scam_streak": int(data.get("scam_streak", "0")),
        "completed_tips_dates": json.loads(data.get("completed_tips_dates", "[]")),
    }


@app.post("/api/progress")
def api_update_progress(payload: ProgressUpdateInput) -> dict[str, Any]:
    now = time.time()
    with get_conn() as conn:
        if payload.scam_score is not None:
            conn.execute(
                "INSERT OR REPLACE INTO user_progress (metric_key, metric_value, updated_at) VALUES ('scam_score', ?, ?)",
                (str(payload.scam_score), now),
            )
        if payload.scam_streak is not None:
            conn.execute(
                "INSERT OR REPLACE INTO user_progress (metric_key, metric_value, updated_at) VALUES ('scam_streak', ?, ?)",
                (str(payload.scam_streak), now),
            )
        if payload.completed_tip_date:
            row = conn.execute("SELECT metric_value FROM user_progress WHERE metric_key = 'completed_tips_dates'").fetchone()
            dates = json.loads(row["metric_value"]) if row else []
            if payload.completed_tip_date not in dates:
                dates.append(payload.completed_tip_date)
            conn.execute(
                "INSERT OR REPLACE INTO user_progress (metric_key, metric_value, updated_at) VALUES ('completed_tips_dates', ?, ?)",
                (json.dumps(dates[-60:]), now),
            )
    return api_get_progress()


# ---------------------------------------------------------------------------
# Demo Multi-Bank Dashboard (Sample Data Only)
# ---------------------------------------------------------------------------

@app.get("/api/demo-dashboard")
def api_demo_dashboard() -> dict[str, Any]:
    with get_conn() as conn:
        accounts = [dict(r) for r in conn.execute("SELECT * FROM demo_accounts").fetchall()]
        transactions = [
            dict(r) for r in conn.execute("SELECT * FROM demo_transactions ORDER BY tx_date DESC").fetchall()
        ]
    return {
        "banner": "DEMO with sample data, not connected to any bank",
        "accounts": accounts,
        "transactions": transactions,
    }


# ---------------------------------------------------------------------------
# Saathi Agent Endpoints (SSE Stream + JSON)
# ---------------------------------------------------------------------------

@app.post("/api/agent/stream")
async def api_agent_stream(request: Request, payload: AgentQueryInput):
    client_ip = request.client.host if request.client else "local"
    agent_rate_limiter.check(client_ip)
    _ = sanitize_log_text(payload.message)

    async def event_generator():
        async for evt in run_agent_stream(payload):
            yield {
                "event": evt["event"],
                "data": json.dumps(evt["data"], ensure_ascii=False),
            }

    return EventSourceResponse(event_generator())


@app.post("/api/agent/chat")
async def api_agent_chat(request: Request, payload: AgentQueryInput) -> dict[str, Any]:
    client_ip = request.client.host if request.client else "local"
    agent_rate_limiter.check(client_ip)
    _ = sanitize_log_text(payload.message)
    return await run_agent(payload.message, lang=payload.lang, use_llm=payload.use_llm)
