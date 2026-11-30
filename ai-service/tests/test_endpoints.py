"""tasks20 T085: every endpoint in mock mode, the service key, the refusals, and failed backend calls as ProblemDetails."""

import asyncio

import httpx
import pytest
from fastapi.testclient import TestClient

from app.backend import BackendError, HttpBackend
from app.config import Settings
from app.main import EXTRACT_KINDS, JOB_NAMES, PLAN_KINDS, create_app

KEY = "test-service-key"
HEADERS = {"X-Service-Key": KEY}


def settings(service_key: str = KEY) -> Settings:
    return Settings(backend_mode="mock", backend_url="http://backend.invalid", service_key=service_key, llm_provider="none",
                    service_account_id="svc-ai", request_timeout_seconds=5)


@pytest.fixture()
def client() -> TestClient:
    return TestClient(create_app(settings()))


def test_health_needs_no_key_and_reports_the_mode(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["mode"] == "mock"


@pytest.mark.parametrize("path,body", [
    ("/agent/ask", {"message": "How much Oud Royal is available?"}),
    ("/extract/asn", {"documentId": "doc-1"}),
    ("/plan/carton", {"entityType": "SalesOrder", "entityId": "so-1"}),
    ("/vision/process", {"cameraId": "dock-1", "clipKey": "sample/dock-1.avi"}),
    ("/jobs/morning-brief", {}),
])
def test_every_endpoint_but_health_needs_the_service_key(client: TestClient, path: str, body: dict) -> None:
    assert client.post(path, json=body).status_code == 401
    assert client.post(path, json=body, headers={"X-Service-Key": "wrong"}).status_code == 401
    assert client.post(path, json=body, headers=HEADERS).status_code == 200


def test_without_a_configured_key_the_service_refuses_everything_but_health() -> None:
    client = TestClient(create_app(settings(service_key="")))
    assert client.get("/health").status_code == 200
    response = client.post("/agent/ask", json={"message": "hi"}, headers={"X-Service-Key": ""})
    assert response.status_code == 503
    assert response.json()["code"] == "ai-unavailable"


@pytest.mark.parametrize("locale,expected", [("en", "Mock mode"), ("ar", "وضع المحاكاة")])
def test_ask_answers_in_the_locale_and_states_no_numbers(client: TestClient, locale: str, expected: str) -> None:
    body = client.post("/agent/ask", json={"message": "stock of PF-LAT-003?", "locale": locale}, headers=HEADERS).json()
    assert body["mode"] == "mock"
    assert expected in body["answer"]
    assert not any(ch.isdigit() for ch in body["answer"])
    assert body["citations"] == [] and body["toolCalls"] == [] and body["cardIds"] == []


def test_ask_validates_its_contract(client: TestClient) -> None:
    assert client.post("/agent/ask", json={"message": ""}, headers=HEADERS).status_code == 422
    assert client.post("/agent/ask", json={"message": "x", "locale": "fr"}, headers=HEADERS).status_code == 422


@pytest.mark.parametrize("kind", EXTRACT_KINDS)
def test_extract_reads_nothing_in_mock(client: TestClient, kind: str) -> None:
    body = client.post(f"/extract/{kind}", json={"documentId": "doc-1", "text": "Supplier: X"}, headers=HEADERS).json()
    assert body["kind"] == kind
    assert body["fields"] == [] and body["lines"] == []
    assert body["confidence"] == 0.0
    assert body["mode"] == "mock"


@pytest.mark.parametrize("kind", PLAN_KINDS)
def test_plan_returns_no_plan_and_no_violations_in_mock(client: TestClient, kind: str) -> None:
    body = client.post(f"/plan/{kind}", json={"entityType": "SalesOrder", "entityId": "so-1"}, headers=HEADERS).json()
    assert body["kind"] == kind
    assert body["plan"] is None
    assert body["violations"] == []


def test_vision_labels_the_source_as_a_sample_clip(client: TestClient) -> None:
    body = client.post("/vision/process", json={"cameraId": "dock-1", "clipKey": "sample/dock-1.avi"}, headers=HEADERS).json()
    assert body["source"] == "sample-clip"
    assert body["sourceLabel"] == "sample clip"
    assert body["events"][0]["count"] == 2  # the detector really ran on the clip (tasks20 T167)
    assert "snapshotBase64" not in body["events"][0]


def test_vision_answers_404_for_a_missing_clip(client: TestClient) -> None:
    response = client.post("/vision/process", json={"cameraId": "dock-1", "clipKey": "sample/none.avi"}, headers=HEADERS)
    assert response.status_code == 404


def test_vision_refuses_rtsp_which_is_planned(client: TestClient) -> None:
    response = client.post("/vision/process", json={"cameraId": "dock-1", "clipKey": "x", "source": "rtsp"}, headers=HEADERS)
    assert response.status_code == 422


@pytest.mark.parametrize("name", JOB_NAMES)
def test_each_job_runs_in_mock_mode(client: TestClient, name: str) -> None:
    body = client.post(f"/jobs/{name}", json={"warehouseId": "wh-1"}, headers=HEADERS).json()
    assert body["job"] == name
    assert body["cardIds"] == []


@pytest.mark.parametrize("path", ["/extract/invoice", "/plan/route", "/jobs/delete-everything"])
def test_unknown_kinds_and_jobs_are_refused(client: TestClient, path: str) -> None:
    response = client.post(path, json={"documentId": "d", "entityType": "x", "entityId": "y"}, headers=HEADERS)
    assert response.status_code == 404
    assert response.json()["code"] == "invalid-contract"


def test_tools_come_from_the_mock_backend(client: TestClient) -> None:
    body = client.get("/tools", headers=HEADERS).json()
    names = [tool["name"] for tool in body["tools"]]
    assert len(names) == 12
    assert "stock.available" in names and "replenishment.evaluate" in names


class FailingBackend:
    """A backend whose every call fails with the given status, as HttpBackend raises it."""

    mode = "real"

    def __init__(self, status: int):
        self.status = status

    async def list_tools(self, token: str | None) -> list[dict]:
        raise BackendError(self.status, "backend text that must not reach the caller")

    async def run_tool(self, tool: str, args: dict, token: str | None) -> dict:
        raise BackendError(self.status, "backend text that must not reach the caller")


@pytest.mark.parametrize("status,expected_status,expected_code", [
    (401, 401, "permission-denied"),
    (403, 403, "permission-denied"),
    (422, 422, "invalid-contract"),
    (504, 504, "ai-timeout"),
    (503, 503, "ai-unavailable"),
    (500, 503, "ai-unavailable"),
])
def test_a_failed_backend_call_is_problem_details_not_a_bare_500(status: int, expected_status: int, expected_code: str) -> None:
    # Found in the live run of 29 Nov: GET /tools without a user token answered a bare 500.
    client = TestClient(create_app(settings(), backend=FailingBackend(status)), raise_server_exceptions=False)
    response = client.get("/tools", headers=HEADERS)
    assert response.status_code == expected_status
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["code"] == expected_code
    assert "backend text" not in response.text


@pytest.mark.parametrize("error,expected_status", [
    (httpx.ConnectError("refused"), 503),
    (httpx.ReadTimeout("slow"), 504),
])
def test_the_http_backend_turns_network_failures_into_backend_errors(monkeypatch: pytest.MonkeyPatch, error: Exception, expected_status: int) -> None:
    async def fail(*args, **kwargs):
        raise error

    monkeypatch.setattr(httpx.AsyncClient, "request", fail)
    with pytest.raises(BackendError) as raised:
        asyncio.run(HttpBackend("http://backend.invalid", 1).list_tools("token"))
    assert raised.value.status == expected_status


def test_the_http_backend_needs_a_token() -> None:
    with pytest.raises(BackendError) as raised:
        asyncio.run(HttpBackend("http://backend.invalid", 1).list_tools(None))
    assert raised.value.status == 401


@pytest.fixture(autouse=True)
def _sample_clip(tmp_path, monkeypatch):
    """A synthetic clip with two boxes crossing the line, under VISION_CLIPS_DIR (tests/test_vision.py makes it)."""
    from tests.test_vision import make_clip
    (tmp_path / "sample").mkdir()
    make_clip(tmp_path / "sample" / "dock-1.avi", boxes=2)
    monkeypatch.setenv("VISION_CLIPS_DIR", str(tmp_path))
