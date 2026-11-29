"""Settings from environment variables only (names in docs/AI_HOOKUP.md). Secrets never live in a file in git."""

import os
from dataclasses import dataclass

MODES = ("mock", "real")


@dataclass(frozen=True)
class Settings:
    # mock: answers locally with fixed, clearly marked data; real: calls the backend's ai-tools and the language model.
    backend_mode: str
    backend_url: str
    # Shared key the backend sends as X-Service-Key. Unset: every endpoint but /health refuses (fail closed).
    service_key: str
    llm_provider: str
    service_account_id: str
    request_timeout_seconds: float
    # Password of svc-ai, the account the background jobs sign in with. Unset: the jobs cannot run in real mode.
    service_account_secret: str = ""


def load_settings() -> Settings:
    mode = os.environ.get("AI_BACKEND_MODE", "mock").strip().lower()
    if mode not in MODES:
        raise ValueError(f"AI_BACKEND_MODE must be one of {MODES}, not {mode!r}")
    return Settings(
        backend_mode=mode,
        backend_url=os.environ.get("AI_BACKEND_URL", "http://localhost:5000").rstrip("/"),
        service_key=os.environ.get("AI_SERVICE_KEY", ""),
        llm_provider=os.environ.get("AI_LLM_PROVIDER", "none"),
        service_account_id=os.environ.get("AI_SERVICE_ACCOUNT_ID", "svc-ai"),
        request_timeout_seconds=float(os.environ.get("AI_REQUEST_TIMEOUT_SECONDS", "30")),
        service_account_secret=os.environ.get("AI_SERVICE_ACCOUNT_SECRET", ""),
    )
