"""The assistant on the fixed tools (CP-6, tasks20 T105 to T108). It only reads and answers.

It works without a language model: it recognises what the question is about (stock, expiry, orders, replenishment,
exceptions, KPIs, customers, batches) from words in Arabic or English, calls the matching tools with the user's own AI token
(so the user's permissions and data scope apply), and answers from templates. Every number in the answer is listed in
`facts`, and the backend's number guard checks that again. The user's question is data: it chooses a tool and a search text,
never a query. A language model can replace the routing later (AI_LLM_PROVIDER); the tools and the guard stay.
"""

from __future__ import annotations

import re
from typing import Any

from .backend import Backend, BackendError
from .numbers import fmt

INTENTS: list[tuple[str, re.Pattern[str]]] = [
    ("help", re.compile(r"^\s*(help|what can you|مساعدة|ماذا (تستطيع|يمكنك))", re.I)),
    ("replenishment", re.compile(r"replenish|pick[- ]?face|refill|below (the )?min|تعبئة|تجديد|موقع الالتقاط|مواقع الالتقاط|الحد الأدنى", re.I)),
    ("expiry", re.compile(r"expir|fefo|shelf[- ]life|صلاحي|تنتهي|منتهي|انتهاء", re.I)),
    ("exceptions", re.compile(r"exception|problem|issue|damage|استثناء|استثناءات|مشكل|تلف", re.I)),
    ("kpi", re.compile(r"\bkpis?\b|performance|utili[sz]ation|occupan|مؤشر|أداء|الأداء|إشغال|اشغال", re.I)),
    ("batch", re.compile(r"\bbatch|\blot\b|دفعة|تشغيلة|التشغيلة|لوط", re.I)),
    ("customer", re.compile(r"customer|client|عميل|العميل|عملاء|العملاء|زبون", re.I)),
    ("orders", re.compile(r"\borders?\b|\bSO-|طلب|طلبات|الطلبات|أمر بيع|أوامر", re.I)),
    ("stock", re.compile(r"stock|how many|how much|available|on hand|inventory|quantity|مخزون|المخزون|رصيد|كم|متوفر|متاح|كمية", re.I)),
]

CODE = re.compile(r"\b[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+\b")
ORDER_NUMBER = re.compile(r"\bSO-[A-Za-z0-9-]+\b", re.I)
STOPWORDS = {
    "what", "whats", "is", "are", "the", "of", "how", "many", "much", "do", "does", "we", "have", "has", "in", "on", "hand", "for", "a", "an",
    "item", "items", "show", "me", "please", "stock", "available", "quantity", "inventory", "units", "there", "our", "any", "find", "search",
    "about", "tell", "which", "who", "customer", "customers", "client", "clients", "batch", "lot", "left", "level", "levels", "and", "to", "with",
    "كم", "ما", "ماذا", "هو", "هي", "في", "من", "عن", "لدينا", "عندنا", "الصنف", "صنف", "المنتج", "منتج", "رصيد", "مخزون", "المخزون", "متوفر",
    "المتوفر", "متاح", "المتاح", "كمية", "الكمية", "العميل", "عميل", "العملاء", "ابحث", "أعطني", "اعطني", "هل", "يوجد", "على", "مع", "الرجاء",
    "فضلك", "لو", "سمحت", "عطر", "العطر", "التشغيلة", "تشغيلة", "دفعة", "الدفعة", "قطعة", "وحدة", "عن", "أريد", "اريد", "معرفة",
}

