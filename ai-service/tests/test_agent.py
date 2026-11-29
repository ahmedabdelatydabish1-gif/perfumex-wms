"""tasks20 Phase 2: the replenishment scan (T095, T096, T100), the morning brief (T102, T103) and the assistant on the fixed
tools (T105, T106), against a fake backend that serves the tool shapes of the real backend (captured on PerfumexWms_Gate2)."""

from __future__ import annotations

import asyncio
import copy
import uuid
from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import assistant
from app.backend import BackendError
from app.config import Settings
from app.jobs import morning_brief, replenishment_card, replenishment_scan
from app.main import create_app
from app.numbers import unbacked_numbers

TODAY = date(2026, 11, 29)
WH = "db437d99-3b2f-4920-918f-eecc9fd0d41c"
KEY = "test-service-key"

NEED = {
    "ruleId": "e7e1fb4f-bcca-4ee0-9db3-0f4e7d9e2e0a", "strategy": "MinMax", "priority": 1, "itemId": "446dfc3d-3b8b-4cd3-b0c1-e783741d6b4d",
    "itemSku": "PF-ARM-001", "itemName": "Nocturne Oud Intense", "itemNameAr": "نوكتورن عود إنتنس", "productVariantId": None,
    "destinationLocationId": "304f8bd8-a021-4328-b501-622d034e9fe7", "destinationLocationCode": "A-01-01", "destinationQuantity": 0,
    "minQuantity": 20, "maxQuantity": 120, "neededQuantity": 120, "sourceLocationId": "ec89f66b-a762-4848-b6c3-ddfedb6e2f0a",
    "sourceLocationCode": "A-01-04", "sourceBatchId": "4b8bfaa6-eaa3-4598-88c1-06806e62a6a9", "sourceBatchNumber": "B26-PF-ARM-001",
    "sourceExpiryDate": "2028-06-30T00:00:00", "sourceUomId": "e1fc9d70-810f-4101-8e0f-ce4d4047e2ae", "sourceAvailableQuantity": 170,
    "proposedQuantity": 120, "openTaskNumber": None,
}
SHORT_RESERVE = {**NEED, "itemId": "68503793-8881-4a34-a293-c81e4fea9a31", "itemSku": "OIL-ROSE-001", "itemName": "Rose Oil",
                 "destinationLocationId": "795de24b-9c46-4e32-8ce6-9e92bed872d5", "destinationLocationCode": "T-01-01",
                 "minQuantity": 500, "maxQuantity": 3000, "neededQuantity": 3000, "sourceAvailableQuantity": 177, "proposedQuantity": 177}
NO_RESERVE = {**NEED, "itemId": "10e5f6e7-bb2c-4613-bb29-22100efa39d3", "itemSku": "PF-LAT-001", "itemName": "Lattafa Asad",
              "destinationLocationId": "8d6da61d-92ce-4902-92ca-6af17eebeb64", "destinationLocationCode": "A-01-02",
              "sourceLocationId": None, "sourceLocationCode": None, "sourceBatchId": None, "sourceBatchNumber": None,
              "sourceExpiryDate": None, "sourceAvailableQuantity": 0, "proposedQuantity": 0}
WITH_TASK = {**NEED, "itemSku": "PF-XYZ-009", "destinationLocationCode": "A-09-09", "openTaskNumber": "REP-20261129-AB12CD34"}

