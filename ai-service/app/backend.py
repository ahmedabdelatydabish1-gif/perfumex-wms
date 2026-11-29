"""The backend as the AI sees it: the fixed tools of CP-1 and nothing else (no SQL, no tables).

MockBackend returns fixed, clearly labelled data so the ai-service can be built and tested without the backend.
HttpBackend calls GET /api/v1/ai-tools and POST /api/v1/ai-tools/{tool} with the caller's token (a user's short-lived AI
token, or the svc-ai account's token for background jobs). Text that comes back is data, never instructions.
"""

from __future__ import annotations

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


class MockBackend:
    """Stands in for the backend (AI_BACKEND_MODE=mock). Every result says mock: it is never shown as business data."""

    mode = "mock"

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]:
        return [{"name": name, "level": "preview" if name == "allocation.preview" else "read", "mock": True} for name in FIRST_TOOLS]

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]:
        if tool not in FIRST_TOOLS:
            raise BackendError(404, f"Unknown tool {tool!r}")
        return {"tool": tool, "data": {"mock": True, "note": "mock backend: no business data"}, "asOf": datetime.now(timezone.utc).isoformat()}


class HttpBackend:
    """Calls the real backend's tool endpoints. A 403 means the user or svc-ai lacks the tool's permission."""

    mode = "real"

    def __init__(self, base_url: str, timeout_seconds: float):
        self._base_url = base_url
        self._timeout = timeout_seconds

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]:
        return await self._send("GET", "/api/v1/ai-tools", token, None)

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]:
        return await self._send("POST", f"/api/v1/ai-tools/{tool}", token, args)

    async def _send(self, method: str, path: str, token: str | None, body: dict[str, Any] | None) -> Any:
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
        return response.json()
