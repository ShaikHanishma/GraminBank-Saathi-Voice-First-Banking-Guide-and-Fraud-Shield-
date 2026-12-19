"""Cost-aware LLM router: local Ollama -> OpenRouter cloud fallback -> deterministic keyword fallback."""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import get_settings

_OLLAMA_UNAVAILABLE_UNTIL: float = 0.0


@dataclass
class LlmResult:
    text: str | None
    provider: str  # "ollama" | "openrouter" | "keyword_fallback"
    model: str | None = None


async def probe_ollama() -> tuple[bool, list[str]]:
    global _OLLAMA_UNAVAILABLE_UNTIL
    settings = get_settings()
    try:
        async with httpx.AsyncClient(timeout=0.6) as client:
            resp = await client.get(f"{settings.ollama_base_url.rstrip('/')}/api/tags")
            if resp.status_code == 200:
                _OLLAMA_UNAVAILABLE_UNTIL = 0.0
                models = [m.get("name", "") for m in resp.json().get("models", [])]
                return True, models
    except Exception:
        _OLLAMA_UNAVAILABLE_UNTIL = time.time() + 30.0
    return False, []


async def get_ai_provider_status() -> dict[str, Any]:
    settings = get_settings()
    ollama_ok, ollama_models = await probe_ollama()
    openrouter_configured = bool(settings.openrouter_api_key.strip())
    active = (
        "ollama"
        if ollama_ok
        else ("openrouter" if openrouter_configured else "keyword_fallback")
    )
    return {
        "active_provider": active,
        "ollama_available": ollama_ok,
        "ollama_models": ollama_models,
        "openrouter_configured": openrouter_configured,
        "openrouter_model": settings.openrouter_model if openrouter_configured else None,
        "keyword_fallback_ready": True,
    }


async def generate_with_cost_routing(
    system_prompt: str,
    user_prompt: str,
    allow_remote: bool = True,
) -> LlmResult:
    """Try Ollama locally first; if unreachable, try OpenRouter (when env key exists); else return keyword fallback."""
    global _OLLAMA_UNAVAILABLE_UNTIL
    settings = get_settings()

    # 1. Local Ollama (zero cloud cost, local privacy) — fast fail when Ollama daemon is down
    if time.time() >= _OLLAMA_UNAVAILABLE_UNTIL:
        try:
            timeout = httpx.Timeout(settings.ollama_timeout_seconds, connect=0.6)
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(
                    f"{settings.ollama_base_url.rstrip('/')}/api/chat",
                    json={
                        "model": settings.ollama_model,
                        "stream": False,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                if resp.status_code == 200:
                    content = (resp.json().get("message") or {}).get("content", "").strip()
                    if content:
                        return LlmResult(text=content, provider="ollama", model=settings.ollama_model)
        except Exception:
            _OLLAMA_UNAVAILABLE_UNTIL = time.time() + 30.0

    # 2. OpenRouter cloud fallback (only when env key is set and remote calls allowed)
    api_key = settings.openrouter_api_key.strip()
    if allow_remote and api_key:
        try:
            async with httpx.AsyncClient(timeout=settings.openrouter_timeout_seconds) as client:
                resp = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                        "HTTP-Referer": "https://graminbank-saathi.local",
                        "X-Title": "GraminBank Saathi",
                    },
                    json={
                        "model": settings.openrouter_model,
                        "temperature": 0.2,
                        "max_tokens": 350,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                if resp.status_code == 200:
                    choices = resp.json().get("choices") or []
                    if choices:
                        content = ((choices[0].get("message") or {}).get("content") or "").strip()
                        if content:
                            return LlmResult(text=content, provider="openrouter", model=settings.openrouter_model)
        except Exception:
            pass

    # 3. Built-in deterministic keyword/template fallback
    return LlmResult(text=None, provider="keyword_fallback", model="deterministic-local")