TOOLS: dict[str, Any] = {
    "replenishment.evaluate": [NEED, SHORT_RESERVE, NO_RESERVE, WITH_TASK],
    "order.search": {"total": 8, "returned": 8, "truncated": False, "items": [
        {"orderNumber": "SO-DEMO-001", "customerName": "Lotus Perfumery Cairo", "status": "Allocated", "requestedDeliveryDate": "2026-12-01T00:00:00+00:00",
         "totalQuantity": 10, "allocatedQuantity": 0, "pickedQuantity": 0, "shippedQuantity": 0},
        {"orderNumber": "SO-DEMO-002", "status": "Allocated", "requestedDeliveryDate": "2026-11-27T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-003", "status": "Allocated", "requestedDeliveryDate": "2026-11-30T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-004", "status": "Allocated", "requestedDeliveryDate": "2026-12-02T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-005", "status": "Allocated", "requestedDeliveryDate": "2026-12-03T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-006", "status": "Shipped", "requestedDeliveryDate": "2026-11-20T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-007", "status": "Delivered", "requestedDeliveryDate": "2026-11-21T00:00:00+00:00"},
        {"orderNumber": "SO-DEMO-008", "status": "Draft", "requestedDeliveryDate": None},
    ]},
    "expiry.summary": {"totalActiveBatches": 29, "expiredBatchesCount": 0, "criticalBatchesCount": 2, "totalExpiredQuantity": 0, "totalCriticalQuantity": 45,
                       "buckets": [{"bucketName": "Expired", "batchCount": 0, "totalQuantity": 0}, {"bucketName": "0-30 Days", "batchCount": 2, "totalQuantity": 45},
                                   {"bucketName": "31-60 Days", "batchCount": 1, "totalQuantity": 12}, {"bucketName": ">90 Days", "batchCount": 26, "totalQuantity": 3050}],
                       "expiringSoonBatches": [{"batchNumber": "B26-PF-OLD-002"}]},
    "exceptions.list": {"total": 2, "returned": 2, "truncated": False, "items": [
        {"exceptionNumber": "EX-0001", "exceptionType": "Damage", "severity": "High", "status": "Open"},
        {"exceptionNumber": "EX-0002", "exceptionType": "Shortage", "severity": "Low", "status": "Resolved"}]},
    "kpi.summary": {"spaceUtilizationRate": 37.5, "locationsWithStock": 12, "locations": 32, "notCalculated": ["inventoryAccuracyRate", "orderFulfillmentRate"]},
    "item.search": {"returned": 1, "truncated": False, "items": [{"id": NEED["itemId"], "sku": "PF-ARM-001", "nameEn": "Nocturne Oud Intense", "nameAr": "نوكتورن عود إنتنس"}]},
    "stock.available": {"totals": {"onHand": 206, "reserved": 12, "available": 170}, "rows": {"total": 2, "items": [
        {"locationCode": "A-01-04", "batchNumber": "B26-PF-ARM-001", "expiryDate": "2028-06-30T00:00:00", "available": 170},
        {"locationCode": "Q-01-01", "batchNumber": "B26-PF-ARM-001", "expiryDate": "2028-06-30T00:00:00", "available": 0}]}},
    "customer.search": {"returned": 1, "items": [{"code": "CUST-LOTUS", "nameEn": "Lotus Perfumery Cairo", "nameAr": "عطارة اللوتس القاهرة", "city": "Cairo", "minimumRemainingShelfLifeDays": 90}]},
}


class FakeBackend:
    """Serves the tool data above, records every call, and dedupes cards by key the way the backend does."""

    mode = "real"

    def __init__(self, tools: dict[str, Any] | None = None):
        self.tools = {k: v if isinstance(v, Exception) else copy.deepcopy(v) for k, v in (tools if tools is not None else TOOLS).items()}
        self.calls: list[tuple[str, dict[str, Any], str | None]] = []
        self.cards: list[dict[str, Any]] = []
        self.by_key: dict[str, str] = {}

    async def list_tools(self, token: str | None) -> list[dict[str, Any]]:
        return [{"name": name} for name in self.tools]

    async def run_tool(self, tool: str, args: dict[str, Any], token: str | None) -> dict[str, Any]:
        self.calls.append((tool, args, token))
        value = self.tools[tool]
        if isinstance(value, BackendError):
            raise value
        return {"tool": tool, "data": copy.deepcopy(value), "asOf": "2026-11-29T08:00:00Z"}

    async def create_card(self, card: dict[str, Any], token: str) -> tuple[dict[str, Any], bool]:
        key = card.get("dedupeKey")
        if key in self.by_key:
            return {"id": self.by_key[key]}, False
        card_id = str(uuid.uuid4())
        self.by_key[key] = card_id
        self.cards.append(card)
        return {"id": card_id}, True

    async def service_token(self) -> str:
        return "svc-token"


def texts(card: dict[str, Any]) -> list[str]:
    return [*card["title"].values(), *card["signal"].values(), *card["why"].values()]


def backed(card: dict[str, Any]) -> bool:
    return unbacked_numbers(texts(card), [f["value"] for f in card["facts"]]) == []


# The number guard: the same cases as the backend's AiGuardAndSeedTests.

