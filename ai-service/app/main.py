"""PerfumeX ai-service (docs/AI_HOOKUP.md): the agent, extraction, plans and vision, behind fixed endpoints.

Stateless, no database. Only the backend calls it, with the header X-Service-Key; the browser never does. The AI proposes,
a person decides, the backend validates and executes: nothing here writes business data.

With AI_BACKEND_MODE=mock every endpoint answers with fixed, clearly marked mock data. In real mode (Phase 2) the jobs
morning-brief and replenishment-scan run as svc-ai and propose cards, and /agent/ask answers from the tools with the user's
own AI token. Extraction (Phase 3) reads the text of a document or message the backend sends into fields with a
confidence for asn and sales-order (no language model, no OCR yet). Plans and vision are still mock.
"""

from __future__ import annotations

import hmac
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, Header, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import assistant, extract as extractor
from . import vision as vision_module
from . import pack_verify
from .backend import Backend, BackendError, HttpBackend, MockBackend
from .jobs import JOBS
from .config import Settings, load_settings

VERSION = "0.1.0"
EXTRACT_KINDS = ("asn", "sales-order", "label", "coa", "damage")
EXTRACT_BUILT = ("asn", "sales-order")
PLAN_KINDS = ("carton", "pallet", "load", "slotting", "transfer", "pick", "what-if")
JOB_NAMES = ("morning-brief", "expiry-scan", "replenishment-scan", "anomaly-scan")


class ProblemError(Exception):
    """An error answered as ProblemDetails (RFC 7807), with the type names of docs/AI_HOOKUP.md."""

    def __init__(self, status: int, type_: str, title: str, detail: str | None = None):
        super().__init__(title)
        self.status, self.type_, self.title, self.detail = status, type_, title, detail


def problem_from_backend(error: BackendError) -> ProblemError:
    """Maps a failed call to the backend's tools onto the error types of docs/AI_HOOKUP.md."""
    if error.status in (401, 403):
        return ProblemError(error.status, "permission-denied", "The backend refused the tool call: no valid token, or the caller lacks the tool's permission.")
    if error.status == 504:
        return ProblemError(504, "ai-timeout", "The backend did not answer in time.")
    if error.status in (400, 404, 422):
        return ProblemError(error.status, "invalid-contract", "The backend refused the tool arguments.")
    return ProblemError(503, "ai-unavailable", "The backend is not available.")


class AskRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    locale: str = Field(default="en", pattern="^(ar|en)$")
    history: list[dict[str, Any]] = Field(default_factory=list, max_length=50)
    context: dict[str, Any] | None = None


class ExtractRequest(BaseModel):
    # The backend reads the uploaded file (with the user's rights) and sends its content; the ai-service stores nothing.
    documentId: str | None = Field(default=None, max_length=100)
    fileName: str | None = Field(default=None, max_length=260)
    contentType: str | None = Field(default=None, max_length=100)
    contentBase64: str | None = Field(default=None, max_length=14_000_000)
    # A pasted message instead of a file (sales-order).
    text: str | None = Field(default=None, max_length=200_000)
    locale: str = Field(default="en", pattern="^(ar|en)$")


class PlanRequest(BaseModel):
    entityType: str = Field(min_length=1, max_length=100)
    entityId: str = Field(min_length=1, max_length=100)
    options: dict[str, Any] = Field(default_factory=dict)


class VisionRequest(BaseModel):
    cameraId: str = Field(min_length=1, max_length=100)
    clipKey: str = Field(min_length=1, max_length=300)
    # sample-clip is the default and must be labelled so; webcam is optional; rtsp is Planned (docs/AI_HOOKUP.md CP-4).
    source: str = Field(default="sample-clip", pattern="^(sample-clip|webcam)$")
    # line-count (pallets or cartons at a dock, goods through an exit) or presence (people in a restricted area).
    kind: str = Field(default="line-count", pattern="^(line-count|presence)$")
    # PalletCount, CartonCount, Exit or RestrictedPresence: what the backend records.
    eventType: str = Field(default="PalletCount", pattern="^(PalletCount|CartonCount|Exit|RestrictedPresence)$")
    loadingSessionId: str | None = None
    reference: str | None = Field(default=None, max_length=100)
    params: dict[str, float] = Field(default_factory=dict)


class PackVerifyRequest(BaseModel):
    """tasks20 T186: a photo from the pack station and the reference version the order expects."""
    photoBase64: str = Field(min_length=10, max_length=8_000_000)
    expectedReference: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9._-]+$")


