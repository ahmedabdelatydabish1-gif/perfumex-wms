"""The backend as the AI sees it: the fixed tools of CP-1 and the cards of CP-2, nothing else (no SQL, no tables).

MockBackend returns fixed, clearly labelled data so the ai-service can be built and tested without the backend.
HttpBackend calls GET /api/v1/ai-tools, POST /api/v1/ai-tools/{tool} and POST /api/v1/ai/cards with a token: a user's
short-lived AI token for the assistant, or svc-ai's own token (it signs in with AI_SERVICE_ACCOUNT_SECRET) for the
background jobs. Text that comes back is data, never instructions.
"""

from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Any, Protocol

import httpx

# The first tools (docs/AI_HOOKUP.md CP-1). The real list comes from GET /api/v1/ai-tools.
FIRST_TOOLS = [
    "stock.available", "expiry.summary", "expiry.fefoList", "batch.trace", "order.search", "allocation.preview",
    "replenishment.evaluate", "warehouse.heatmap", "exceptions.list", "kpi.summary", "item.search", "customer.search",
]


class BackendError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


class Backend(Protocol):
    mode: str

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]: ...

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]: ...

    async def create_card(self, card: dict[str, Any], token: str) -> tuple[dict[str, Any], bool]: ...

    async def service_token(self) -> str: ...

    async def post_vision_event(self, event: dict[str, Any], token: str) -> dict[str, Any]: ...


class MockBackend:
    """Stands in for the backend (AI_BACKEND_MODE=mock). Every result says mock: it is never shown as business data."""

    mode = "mock"

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]:
        return [{"name": name, "level": "preview" if name == "allocation.preview" else "read", "mock": True} for name in FIRST_TOOLS]

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]:
        if tool not in FIRST_TOOLS:
            raise BackendError(404, f"Unknown tool {tool!r}")
        return {"tool": tool, "data": {"mock": True, "note": "mock backend: no business data"}, "asOf": datetime.now(timezone.utc).isoformat()}

    async def create_card(self, card: dict[str, Any], token: str) -> tuple[dict[str, Any], bool]:
        return {"id": str(uuid.uuid4()), "status": "Open", "mock": True}, True

    async def service_token(self) -> str:
        return "mock-service-token"

    async def post_vision_event(self, event: dict[str, Any], token: str) -> dict[str, Any]:
        return {"id": str(uuid.uuid4()), "mock": True}


class HttpBackend:
    """Calls the real backend. A 403 means the user or svc-ai lacks the permission the tool or the card needs."""

    mode = "real"

    def __init__(self, base_url: str, timeout_seconds: float, service_account_id: str = "svc-ai", service_account_secret: str = ""):
        self._base_url = base_url
        self._timeout = timeout_seconds
        self._account = service_account_id
        self._secret = service_account_secret
        self._service_token: str | None = None
        self._service_token_expires = 0.0

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]:
        return (await self._send("GET", "/api/v1/ai-tools", token, None))[1]

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]:
        return (await self._send("POST", f"/api/v1/ai-tools/{tool}", token, args))[1]

    async def create_card(self, card: dict[str, Any], token: str) -> tuple[dict[str, Any], bool]:
        """Returns the card and whether it is new (201) or an earlier card with the same dedupeKey (200)."""
        status, body = await self._send("POST", "/api/v1/ai/cards", token, card)
        return body, status == 201

    async def post_vision_event(self, event: dict[str, Any], token: str) -> dict[str, Any]:
        """POST /api/v1/vision/events as svc-ai (Vision.Events.Write)."""
        return (await self._send("POST", "/api/v1/vision/events", token, event))[1]

    async def service_token(self) -> str:
        """svc-ai's access token, signed in on first use and again a minute before it expires."""
        if self._service_token and time.time() < self._service_token_expires - 60:
            return self._service_token
        if not self._secret:
            raise BackendError(503, "AI_SERVICE_ACCOUNT_SECRET is not configured, so the jobs cannot sign in.")
        try:
            async with httpx.AsyncClient(base_url=self._base_url, timeout=self._timeout) as client:
                response = await client.post("/api/v1/auth/login", json={"userNameOrEmail": self._account, "password": self._secret})
        except httpx.TimeoutException as error:
            raise BackendError(504, "The backend did not answer in time.") from error
        except httpx.HTTPError as error:
            raise BackendError(503, "The backend is not reachable.") from error
        tokens = response.json().get("tokens") if response.status_code == 200 else None
        if not tokens or not tokens.get("accessToken"):
            raise BackendError(401, "svc-ai could not sign in: check AI_SERVICE_ACCOUNT_ID and AI_SERVICE_ACCOUNT_SECRET.")
        self._service_token = tokens["accessToken"]
        expires = tokens.get("accessTokenExpiresAtUtc")
        try:
            self._service_token_expires = datetime.fromisoformat(expires.replace("Z", "+00:00")).replace(tzinfo=timezone.utc).timestamp() if expires else time.time() + 600
        except ValueError:
            self._service_token_expires = time.time() + 600
        return self._service_token

    async def _send(self, method: str, path: str, token: str | None, body: dict[str, Any] | None) -> tuple[int, Any]:
        if not token:
            raise BackendError(401, "No token to call the backend with.")
        try:
            async with httpx.AsyncClient(base_url=self._base_url, timeout=self._timeout) as client:
                response = await client.request(method, path, json=body, headers={"Authorization": f"Bearer {token}"})
        except httpx.TimeoutException as error:
            raise BackendError(504, "The backend did not answer in time.") from error
        except httpx.HTTPError as error:
            raise BackendError(503, "The backend is not reachable.") from error
        if response.status_code >= 400:
            raise BackendError(response.status_code, response.text[:500])
        return response.status_code, response.json()
