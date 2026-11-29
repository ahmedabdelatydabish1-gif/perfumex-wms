"""The agent jobs (docs/AI_HOOKUP.md CP-2, tasks20 T095 to T104). They run as svc-ai: they read only through the tools and
propose only through cards. Every number in a card's text comes from a tool result and is listed in its facts; the text is
built from templates, so no language model is needed and none can invent a number.

- replenishment-scan: one Decision card per pick face at or below its minimum that reserve stock can refill (action
  replenish.move, quantity editable), an Alert card when no reserve stock exists, nothing when a task is already open.
- morning-brief: one Brief card per warehouse and day: open and overdue orders, replenishment, expiry, exceptions, space.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from typing import Any

from .backend import Backend, BackendError
from .numbers import fmt, unbacked_numbers

CLOSED_ORDER_STATUSES = {"Shipped", "Delivered", "Cancelled", "Closed", "Completed"}
CLOSED_EXCEPTION_STATUSES = {"Resolved", "Closed", "Cancelled"}


def _next_midnight(today: date) -> str:
    return datetime.combine(today + timedelta(days=1), time.min, tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


def _day(value: str | None) -> str | None:
    return value[:10] if value else None


class CardBuilder:
    """Collects the facts a card's text relies on. ref() returns the value as text and records it as a fact."""

    def __init__(self, tool: str):
        self.tool = tool
        self.facts: list[dict[str, Any]] = []

    def ref(self, key: str, value: Any, unit: str | None = None, tool: str | None = None) -> str:
        if value is None:
            return ""
        self.facts.append({"key": key, "value": value, "unit": unit, "tool": tool or self.tool})
        return fmt(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else str(value)

    def check(self, *texts: str) -> list[str]:
        return unbacked_numbers(texts, [f["value"] for f in self.facts])


def _days_ar(window: str) -> str:
    """'0-30 Days' -> '0-30 يوماً': the tool's bucket name, with the word translated (the numbers stay, so they stay backed)."""
    return window.replace("Days", "يوماً") if window else window


def _text(ar: str, en: str) -> dict[str, str]:
    return {"ar": ar, "en": en}


def replenishment_card(need: dict[str, Any], warehouse_id: str, today: date) -> dict[str, Any]:
    b = CardBuilder("replenishment.evaluate")
    sku = b.ref("item.sku", need.get("itemSku") or need["itemId"])
    name_en = b.ref("item.name", need.get("itemName") or need.get("itemSku"))
    name_ar = b.ref("item.nameAr", need.get("itemNameAr")) or name_en
    dest = b.ref("destination.code", need.get("destinationLocationCode"))
    dest_qty = b.ref("destination.quantity", need["destinationQuantity"], "unit")
    minimum = b.ref("rule.min", need["minQuantity"], "unit")
    maximum = b.ref("rule.max", need["maxQuantity"], "unit")
    has_source = bool(need.get("sourceLocationId")) and float(need.get("proposedQuantity") or 0) > 0
    title = _text(f"تعبئة موقع الالتقاط: {sku} إلى {dest}", f"Pick-face replenishment: {sku} to {dest}")
    signal = _text(f"الموقع {dest} فيه {dest_qty} من {name_ar}؛ الحد الأدنى {minimum} والأقصى {maximum}.",
                   f"{dest} holds {dest_qty} of {name_en}; the minimum is {minimum} and the maximum {maximum}.")
    card: dict[str, Any] = {
        "entity": {"entityType": "Item", "entityId": need["itemId"]},
        "preparedBy": {"kind": "Agent", "name": "replenishment-scan"},
        "expiresAt": _next_midnight(today),
        "warehouseId": warehouse_id,
    }
    if not has_source:
        card.update(
            kind="Alert",
            title=_text(f"نقص في موقع الالتقاط بلا مخزون احتياطي: {sku} في {dest}", f"Pick face short, no reserve stock: {sku} at {dest}"),
            signal=signal,
            why=_text("لا يوجد موقع آخر في هذا المستودع فيه مخزون متاح حر من هذا الصنف، فلا يمكن اقتراح نقل.",
                      "No other location in this warehouse holds free stock of this item in an available status, so no move can be proposed."),
            dedupeKey=f"replenish-short:{need['itemId']}:{need['destinationLocationId']}:{today.isoformat()}",
        )
    else:
        source = b.ref("source.code", need.get("sourceLocationCode"))
        available = b.ref("source.available", need["sourceAvailableQuantity"], "unit")
        proposed = b.ref("proposed.quantity", need["proposedQuantity"], "unit")
        needed = need["neededQuantity"]
        batch = b.ref("source.batch", need.get("sourceBatchNumber")) if need.get("sourceBatchNumber") else ""
        expiry = b.ref("source.expiry", _day(need.get("sourceExpiryDate"))) if need.get("sourceExpiryDate") else ""
        batch_en = f" from batch {batch}" if batch else ""
        batch_ar = f" من التشغيلة {batch}" if batch else ""
        expiry_en = f"; it expires on {expiry}, the earliest of this item in the warehouse, so it goes to the pick face first (FEFO)" if expiry else ""
        expiry_ar = f"؛ تنتهي صلاحيتها في {expiry}، وهي الأقرب انتهاءً لهذا الصنف في المستودع، فتُصرف أولاً (FEFO)" if expiry else ""
        short_en = short_ar = ""
        if float(needed) > float(need["proposedQuantity"]):
            needed_text = b.ref("need.quantity", needed, "unit")
            short_en = f" The reserve covers {proposed} of the {needed_text} needed."
            short_ar = f" الاحتياطي يغطي {proposed} من أصل {needed_text} مطلوبة."
        card.update(
            kind="Decision",
            title=title,
            signal=signal,
            why=_text(f"الاحتياطي {source} فيه {available} متاحة{batch_ar}{expiry_ar}. نقل {proposed} يعيد تعبئة الموقع.{short_ar}",
                      f"Reserve {source} holds {available} free{batch_en}{expiry_en}. Moving {proposed} refills the location.{short_en}"),
            proposedAction={
                "type": "replenish.move",
                "params": {
                    "warehouseId": warehouse_id, "itemId": need["itemId"], "fromLocationId": need["sourceLocationId"],
                    "toLocationId": need["destinationLocationId"], "batchId": need.get("sourceBatchId"), "ruleId": need.get("ruleId"),
                    "quantity": need["proposedQuantity"],
                },
                "editableParams": ["quantity"],
            },
            dedupeKey=f"replenish:{need['itemId']}:{need['destinationLocationId']}:{today.isoformat()}",
        )
    card["facts"] = b.facts
    unbacked = b.check(*card["title"].values(), *card["signal"].values(), *card["why"].values())
    if unbacked:  # a template bug, never data: refuse rather than send an unbacked number
        raise ValueError(f"replenishment card states unbacked numbers: {unbacked}")
    return card


async def _post_cards(backend: Backend, token: str, cards: list[dict[str, Any]], result: dict[str, Any]) -> None:
    for card in cards:
        try:
            created_card, created = await backend.create_card(card, token)
        except BackendError as error:
            result["skipped"] += 1
            result["notes"].append(f"{card['title']['en']}: the backend refused the card ({error.status}).")
            continue
        result["cardIds"].append(created_card["id"])
        result["created" if created else "existing"] += 1


def _result(job: str, warehouse_id: str) -> dict[str, Any]:
    return {"job": job, "warehouseId": warehouse_id, "cardIds": [], "created": 0, "existing": 0, "skipped": 0, "notes": []}


async def replenishment_scan(backend: Backend, token: str, warehouse_id: str, today: date) -> dict[str, Any]:
    result = _result("replenishment-scan", warehouse_id)
    needs = (await backend.run_tool("replenishment.evaluate", {"warehouseId": warehouse_id}, token))["data"] or []
    cards = []
    for need in needs:
        if need.get("openTaskNumber"):
            result["skipped"] += 1
            result["notes"].append(f"{need.get('itemSku')} at {need.get('destinationLocationCode')}: task {need['openTaskNumber']} is already open.")
            continue
        cards.append(replenishment_card(need, warehouse_id, today))
    await _post_cards(backend, token, cards, result)
    if not needs:
        result["notes"].append("No pick face is at or below its minimum.")
    return result


async def _try(backend: Backend, token: str, tool: str, args: dict[str, Any], missing: list[tuple[str, int]]) -> Any:
    """A tool result for the brief; a tool that fails leaves its section out instead of failing the brief."""
    try:
        return (await backend.run_tool(tool, args, token))["data"]
    except BackendError as error:
        missing.append((tool, error.status))
        return None


async def morning_brief(backend: Backend, token: str, warehouse_id: str, today: date) -> dict[str, Any]:
    result = _result("morning-brief", warehouse_id)
    missing: list[tuple[str, int]] = []
    orders = await _try(backend, token, "order.search", {"warehouseId": warehouse_id, "limit": 100}, missing)
    needs = await _try(backend, token, "replenishment.evaluate", {"warehouseId": warehouse_id}, missing)
    expiry = await _try(backend, token, "expiry.summary", {"warehouseId": warehouse_id}, missing)
    exceptions = await _try(backend, token, "exceptions.list", {"warehouseId": warehouse_id, "limit": 100}, missing)
    kpis = await _try(backend, token, "kpi.summary", {"warehouseId": warehouse_id}, missing)

    b = CardBuilder("morning-brief")
    day_text = b.ref("brief.date", today.isoformat(), tool="clock")
    head_en: list[str] = []
    head_ar: list[str] = []
    lines_en: list[str] = []
    lines_ar: list[str] = []

    if orders is not None:
        items = orders.get("items", [])
        open_orders = [o for o in items if o.get("status") not in CLOSED_ORDER_STATUSES]
        overdue = [o for o in open_orders if o.get("requestedDeliveryDate") and o["requestedDeliveryDate"][:10] < today.isoformat()]
        drafts = [o for o in open_orders if o.get("status") == "Draft"]
        n_open = b.ref("orders.open", len(open_orders), "order", "order.search")
        n_overdue = b.ref("orders.overdue", len(overdue), "order", "order.search")
        n_total = b.ref("orders.total", orders.get("total", len(items)), "order", "order.search")
        n_draft = b.ref("orders.draft", len(drafts), "order", "order.search")
        late = ", ".join(b.ref(f"orders.overdue.{i}", o.get("orderNumber"), tool="order.search") for i, o in enumerate(overdue[:3]))
        head_en.append(f"{n_open} open orders ({n_overdue} overdue)")
        head_ar.append(f"{n_open} طلبات مفتوحة ({n_overdue} متأخرة)")
        lines_en.append(f"Orders: {n_open} open of {n_total}, {n_draft} still draft, {n_overdue} past the requested delivery date{': ' + late if late else ''}.")
        lines_ar.append(f"الطلبات: {n_open} مفتوحة من {n_total}، منها {n_draft} مسودة، و{n_overdue} تجاوزت تاريخ التسليم المطلوب{'، ' + late if late else ''}.")
        if orders.get("truncated"):
            lines_en.append("(Counted over the latest orders the tool returned, not all of them.)")
            lines_ar.append("(العدد من أحدث الطلبات التي أعادتها الأداة، وليس كلها.)")

    if needs is not None:
        with_task = [n for n in needs if n.get("openTaskNumber")]
        no_source = [n for n in needs if not n.get("openTaskNumber") and not n.get("sourceLocationId")]
        to_refill = [n for n in needs if not n.get("openTaskNumber") and n.get("sourceLocationId")]
        n_needs = b.ref("replenishment.needs", len(needs), "location", "replenishment.evaluate")
        n_refill = b.ref("replenishment.refillable", len(to_refill), "location", "replenishment.evaluate")
        n_short = b.ref("replenishment.noReserve", len(no_source), "location", "replenishment.evaluate")
        n_task = b.ref("replenishment.openTask", len(with_task), "location", "replenishment.evaluate")
        head_en.append(f"{n_needs} pick faces at or below minimum")
        head_ar.append(f"{n_needs} مواقع التقاط عند الحد الأدنى أو دونه")
        lines_en.append(f"Replenishment: {n_needs} locations at or below minimum; {n_refill} can be refilled from reserve, {n_short} have no reserve stock, {n_task} already have an open task.")
        lines_ar.append(f"التعبئة: {n_needs} مواقع عند الحد الأدنى أو دونه؛ {n_refill} يمكن تعبئتها من الاحتياطي، و{n_short} بلا مخزون احتياطي، و{n_task} لها مهمة مفتوحة.")

    if expiry is not None:
        buckets = {bucket.get("bucketName"): bucket for bucket in expiry.get("buckets", [])}
        critical_name = next((name for name in buckets if name and name.startswith("0-")), None)
        next_name = next((name for name in buckets if name and name.startswith("31-")), None)
        n_expired = b.ref("expiry.expiredBatches", expiry.get("expiredBatchesCount", 0), "batch", "expiry.summary")
        q_expired = b.ref("expiry.expiredQuantity", expiry.get("totalExpiredQuantity", 0), "unit", "expiry.summary")
        n_critical = b.ref("expiry.criticalBatches", expiry.get("criticalBatchesCount", 0), "batch", "expiry.summary")
        q_critical = b.ref("expiry.criticalQuantity", expiry.get("totalCriticalQuantity", 0), "unit", "expiry.summary")
        window = b.ref("expiry.criticalWindow", critical_name, tool="expiry.summary") if critical_name else ""
        window_ar = _days_ar(window) or "الحرجة"
        head_en.append(f"{n_critical} batches in the {window or 'critical'} expiry window")
        head_ar.append(f"{n_critical} تشغيلات تنتهي خلال {window_ar}")
        line_en = f"Expiry: {n_expired} batches expired ({q_expired} units), {n_critical} in the {window or 'critical'} window ({q_critical} units)"
        line_ar = f"الصلاحية: {n_expired} تشغيلات منتهية ({q_expired} وحدة)، و{n_critical} تنتهي خلال {window_ar} ({q_critical} وحدة)"
        if next_name:
            later = b.ref("expiry.nextBatches", buckets[next_name].get("batchCount", 0), "batch", "expiry.summary")
            later_window = b.ref("expiry.nextWindow", next_name, tool="expiry.summary")
            line_en += f", {later} in the {later_window} window"
            line_ar += f"، و{later} خلال {_days_ar(later_window)}"
        lines_en.append(line_en + ".")
        lines_ar.append(line_ar + ".")

    if exceptions is not None:
        items = exceptions.get("items", [])
        open_items = [e for e in items if e.get("status") not in CLOSED_EXCEPTION_STATUSES]
        n_ex = b.ref("exceptions.open", len(open_items), "exception", "exceptions.list")
        lines_en.append(f"Exceptions: {n_ex} open.")
        lines_ar.append(f"الاستثناءات: {n_ex} مفتوحة.")

    if kpis is not None and kpis.get("spaceUtilizationRate") is not None:
        space = b.ref("kpi.spaceUtilizationRate", kpis["spaceUtilizationRate"], "%", "kpi.summary")
        with_stock = b.ref("kpi.locationsWithStock", kpis.get("locationsWithStock"), "location", "kpi.summary")
        locations = b.ref("kpi.locations", kpis.get("locations"), "location", "kpi.summary")
        lines_en.append(f"Space: {space}% of this warehouse's active locations hold stock ({with_stock} of {locations}). The other KPIs are not calculated from data yet, so the brief does not state them.")
        lines_ar.append(f"المساحة: {space}% من مواقع هذا المستودع النشطة فيها مخزون ({with_stock} من {locations}). باقي المؤشرات لا تُحسب من البيانات بعد، فلا يذكرها الملخص.")

    if missing:
        # The card names the tools only: an HTTP status is a number no tool returned, so it goes to the job notes instead.
        names = ", ".join(tool for tool, _ in missing)
        lines_en.append(f"Not included (the tool was not available): {names}.")
        lines_ar.append(f"لم يُضمَّن (الأداة غير متاحة): {names}.")
        result["notes"].extend(f"{tool} was not available ({status})." for tool, status in missing)

    card = {
        "kind": "Brief",
        "title": _text(f"الملخص الصباحي، {day_text}", f"Morning brief, {day_text}"),
        "signal": _text("، ".join(head_ar) + "." if head_ar else "لا توجد بيانات.", ", ".join(head_en) + "." if head_en else "No data."),
        "why": _text("\n".join(lines_ar), "\n".join(lines_en)),
        "facts": b.facts,
        "entity": {"entityType": "Warehouse", "entityId": warehouse_id},
        "preparedBy": {"kind": "Agent", "name": "morning-brief"},
        "dedupeKey": f"brief:{warehouse_id}:{today.isoformat()}",
        "expiresAt": _next_midnight(today),
        "warehouseId": warehouse_id,
    }
    unbacked = b.check(*card["title"].values(), *card["signal"].values(), *card["why"].values())
    if unbacked:
        raise ValueError(f"morning brief states unbacked numbers: {unbacked}")
    await _post_cards(backend, token, [card], result)
    return result


JOBS = {"replenishment-scan": replenishment_scan, "morning-brief": morning_brief}