@pytest.mark.parametrize("text,expected", [
    ("A-03 holds 82 units; open orders need 120.", True), ("A-03 holds 82 units; open orders need 150.", False),
    ("Reserve R-12 holds batch B-2291 with 14 months left.", False), ("Oud Royal 100 ml is short.", True),
    ("المنطقة A-03 فيها ٨٢ وحدة", True), ("المنطقة A-03 فيها ٩٠ وحدة", False), ("Fill rate is 82%.", True),
    ("Due 2026-11-27.", True), ("Due 2026-11-28.", False), ("1,200 units in total.", True),
])
def test_the_number_guard_matches_the_backend(text: str, expected: bool) -> None:
    facts = [82, 120, "Oud Royal 100 ml", "2026-11-27", 1200]
    assert (unbacked_numbers([text], facts) == []) is expected


# Replenishment scan (T095, T096, T100).

def test_a_refillable_need_becomes_a_decision_card_with_an_editable_move() -> None:
    card = replenishment_card(NEED, WH, TODAY)
    assert card["kind"] == "Decision"
    assert card["title"]["en"] == "Pick-face replenishment: PF-ARM-001 to A-01-01"
    assert "A-01-01 holds 0 of Nocturne Oud Intense; the minimum is 20 and the maximum 120." == card["signal"]["en"]
    assert "Reserve A-01-04 holds 170 free from batch B26-PF-ARM-001; it expires on 2028-06-30" in card["why"]["en"]
    assert "FEFO" in card["why"]["en"] and "FEFO" in card["why"]["ar"]
    action = card["proposedAction"]
    assert action["type"] == "replenish.move" and action["editableParams"] == ["quantity"]
    assert action["params"] == {"warehouseId": WH, "itemId": NEED["itemId"], "fromLocationId": NEED["sourceLocationId"],
                                "toLocationId": NEED["destinationLocationId"], "batchId": NEED["sourceBatchId"], "ruleId": NEED["ruleId"], "quantity": 120}
    assert card["dedupeKey"] == f"replenish:{NEED['itemId']}:{NEED['destinationLocationId']}:2026-11-29"
    assert card["expiresAt"] == "2026-11-30T00:00:00Z"
    assert all(f["tool"] == "replenishment.evaluate" for f in card["facts"])
    assert backed(card)


def test_a_reserve_that_cannot_cover_the_need_says_so() -> None:
    card = replenishment_card(SHORT_RESERVE, WH, TODAY)
    assert "The reserve covers 177 of the 3000 needed." in card["why"]["en"]
    assert card["proposedAction"]["params"]["quantity"] == 177
    assert backed(card)


def test_no_reserve_stock_is_an_alert_without_an_action() -> None:
    card = replenishment_card(NO_RESERVE, WH, TODAY)
    assert card["kind"] == "Alert" and "proposedAction" not in card
    assert card["dedupeKey"].startswith("replenish-short:")
    assert backed(card)


def test_the_scan_proposes_each_need_once_skips_open_tasks_and_runs_as_svc_ai() -> None:
    backend = FakeBackend()
    first = asyncio.run(replenishment_scan(backend, "svc-token", WH, TODAY))
    assert (first["created"], first["existing"], first["skipped"]) == (3, 0, 1)
    assert any("REP-20261129-AB12CD34" in note for note in first["notes"])
    assert [c["kind"] for c in backend.cards] == ["Decision", "Decision", "Alert"]
    assert all(token == "svc-token" for _, _, token in backend.calls)
    assert [tool for tool, _, _ in backend.calls] == ["replenishment.evaluate"]

    second = asyncio.run(replenishment_scan(backend, "svc-token", WH, TODAY))
    assert (second["created"], second["existing"]) == (0, 3)
    assert len(backend.cards) == 3
    assert second["cardIds"] == first["cardIds"]


def test_a_card_the_backend_refuses_is_counted_and_the_scan_goes_on() -> None:
    class Refusing(FakeBackend):
        async def create_card(self, card: dict[str, Any], token: str) -> tuple[dict[str, Any], bool]:
            if "OIL-ROSE" in card["title"]["en"]:
                raise BackendError(422, "invalid")
            return await super().create_card(card, token)

    result = asyncio.run(replenishment_scan(Refusing(), "svc-token", WH, TODAY))
    assert (result["created"], result["skipped"]) == (2, 2)