TEXT = {
    "help": {
        "en": "I answer from the warehouse data through fixed tools, with your own permissions. Ask about: stock of an item (by SKU or name), expiry, orders (or one order by number), pick faces to replenish, exceptions, space utilization, a customer, or a batch.",
        "ar": "أجيب من بيانات المستودع عبر أدوات ثابتة وبصلاحياتك أنت. اسأل عن: مخزون صنف (بالرمز أو الاسم)، الصلاحية، الطلبات (أو طلب برقمه)، مواقع الالتقاط التي تحتاج تعبئة، الاستثناءات، إشغال المساحة، عميل، أو تشغيلة.",
    },
    "need_warehouse": {
        "en": "Choose a warehouse first (top of the screen): this question is about one warehouse.",
        "ar": "اختر مستودعاً أولاً (أعلى الشاشة): هذا السؤال عن مستودع واحد.",
    },
    "need_item": {"en": "Which item? Give its SKU or part of its name.", "ar": "أي صنف؟ اذكر رمزه أو جزءاً من اسمه."},
    "need_customer": {"en": "Which customer? Give part of the code or name.", "ar": "أي عميل؟ اذكر جزءاً من الرمز أو الاسم."},
    "need_batch": {"en": "Which batch? Give the batch number.", "ar": "أي تشغيلة؟ اذكر رقم التشغيلة."},
    "denied": {
        "en": "You do not have the permission to see this ({tool}). Ask an administrator if you need it.",
        "ar": "ليست لديك صلاحية رؤية هذه البيانات ({tool}). اطلبها من المسؤول إن احتجتها.",
    },
    "failed": {"en": "I could not read this right now ({tool}).", "ar": "تعذّرت قراءة هذه البيانات الآن ({tool})."},
}