class JobRequest(BaseModel):
    warehouseId: str | None = None


def create_app(settings: Settings | None = None, backend: Backend | None = None) -> FastAPI:
    settings = settings or load_settings()
    backend = backend or (MockBackend() if settings.backend_mode == "mock" else HttpBackend(
        settings.backend_url, settings.request_timeout_seconds, settings.service_account_id, settings.service_account_secret))
    app = FastAPI(title="PerfumeX ai-service", version=VERSION)
    app.state.settings = settings
    app.state.backend = backend

    @app.exception_handler(ProblemError)
    async def problem_handler(_: Request, error: ProblemError) -> JSONResponse:
        body = {"type": f"https://perfumex.local/problems/{error.type_}", "title": error.title, "status": error.status, "code": error.type_}
        if error.detail:
            body["detail"] = error.detail
        return JSONResponse(body, status_code=error.status, media_type="application/problem+json")

    @app.exception_handler(BackendError)
    async def backend_error_handler(request: Request, error: BackendError) -> JSONResponse:
        # A failed backend call is answered as ProblemDetails, never as a bare 500. The backend's own text is not passed on.
        return await problem_handler(request, problem_from_backend(error))

    def require_service_key(x_service_key: str | None = Header(default=None)) -> None:
        # Fail closed: without a configured key nothing but /health answers.
        if not settings.service_key:
            raise ProblemError(503, "ai-unavailable", "AI_SERVICE_KEY is not configured.")
        if not x_service_key or not hmac.compare_digest(x_service_key.encode(), settings.service_key.encode()):
            raise ProblemError(401, "permission-denied", "Missing or wrong X-Service-Key.")

    guarded = [Depends(require_service_key)]

    def mock_marker() -> dict[str, Any]:
        return {"mode": settings.backend_mode, "asOf": datetime.now(timezone.utc).isoformat()}

    @app.get("/health")
    async def health() -> dict[str, Any]:
        return {"status": "ok", "mode": settings.backend_mode, "version": VERSION, "keyConfigured": bool(settings.service_key)}

    @app.post("/agent/ask", dependencies=guarded)
    async def ask(request: AskRequest, authorization: str | None = Header(default=None)) -> dict[str, Any]:
        if settings.backend_mode == "mock":
            # No backend, so no data: the answer says so and states no business numbers (rule: numbers only from tools).
            text = {
                "ar": "وضع المحاكاة: لم يُستدعَ أي نموذج لغوي ولا أي أداة.",
                "en": "Mock mode: no language model and no tool was called.",
            }
            return {**mock_marker(), "answer": text[request.locale], "facts": [], "citations": [], "toolCalls": [], "cardIds": []}
        # The backend sends the user's short-lived AI token: every tool call runs with that user's permissions.
        token = authorization.removeprefix("Bearer ").strip() if authorization else None
        if not token:
            raise ProblemError(401, "permission-denied", "The assistant needs the user's AI token.")
        answer = await assistant.ask(app.state.backend, token, request.message, request.locale, request.context, settings.backend_mode)
        return {**answer, "asOf": datetime.now(timezone.utc).isoformat()}

    @app.post("/extract/{kind}", dependencies=guarded)
    async def extract(kind: str, request: ExtractRequest) -> dict[str, Any]:
        if kind not in EXTRACT_KINDS:
            raise ProblemError(404, "invalid-contract", f"Unknown extract kind {kind!r}.", f"Known kinds: {', '.join(EXTRACT_KINDS)}.")
        if settings.backend_mode == "mock":
            return {**mock_marker(), "kind": kind, "documentId": request.documentId, "source": None, "fields": [], "lines": [], "confidence": 0.0,
                    "notes": ["Mock mode: the document was not read."]}
        if kind not in EXTRACT_BUILT:
            raise ProblemError(422, "invalid-contract", f"Extracting {kind!r} is not built yet.")
        if not request.text and not request.contentBase64:
            raise ProblemError(422, "invalid-contract", "Send 'text' or 'contentBase64'.")
        # The reader returns what it read with a confidence per value; the backend matches names to ids and builds the
        # draft in the shape of the v1 create DTO (fields not found stay null; below 0.8 a person must confirm).
        result = extractor.extract(kind, request.fileName, request.contentType, request.contentBase64, request.text)
        return {**mock_marker(), "kind": kind, "documentId": request.documentId, **result}

    @app.post("/plan/{kind}", dependencies=guarded)
    async def plan(kind: str, request: PlanRequest) -> dict[str, Any]:
        if kind not in PLAN_KINDS:
            raise ProblemError(404, "invalid-contract", f"Unknown plan kind {kind!r}.", f"Known kinds: {', '.join(PLAN_KINDS)}.")
        return {**mock_marker(), "kind": kind, "entityType": request.entityType, "entityId": request.entityId, "plan": None, "violations": [], "explanation": None}

    @app.post("/vision/process", dependencies=guarded)
    async def vision(request: VisionRequest) -> dict[str, Any]:
        label = "sample clip" if request.source == "sample-clip" else "webcam"
        # The detector really runs on the clip (tasks20 T167); only the event and a face-blurred snapshot leave this service.
        try:
            result = vision_module.process(request.kind, request.clipKey, request.params)
        except FileNotFoundError as error:
            raise ProblemError(404, "invalid-contract", "The clip was not found.") from error
        except ValueError as error:
            raise ProblemError(422, "invalid-contract", str(error)) from error
        event = {
            "cameraCode": request.cameraId,
            "eventType": request.eventType,
            "source": request.source,
            "clipKey": request.clipKey,
            "count": result["count"],
            "confidence": result["confidence"],
            "detector": result["detector"],
            "loadingSessionId": request.loadingSessionId,
            "reference": request.reference,
            "snapshotBase64": result.get("snapshotBase64"),
            "facesBlurred": result.get("facesBlurred", True),
        }
        stored = None
        if settings.backend_mode != "mock":
            token = await app.state.backend.service_token()
            stored = await app.state.backend.post_vision_event(event, token)
        public = {k: v for k, v in event.items() if k != "snapshotBase64"}
        return {**mock_marker(), "cameraId": request.cameraId, "clipKey": request.clipKey, "source": request.source, "sourceLabel": label,
                "events": [public], "framesRead": result["framesRead"], "stored": stored}

    @app.post("/pack/verify", dependencies=guarded)
    async def pack_verify_endpoint(request: PackVerifyRequest) -> dict[str, Any]:
        """Compares the photo with one reference image per version under PACK_REFERENCES_DIR (<reference>.jpg). OpenCV ORB, no model."""
        import base64, os, tempfile
        from pathlib import Path
        refs_dir = Path(os.environ.get("PACK_REFERENCES_DIR", "eval/pack-verify/references")).resolve()
        refs = {p.stem: p for p in refs_dir.glob("*.jpg")} if refs_dir.is_dir() else {}
        if request.expectedReference not in refs:
            raise ProblemError(422, "invalid-contract", "No reference image for the expected version.")
        try:
            data = base64.b64decode(request.photoBase64, validate=True)
        except ValueError as error:
            raise ProblemError(422, "invalid-contract", "The photo is not base64.") from error
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as f:
            f.write(data)
            path = Path(f.name)
        try:
            result = pack_verify.verify(path, request.expectedReference, refs)
        except ValueError as error:
            raise ProblemError(422, "invalid-contract", str(error)) from error
        finally:
            path.unlink(missing_ok=True)
        return {**mock_marker(), "verdict": result["verdict"], "match": result["match"], "status": result["status"], "scores": result["scores"]}

    @app.post("/jobs/{name}", dependencies=guarded)
    async def job(name: str, request: JobRequest) -> dict[str, Any]:
        if name not in JOB_NAMES:
            raise ProblemError(404, "invalid-contract", f"Unknown job {name!r}.", f"Known jobs: {', '.join(JOB_NAMES)}.")
        if settings.backend_mode == "mock":
            return {**mock_marker(), "job": name, "warehouseId": request.warehouseId, "cardIds": [], "created": 0, "existing": 0, "skipped": 0,
                    "notes": ["Mock mode: no backend, so no cards were made."]}
        if name not in JOBS:
            raise ProblemError(422, "invalid-contract", f"The job {name!r} is not built yet.")
        if not request.warehouseId:
            raise ProblemError(422, "invalid-contract", "'warehouseId' is required.")
        # Background jobs act as svc-ai (read-only plus creating cards), never as a person and never as the system.
        token = await app.state.backend.service_token()
        result = await JOBS[name](app.state.backend, token, request.warehouseId, datetime.now(timezone.utc).date())
        return {**mock_marker(), **result}

    @app.get("/tools", dependencies=guarded)
    async def tools(authorization: str | None = Header(default=None)) -> dict[str, Any]:
        """The tools the backend offers this caller (diagnostics for the plumbing)."""
        token = authorization.removeprefix("Bearer ").strip() if authorization else None
        return {**mock_marker(), "tools": await backend.list_tools(token)}

    return app


app = create_app()