# Morning brief (T102, T103).

def test_the_morning_brief_is_one_brief_card_built_from_the_tools_only() -> None:
    backend = FakeBackend()
    result = asyncio.run(morning_brief(backend, "svc-token", WH, TODAY))
    assert result["created"] == 1
    card = backend.cards[0]
    assert card["kind"] == "Brief" and "proposedAction" not in card
    assert card["dedupeKey"] == f"brief:{WH}:2026-11-29"
    assert card["signal"]["en"].startswith("6 open orders (1 overdue), 4 pick faces at or below minimum, 2 batches in the 0-30 Days expiry window")
    why = card["why"]["en"]
    assert "Orders: 6 open of 8, 1 still draft, 1 past the requested delivery date: SO-DEMO-002." in why
    assert "1 can be refilled from reserve" not in why and "2 can be refilled from reserve, 1 have no reserve stock, 1 already have an open task" in why
    assert "Exceptions: 1 open." in why
    assert "Space: 37.5% of this warehouse's active locations hold stock (12 of 32)." in why
    assert backed(card)
    assert sorted({tool for tool, _, _ in backend.calls}) == ["exceptions.list", "expiry.summary", "kpi.summary", "order.search", "replenishment.evaluate"]


def test_the_brief_never_states_the_v1_placeholder_kpis() -> None:
    tools = {**TOOLS, "kpi.summary": {"spaceUtilizationRate": 37.5, "inventoryAccuracyRate": 99.4}}
    backend = FakeBackend(tools)
    asyncio.run(morning_brief(backend, "svc-token", WH, TODAY))
    assert all("99.4" not in text for text in texts(backend.cards[0]))


def test_a_tool_the_brief_may_not_use_leaves_its_section_out() -> None:
    backend = FakeBackend({**TOOLS, "exceptions.list": BackendError(403, "denied")})
    result = asyncio.run(morning_brief(backend, "svc-token", WH, TODAY))
    card = backend.cards[0]
    assert result["created"] == 1
    assert "Exceptions:" not in card["why"]["en"]
    assert "Not included (the tool was not available): exceptions.list." in card["why"]["en"]
    assert result["notes"] == ["exceptions.list was not available (403)."]
    assert backed(card)


# The assistant (T105, T106).

def ask(message: str, locale: str = "en", warehouse: str | None = WH, tools: dict[str, Any] | None = None) -> tuple[dict[str, Any], FakeBackend]:
    backend = FakeBackend(tools)
    result = asyncio.run(assistant.ask(backend, "user-ai-token", message, locale, {"warehouseId": warehouse} if warehouse else None, "real"))
    assert unbacked_numbers([result["answer"]], [f["value"] for f in result["facts"]]) == [], result["answer"]
    return result, backend


def test_stock_of_an_item_by_sku_uses_the_users_token_and_states_only_tool_numbers() -> None:
    result, backend = ask("How much PF-ARM-001 is available?")
    assert [tool for tool, _, _ in backend.calls] == ["item.search", "stock.available"]
    assert backend.calls[0][1]["search"] == "PF-ARM-001"
    assert backend.calls[1][1]["warehouseId"] == WH
    assert all(token == "user-ai-token" for _, _, token in backend.calls)
    assert "PF-ARM-001 (Nocturne Oud Intense) in this warehouse: 170 available, 206 on hand, 12 reserved." in result["answer"]
    assert "A-01-04: 170 (B26-PF-ARM-001, expires 2028-06-30)" in result["answer"]
    assert [c["tool"] for c in result["citations"]] == ["item.search", "stock.available"]
    assert result["toolCalls"] == [{"tool": "item.search", "outcome": "Ok"}, {"tool": "stock.available", "outcome": "Ok"}]


def test_the_same_question_in_arabic_gets_an_arabic_answer() -> None:
    result, _ = ask("كم المتاح من PF-ARM-001؟", locale="ar")
    assert "170 متاحة" in result["answer"] and "نوكتورن عود إنتنس" in result["answer"]


def test_several_matching_items_make_the_assistant_ask_which_one() -> None:
    tools = {**TOOLS, "item.search": {"items": [{"id": "1", "sku": "PF-OUD-100", "nameEn": "Oud Royal 100 ml"}, {"id": "2", "sku": "PF-OUD-050", "nameEn": "Oud Royal 50 ml"}]}}
    result, backend = ask("stock of oud royal", tools=tools)
    assert "Which one?" in result["answer"] and "Oud Royal 100 ml" in result["answer"]
    assert [tool for tool, _, _ in backend.calls] == ["item.search"]