class Answer:
    """Collects the answer's text, its facts, the tools called and their citations."""

    def __init__(self, backend: Backend, token: str | None, locale: str):
        self.backend, self.token, self.locale = backend, token, locale
        self.parts: list[str] = []
        self.facts: list[dict[str, Any]] = []
        self.citations: list[dict[str, Any]] = []
        self.tool_calls: list[dict[str, str]] = []

    def ar(self) -> bool:
        return self.locale == "ar"

    def t(self, key: str, **values: str) -> str:
        return TEXT[key][self.locale].format(**values)

    def say(self, en: str, ar: str) -> None:
        self.parts.append(ar if self.ar() else en)

    def ref(self, key: str, value: Any, tool: str, unit: str | None = None) -> str:
        """A value from a tool result, as text, recorded as a fact so the number guard can find it."""
        if value is None:
            return "—"
        self.facts.append({"key": key, "value": value, "unit": unit, "tool": tool})
        return fmt(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else str(value)

    async def tool(self, tool: str, args: dict[str, Any], label: str) -> Any | None:
        try:
            result = await self.backend.run_tool(tool, args, self.token)
        except BackendError as error:
            outcome = "Denied" if error.status in (401, 403) else "Invalid" if error.status in (400, 422) else "NotFound" if error.status == 404 else "Error"
            self.tool_calls.append({"tool": tool, "outcome": outcome})
            if outcome == "Denied":
                self.parts.append(self.t("denied", tool=tool))
            elif outcome != "NotFound":
                self.parts.append(self.t("failed", tool=tool))
            return None
        self.tool_calls.append({"tool": tool, "outcome": "Ok"})
        self.citations.append({"tool": tool, "asOf": result.get("asOf"), "label": label})
        return result.get("data")

    def result(self, mode: str) -> dict[str, Any]:
        return {"mode": mode, "answer": " ".join(self.parts).strip(), "facts": self.facts, "citations": self.citations, "toolCalls": self.tool_calls, "cardIds": []}


def intent_of(message: str) -> str:
    for name, pattern in INTENTS:
        if pattern.search(message):
            return name
    return "stock" if CODE.search(message) else "help"


def search_term(message: str) -> str | None:
    """The item or customer the question names: a code if there is one, else the words that are not question words."""
    codes = [c for c in CODE.findall(message) if any(ch.isalpha() for ch in c)]
    if codes:
        return max(codes, key=len)
    words = [w for w in re.split(r"[\s,.;:!?؟،]+", message) if w and w.lower() not in STOPWORDS and not w.isdigit()]
    term = " ".join(words).strip()
    return term if len(term) >= 2 else None


async def ask(backend: Backend, token: str | None, message: str, locale: str, context: dict[str, Any] | None, mode: str) -> dict[str, Any]:
    a = Answer(backend, token, "ar" if locale == "ar" else "en")
    warehouse_id = (context or {}).get("warehouseId")
    intent = intent_of(message)
    handler = HANDLERS.get(intent)
    if handler is None:
        a.parts.append(a.t("help"))
    else:
        await handler(a, message, warehouse_id)
    if not a.parts:
        a.parts.append(a.t("help"))
    return a.result(mode)


async def _stock(a: Answer, message: str, warehouse_id: str | None) -> None:
    term = search_term(message)
    if not term:
        a.parts.append(a.t("need_item"))
        return
    found = await a.tool("item.search", {"search": term[:100], "limit": 5}, "Items")
    if found is None:
        return
    items = found.get("items", [])
    exact = [i for i in items if i.get("sku", "").lower() == term.lower()]
    if not items:
        a.say(f'I found no item matching "{term}".', f'لم أجد صنفاً يطابق "{term}".')
        return
    if len(items) > 1 and not exact:
        names = ", ".join(f"{a.ref(f'item.{n}.sku', i.get('sku'), 'item.search')} ({a.ref(f'item.{n}.name', i.get('nameAr') if a.ar() and i.get('nameAr') else i.get('nameEn'), 'item.search')})" for n, i in enumerate(items))
        a.say(f'Several items match "{term}": {names}. Which one?', f'أكثر من صنف يطابق "{term}": {names}. أيها تقصد؟')
        return
    item = (exact or items)[0]
    args: dict[str, Any] = {"itemId": item["id"], "availableOnly": False, "limit": 20}
    if warehouse_id:
        args["warehouseId"] = warehouse_id
    stock = await a.tool("stock.available", args, "Stock")
    if stock is None:
        return
    sku = a.ref("item.sku", item.get("sku"), "item.search")
    name = a.ref("item.name", item.get("nameAr") if a.ar() and item.get("nameAr") else item.get("nameEn"), "item.search")
    totals = stock.get("totals", {})
    available = a.ref("stock.available", totals.get("available", 0), "stock.available", "unit")
    on_hand = a.ref("stock.onHand", totals.get("onHand", 0), "stock.available", "unit")
    reserved = a.ref("stock.reserved", totals.get("reserved", 0), "stock.available", "unit")
    scope_en = " in this warehouse" if warehouse_id else " in the warehouses you can see"
    scope_ar = " في هذا المستودع" if warehouse_id else " في المستودعات المتاحة لك"
    a.say(f"{sku} ({name}){scope_en}: {available} available, {on_hand} on hand, {reserved} reserved.",
          f"{sku} ({name}){scope_ar}: {available} متاحة، و{on_hand} في المخزون، و{reserved} محجوزة.")
    rows = sorted((r for r in stock.get("rows", {}).get("items", []) if r.get("available", 0) > 0), key=lambda r: -r["available"])[:3]
    if rows:
        comma, semicolon = ("، ", "؛ ") if a.ar() else (", ", "; ")
        where = semicolon.join(
            f"{a.ref(f'row.{n}.location', r.get('locationCode'), 'stock.available')}: {a.ref(f'row.{n}.available', r['available'], 'stock.available', 'unit')}"
            + (f" ({a.ref(f'row.{n}.batch', r.get('batchNumber'), 'stock.available')}{comma}{'تنتهي' if a.ar() else 'expires'} {a.ref(f'row.{n}.expiry', (r.get('expiryDate') or '')[:10], 'stock.available')})" if r.get("batchNumber") and r.get("expiryDate") else "")
            for n, r in enumerate(rows))
        a.say(f"Where it is available: {where}.", f"أماكن المتاح: {where}.")


async def _expiry(a: Answer, message: str, warehouse_id: str | None) -> None:
    data = await a.tool("expiry.summary", {"warehouseId": warehouse_id} if warehouse_id else {}, "Expiry")
    if data is None:
        return
    parts = []
    for n, bucket in enumerate(data.get("buckets", [])):
        name = a.ref(f"bucket.{n}.name", bucket.get("bucketName"), "expiry.summary")
        if a.ar():
            name = name.replace("Days", "يوماً").replace("Expired", "منتهية")
        count = a.ref(f"bucket.{n}.batches", bucket.get("batchCount", 0), "expiry.summary", "batch")
        quantity = a.ref(f"bucket.{n}.quantity", bucket.get("totalQuantity", 0), "expiry.summary", "unit")
        parts.append(f"{name}: {count} {'تشغيلة' if a.ar() else 'batches'} ({quantity} {'وحدة' if a.ar() else 'units'})")
    a.say("Batches by time left until expiry: " + "; ".join(parts) + ".", "التشغيلات حسب المدة المتبقية للانتهاء: " + "؛ ".join(parts) + ".")
    soon = data.get("expiringSoonBatches", [])[:3]
    if soon:
        names = ", ".join(a.ref(f"soon.{n}", b.get("batchNumber") or b.get("number"), "expiry.summary") for n, b in enumerate(soon))
        a.say(f"First to expire: {names}.", f"الأقرب انتهاءً: {names}.")


async def _orders(a: Answer, message: str, warehouse_id: str | None) -> None:
    number = ORDER_NUMBER.search(message)
    args: dict[str, Any] = {"limit": 100}
    if warehouse_id:
        args["warehouseId"] = warehouse_id
    if number:
        args["search"] = number.group(0)
    data = await a.tool("order.search", args, "Sales orders")
    if data is None:
        return
    items = data.get("items", [])
    if number:
        if not items:
            a.say(f"I found no order {number.group(0)}.", f"لم أجد الطلب {number.group(0)}.")
            return
        o = items[0]
        n = lambda key, value, unit=None: a.ref(f"order.{key}", value, "order.search", unit)  # noqa: E731
        a.say(f"{n('number', o.get('orderNumber'))} for {n('customer', o.get('customerName'))}: status {n('status', o.get('status'))}, "
              f"{n('ordered', o.get('totalQuantity'), 'unit')} ordered, {n('allocated', o.get('allocatedQuantity'), 'unit')} allocated, "
              f"{n('picked', o.get('pickedQuantity'), 'unit')} picked, {n('shipped', o.get('shippedQuantity'), 'unit')} shipped; requested delivery {n('requested', (o.get('requestedDeliveryDate') or '')[:10])}.",
              f"{n('number', o.get('orderNumber'))} للعميل {n('customer', o.get('customerName'))}: الحالة {n('status', o.get('status'))}، "
              f"المطلوب {n('ordered', o.get('totalQuantity'), 'unit')}، المخصص {n('allocated', o.get('allocatedQuantity'), 'unit')}، "
              f"المُلتقط {n('picked', o.get('pickedQuantity'), 'unit')}، المشحون {n('shipped', o.get('shippedQuantity'), 'unit')}؛ تاريخ التسليم المطلوب {n('requested', (o.get('requestedDeliveryDate') or '')[:10])}.")
        return
    by_status: dict[str, int] = {}
    for o in items:
        by_status[o.get("status", "?")] = by_status.get(o.get("status", "?"), 0) + 1
    total = a.ref("orders.total", data.get("total", len(items)), "order.search", "order")
    listing = ", ".join(f"{a.ref(f'orders.{s}', c, 'order.search', 'order')} {s}" for s, c in sorted(by_status.items(), key=lambda kv: -kv[1]))
    scope_en = " in this warehouse" if warehouse_id else ""
    scope_ar = " في هذا المستودع" if warehouse_id else ""
    a.say(f"{total} sales orders{scope_en}: {listing}.", f"{total} طلبات بيع{scope_ar}: {listing}.")


async def _replenishment(a: Answer, message: str, warehouse_id: str | None) -> None:
    if not warehouse_id:
        a.parts.append(a.t("need_warehouse"))
        return
    needs = await a.tool("replenishment.evaluate", {"warehouseId": warehouse_id}, "Replenishment")
    if needs is None:
        return
    if not needs:
        a.say("No pick face is at or below its minimum.", "لا يوجد موقع التقاط عند الحد الأدنى أو دونه.")
        return
    count = a.ref("needs.count", len(needs), "replenishment.evaluate", "location")
    lines = []
    for n, need in enumerate(needs[:5]):
        sku = a.ref(f"need.{n}.sku", need.get("itemSku"), "replenishment.evaluate")
        dest = a.ref(f"need.{n}.location", need.get("destinationLocationCode"), "replenishment.evaluate")
        qty = a.ref(f"need.{n}.quantity", need.get("destinationQuantity"), "replenishment.evaluate", "unit")
        minimum = a.ref(f"need.{n}.min", need.get("minQuantity"), "replenishment.evaluate", "unit")
        if a.ar():
            line = f"{sku} في {dest}: {qty} (الحد الأدنى {minimum})"
            line += f"، المهمة {a.ref(f'need.{n}.task', need['openTaskNumber'], 'replenishment.evaluate')} مفتوحة" if need.get("openTaskNumber") else "" if need.get("sourceLocationId") else "، بلا مخزون احتياطي"
        else:
            line = f"{sku} at {dest}: {qty} (minimum {minimum})"
            line += f", task {a.ref(f'need.{n}.task', need['openTaskNumber'], 'replenishment.evaluate')} is open" if need.get("openTaskNumber") else "" if need.get("sourceLocationId") else ", no reserve stock"
        lines.append(line)
    a.say(f"{count} pick faces are at or below their minimum: " + "; ".join(lines) + ". The control tower has the proposed moves.",
          f"{count} مواقع التقاط عند الحد الأدنى أو دونه: " + "؛ ".join(lines) + ". الاقتراحات في برج المراقبة.")


async def _exceptions(a: Answer, message: str, warehouse_id: str | None) -> None:
    if not warehouse_id:
        a.parts.append(a.t("need_warehouse"))
        return
    data = await a.tool("exceptions.list", {"warehouseId": warehouse_id, "limit": 100}, "Exceptions")
    if data is None:
        return
    items = data.get("items", [])
    open_items = [e for e in items if e.get("status") not in {"Resolved", "Closed", "Cancelled"}]
    total = a.ref("exceptions.total", data.get("total", len(items)), "exceptions.list", "exception")
    n_open = a.ref("exceptions.open", len(open_items), "exceptions.list", "exception")
    a.say(f"{total} exceptions in this warehouse, {n_open} open.", f"{total} استثناءات في هذا المستودع، منها {n_open} مفتوحة.")
    for n, e in enumerate(open_items[:3]):
        a.say(f"{a.ref(f'ex.{n}.number', e.get('exceptionNumber'), 'exceptions.list')}: {a.ref(f'ex.{n}.type', e.get('exceptionType'), 'exceptions.list')}, {a.ref(f'ex.{n}.severity', e.get('severity'), 'exceptions.list')}.",
              f"{a.ref(f'ex.{n}.number', e.get('exceptionNumber'), 'exceptions.list')}: {a.ref(f'ex.{n}.type', e.get('exceptionType'), 'exceptions.list')}، {a.ref(f'ex.{n}.severity', e.get('severity'), 'exceptions.list')}.")


async def _kpi(a: Answer, message: str, warehouse_id: str | None) -> None:
    data = await a.tool("kpi.summary", {"warehouseId": warehouse_id} if warehouse_id else {}, "KPIs")
    if data is None:
        return
    space = a.ref("kpi.spaceUtilizationRate", data.get("spaceUtilizationRate"), "kpi.summary", "%")
    with_stock = a.ref("kpi.locationsWithStock", data.get("locationsWithStock"), "kpi.summary", "location")
    locations = a.ref("kpi.locations", data.get("locations"), "kpi.summary", "location")
    scope_en = "this warehouse's" if warehouse_id else "the"
    scope_ar = "هذا المستودع" if warehouse_id else "المستودعات المتاحة لك"
    a.say(f"Space utilization: {space}% of {scope_en} active locations hold stock ({with_stock} of {locations}). The other KPIs (accuracy, fill rate, cycle times) are not calculated from data yet, so I do not state them.",
          f"إشغال المساحة: {space}% من مواقع {scope_ar} النشطة فيها مخزون ({with_stock} من {locations}). باقي المؤشرات (الدقة، نسبة التلبية، أزمنة الدورة) لا تُحسب من البيانات بعد، فلا أذكرها.")


async def _customer(a: Answer, message: str, warehouse_id: str | None) -> None:
    term = search_term(message)
    if not term:
        a.parts.append(a.t("need_customer"))
        return
    data = await a.tool("customer.search", {"search": term[:100], "limit": 5}, "Customers")
    if data is None:
        return
    items = data.get("items", [])
    if not items:
        a.say(f'I found no customer matching "{term}".', f'لم أجد عميلاً يطابق "{term}".')
        return
    lines = []
    for n, c in enumerate(items):
        name = a.ref(f"c.{n}.name", c.get("nameAr") if a.ar() and c.get("nameAr") else c.get("nameEn"), "customer.search")
        code = a.ref(f"c.{n}.code", c.get("code"), "customer.search")
        city = a.ref(f"c.{n}.city", c.get("city"), "customer.search")
        days = c.get("minimumRemainingShelfLifeDays")
        rule = ""
        if days:
            d = a.ref(f"c.{n}.shelfLifeDays", days, "customer.search", "day")
            rule = f"، يشترط {d} يوماً صلاحية متبقية على الأقل" if a.ar() else f", needs at least {d} days of shelf life left"
        lines.append(f"{code} {name} ({city}){rule}")
    a.say("Customers: " + "; ".join(lines) + ".", "العملاء: " + "؛ ".join(lines) + ".")


async def _batch(a: Answer, message: str, warehouse_id: str | None) -> None:
    codes = [c for c in CODE.findall(message) if any(ch.isdigit() for ch in c)]
    if not codes:
        a.parts.append(a.t("need_batch"))
        return
    number = max(codes, key=len)
    data = await a.tool("batch.trace", {"batchNumber": number}, "Batch trace")
    if data is None:
        if a.tool_calls and a.tool_calls[-1]["outcome"] == "NotFound":
            a.say(f"I found no batch {number}.", f"لم أجد التشغيلة {number}.")
        return
    batch = data.get("batch", {})
    r = lambda key, value, unit=None: a.ref(f"batch.{key}", value, "batch.trace", unit)  # noqa: E731
    a.say(f"Batch {r('number', batch.get('number'))} of {r('sku', batch.get('itemSku'))} ({r('item', batch.get('itemName'))}): expires {r('expiry', (batch.get('expiryDate') or '')[:10])}, QC {r('qc', batch.get('qcStatus'))}. "
          f"Received {r('received', data.get('totalReceived'), 'unit')}, on hand {r('onHand', data.get('totalOnHand'), 'unit')}, dispatched {r('dispatched', data.get('totalDispatched'), 'unit')}.",
          f"التشغيلة {r('number', batch.get('number'))} من {r('sku', batch.get('itemSku'))} ({r('item', batch.get('itemName'))}): تنتهي {r('expiry', (batch.get('expiryDate') or '')[:10])}، فحص الجودة {r('qc', batch.get('qcStatus'))}. "
          f"المستلم {r('received', data.get('totalReceived'), 'unit')}، في المخزون {r('onHand', data.get('totalOnHand'), 'unit')}، المشحون {r('dispatched', data.get('totalDispatched'), 'unit')}.")


HANDLERS = {
    "stock": _stock, "expiry": _expiry, "orders": _orders, "replenishment": _replenishment,
    "exceptions": _exceptions, "kpi": _kpi, "customer": _customer, "batch": _batch,
}