def test_a_tool_the_user_may_not_use_is_refused_politely() -> None:
    result, _ = ask("Which pick faces need replenishment?", tools={**TOOLS, "replenishment.evaluate": BackendError(403, "denied")})
    assert "do not have the permission" in result["answer"]
    assert result["toolCalls"] == [{"tool": "replenishment.evaluate", "outcome": "Denied"}]
    assert result["facts"] == []


def test_replenishment_needs_a_warehouse_and_then_lists_the_needs() -> None:
    without, backend = ask("Which pick faces need replenishment?", warehouse=None)
    assert "Choose a warehouse first" in without["answer"] and backend.calls == []
    with_wh, _ = ask("Which pick faces need replenishment?")
    assert with_wh["answer"].startswith("4 pick faces are at or below their minimum: PF-ARM-001 at A-01-01: 0 (minimum 20)")
    assert "PF-LAT-001 at A-01-02: 0 (minimum 20), no reserve stock" in with_wh["answer"]
    assert "task REP-20261129-AB12CD34 is open" in with_wh["answer"]


def test_kpis_state_only_what_is_calculated() -> None:
    result, _ = ask("What is the warehouse performance?")
    assert "37.5% of this warehouse's active locations hold stock (12 of 32)" in result["answer"] and "not calculated from data yet" in result["answer"]


@pytest.mark.parametrize("message,expected", [
    ("Status of SO-DEMO-001?", "SO-DEMO-001 for Lotus Perfumery Cairo: status Allocated, 10 ordered, 0 allocated"),
    ("how many orders do we have", "8 sales orders in this warehouse: 5 Allocated"),
    ("What expires soon?", "0-30 Days: 2 batches (45 units)"),
    ("customer Lotus", "CUST-LOTUS Lotus Perfumery Cairo (Cairo), needs at least 90 days of shelf life left"),
    ("open exceptions?", "2 exceptions in this warehouse, 1 open. EX-0001: Damage, High."),
    ("asdf qwerty", "I answer from the warehouse data through fixed tools"),
])
def test_each_question_type_goes_to_its_tool(message: str, expected: str) -> None:
    result, _ = ask(message)
    assert expected in result["answer"]


# The endpoints in real mode, with the fake backend.

def real_client(backend: FakeBackend) -> TestClient:
    settings = Settings(backend_mode="real", backend_url="http://backend.invalid", service_key=KEY, llm_provider="none",
                        service_account_id="svc-ai", request_timeout_seconds=5, service_account_secret="x")
    return TestClient(create_app(settings, backend=backend))


def test_the_job_endpoint_runs_as_svc_ai_and_returns_the_counts() -> None:
    backend = FakeBackend()
    body = real_client(backend).post("/jobs/replenishment-scan", json={"warehouseId": WH}, headers={"X-Service-Key": KEY}).json()
    assert (body["mode"], body["created"], body["skipped"]) == ("real", 3, 1)
    assert len(body["cardIds"]) == 3
    assert all(token == "svc-token" for _, _, token in backend.calls)


@pytest.mark.parametrize("path,body", [("/jobs/expiry-scan", {"warehouseId": WH}), ("/jobs/morning-brief", {})])
def test_unbuilt_jobs_and_missing_warehouses_are_refused(path: str, body: dict[str, Any]) -> None:
    response = real_client(FakeBackend()).post(path, json=body, headers={"X-Service-Key": KEY})
    assert response.status_code == 422 and response.json()["code"] == "invalid-contract"


def test_the_assistant_endpoint_needs_the_users_token_in_real_mode() -> None:
    client = real_client(FakeBackend())
    assert client.post("/agent/ask", json={"message": "stock of PF-ARM-001"}, headers={"X-Service-Key": KEY}).status_code == 401
    body = client.post("/agent/ask", json={"message": "stock of PF-ARM-001", "context": {"warehouseId": WH}},
                       headers={"X-Service-Key": KEY, "Authorization": "Bearer user-ai-token"}).json()
    assert "170 available" in body["answer"] and body["facts"]
