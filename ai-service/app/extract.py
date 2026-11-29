"""Document and message reading for CP-3 Extract (docs/AI_HOOKUP.md, tasks20 T114 to T120).

No language model and no OCR yet: the reader takes the text of a .txt, .csv, .eml or text PDF and finds the fields
by their labels (Arabic and English) and the lines by a table header or by "quantity x code" phrases. Every value
carries a confidence and the words it came from. It never guesses a value it did not read: a field not found is
absent, and the backend leaves it null. Matching names to ids (supplier, customer, items) is done by the backend.
Photos need OCR (Phase 8, T121): they come back with no fields and a note.

Confidence, by how the value was found:
  0.95  read after its own label ("Supplier: …") or in a table column with a known header
  0.9   a whole line read from a table with a code and a quantity
  0.7   a date that could be day/month or month/day (read as day/month, the UAE order)
  0.6   a line from a free-text phrase ("120 x PF-LUM-001"), or a table line with a name but no code
  0.5   a line with only a quantity and a product name in free text
"""

from __future__ import annotations

import base64
import csv
import io
import re
from datetime import date
from typing import Any

ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")

TEXT_TYPES = ("text/plain", "text/csv", "message/rfc822", "application/csv")
MAX_TEXT = 200_000

# Labels per field. The value is what follows the label and a ':' (or '#', '-').
ASN_LABELS: dict[str, list[str]] = {
    "supplier": ["supplier", "supplier name", "vendor", "seller", "shipper", "from company", "المورد", "اسم المورد", "البائع"],
    "poReference": ["po", "po no", "po number", "po ref", "purchase order", "purchase order no", "order no", "أمر الشراء", "رقم أمر الشراء"],
    "shippingReference": ["invoice", "invoice no", "invoice number", "packing list no", "awb", "bill of lading", "b/l", "bl no", "delivery note", "فاتورة", "رقم الفاتورة", "فاتورة رقم", "بوليصة الشحن"],
    "expectedArrivalDate": ["eta", "expected arrival", "arrival date", "delivery date", "expected delivery", "تاريخ الوصول", "الوصول المتوقع", "تاريخ التسليم"],
    "carrierName": ["carrier", "forwarder", "transporter", "shipping line", "الناقل", "شركة الشحن"],
    "vehicleInfo": ["vehicle", "truck", "truck no", "container", "container no", "plate", "الشاحنة", "رقم الشاحنة", "الحاوية"],
}

SO_LABELS: dict[str, list[str]] = {
    "customer": ["customer", "customer name", "company", "client", "bill to", "العميل", "اسم العميل", "الشركة"],
    "customerCode": ["customer code", "customer no", "account", "account no", "كود العميل", "رقم العميل"],
    "externalReference": ["po", "po no", "po number", "our po", "order ref", "order reference", "ref", "reference", "رقم الطلب", "مرجع الطلب", "أمر الشراء"],
    "requestedDeliveryDate": ["delivery date", "deliver by", "needed by", "required by", "requested delivery", "تاريخ التسليم", "موعد التسليم", "التسليم"],
    "deliveryAddress": ["deliver to", "delivery address", "ship to", "address", "عنوان التسليم", "العنوان"],
}

COLUMNS: dict[str, list[str]] = {
    "sku": ["sku", "code", "item code", "product code", "item no", "part no", "article", "ref", "الكود", "كود الصنف", "رمز الصنف"],
    "gtin": ["ean", "ean13", "ean-13", "barcode", "gtin", "upc", "الباركود"],
    "description": ["description", "item", "product", "name", "item name", "product name", "الوصف", "الصنف", "اسم الصنف", "المنتج"],
    "quantity": ["qty", "quantity", "units", "pcs", "qty pcs", "الكمية", "العدد"],
    "uom": ["uom", "unit", "الوحدة"],
    "batch": ["batch", "lot", "batch no", "lot no", "batch/lot", "الباتش", "التشغيلة", "رقم الدفعة", "رقم التشغيلة"],
    "expiry": ["expiry", "exp", "expiry date", "exp date", "best before", "use by", "الصلاحية", "تاريخ الانتهاء", "تاريخ الصلاحية"],
}

TOTAL_WORDS = {"total", "sub total", "subtotal", "grand total", "الإجمالي", "المجموع", "الاجمالي"}

MONTHS = {m: i + 1 for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}

# A code ends where letters, digits and dashes end, so "AN-7781" is never read as code "AN-778" and quantity 1.
CODE = r"(?:[A-Z]{2,}[A-Z0-9]*(?:-[A-Z0-9]+)+|\d{8,14})(?![A-Za-z0-9-])"
UNIT_WORDS = r"(?:x|×|pcs|pc|pieces|units|unit|bottles|bottle|حبة|حبه|عبوة|قطعة|زجاجة)"


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s/\-]", " ", text.lower())).strip()


def _gtin_ok(digits: str) -> bool:
    if not digits.isdigit() or len(digits) not in (8, 12, 13, 14):
        return False
    total, weight = 0, 3
    for ch in reversed(digits[:-1]):
        total += int(ch) * weight
        weight = 1 if weight == 3 else 3
    return (10 - total % 10) % 10 == int(digits[-1])


def parse_date(raw: str) -> tuple[str | None, float]:
    """A date in the text as yyyy-MM-dd and how sure the reader is. Day/month first when both could be either."""
    s = raw.strip().translate(ARABIC_DIGITS)
    m = re.search(r"\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b", s)
    if m:
        y, mo, d = int(m[1]), int(m[2]), int(m[3])
        return _iso(y, mo, d), 0.95
    m = re.search(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b", s)
    if m:
        a, b, y = int(m[1]), int(m[2]), int(m[3])
        y = y + 2000 if y < 100 else y
        if a > 12:
            return _iso(y, b, a), 0.95
        if b > 12:
            return _iso(y, a, b), 0.9  # month/day written US style; no other reading is possible
        return _iso(y, b, a), 0.7 if a != b else 0.95
    m = re.search(r"\b(\d{1,2})[\s-]+([A-Za-z]{3})[A-Za-z]*[\s-]+(\d{4})\b", s)
    if m and m[2].lower() in MONTHS:
        return _iso(int(m[3]), MONTHS[m[2].lower()], int(m[1])), 0.95
    m = re.search(r"\b([A-Za-z]{3})[A-Za-z]*\s+(\d{1,2}),?\s+(\d{4})\b", s)
    if m and m[1].lower() in MONTHS:
        return _iso(int(m[3]), MONTHS[m[1].lower()], int(m[2])), 0.95
    m = re.search(r"\b(\d{1,2})[/-](\d{4})\b", s)  # expiry written MM/YYYY: the last day of that month
    if m and 1 <= int(m[1]) <= 12:
        y, mo = int(m[2]), int(m[1])
        nxt = date(y + (mo == 12), mo % 12 + 1, 1)
        return (nxt.fromordinal(nxt.toordinal() - 1)).isoformat(), 0.9
    return None, 0.0


def _iso(y: int, mo: int, d: int) -> str | None:
    try:
        return date(y, mo, d).isoformat()
    except ValueError:
        return None


def _number(raw: str) -> float | None:
    s = raw.translate(ARABIC_DIGITS).strip().replace(",", "")
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*[A-Za-z؀-ۿ]*", s)
    if not m:
        return None
    value = float(m[1])
    return value if value > 0 else None


def _field(name: str, value: Any, confidence: float, evidence: str) -> dict[str, Any]:
    return {"name": name, "value": value, "confidence": round(confidence, 2), "evidence": evidence.strip()[:200]}


def read_labels(lines: list[str], labels: dict[str, list[str]]) -> list[dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for line in lines:
        m = re.match(r"^\s*([^:#\n]{1,40}?)\s*[:#]\s*(.+?)\s*$", line)
        if not m:
            continue
        label, value = _norm(m[1]), m[2].strip()
        for name, options in labels.items():
            if name in found or label not in options:
                continue
            if name in ("expectedArrivalDate", "requestedDeliveryDate"):
                iso, confidence = parse_date(value)
                if iso:
                    found[name] = _field(name, iso, confidence, line)
            else:
                found[name] = _field(name, value, 0.95, line)
            break
    return list(found.values())


def _split(line: str, delimiter: str | None) -> list[str]:
    if delimiter == ",":
        return [c.strip() for c in next(csv.reader([line]))]
    if delimiter:
        return [c.strip() for c in line.strip().strip(delimiter).split(delimiter)]
    return [c.strip() for c in re.split(r"\s{2,}", line.strip())]


def _slice(row: str, starts: list[int]) -> list[str]:
    ends = starts[1:] + [len(row) + 1]
    return [row[a:b].strip() for a, b in zip(starts, ends)]


def _header(cells: list[str]) -> dict[int, str] | None:
    columns: dict[int, str] = {}
    for index, cell in enumerate(cells):
        label = _norm(cell)
        for name, options in COLUMNS.items():
            if label in options and name not in columns.values():
                columns[index] = name
                break
    has_item = any(v in ("sku", "gtin", "description") for v in columns.values())
    return columns if has_item and "quantity" in columns.values() else None


def read_table(lines: list[str]) -> list[dict[str, Any]]:
    """Lines under a table header (CSV, tab, pipe, semicolon or columns two spaces apart)."""
    result: list[dict[str, Any]] = []
    for start, line in enumerate(lines):
        for delimiter in (",", "\t", "|", ";", None):
            if delimiter and delimiter not in line:
                continue
            columns = _header(_split(line, delimiter))
            if not columns:
                continue
            # Columns aligned with spaces: cut each row where the header's columns start (a long code may leave one space).
            starts = [m.start() for m in re.finditer(r"\S+(?:\s\S+)*", line)] if not delimiter else []
            for row_text in lines[start + 1:]:
                if not row_text.strip() or re.fullmatch(r"[\s\-=|+]+", row_text):
                    if result:
                        break
                    continue
                cells = _split(row_text, delimiter) if delimiter else _slice(row_text, starts)
                if any(_norm(c) in TOTAL_WORDS for c in cells):
                    break  # a total line ends the table
                row = {name: cells[i] for i, name in columns.items() if i < len(cells) and cells[i]}
                line_ = _table_line(row, row_text, len(result))
                if line_ is None:
                    break  # the table ended (a total line or other text)
                result.append(line_)
            if result:
                return result
    return result


def _table_line(row: dict[str, str], evidence: str, index: int) -> dict[str, Any] | None:
    quantity = _number(row.get("quantity", ""))
    sku = row.get("sku", "").strip() or None
    gtin = re.sub(r"\D", "", row.get("gtin", "").translate(ARABIC_DIGITS)) or None
    description = row.get("description", "").strip() or None
    if quantity is None or not (sku or gtin or description):
        return None
    notes = []
    if gtin and not _gtin_ok(gtin):
        notes.append(f"barcode {gtin} has a wrong check digit; left out")
        gtin = None
    expiry, expiry_confidence = parse_date(row["expiry"]) if row.get("expiry") else (None, 0.0)
    confidence = 0.9 if (sku or gtin) else 0.6
    return {
        "index": index,
        "sku": sku,
        "gtin": gtin,
        "description": description,
        "quantity": quantity,
        "uom": row.get("uom") or None,
        "batch": row.get("batch") or None,
        "expiry": expiry,
        "confidence": round(min(confidence, expiry_confidence) if expiry else confidence, 2),
        "evidence": evidence.strip()[:200],
        "notes": notes,
    }


def read_phrases(lines: list[str]) -> list[dict[str, Any]]:
    """Order lines written as sentences: "120 x PF-LUM-001", "PF-LUM-001 - 24 pcs", "60 bottles of Crystal Lumen"."""
    patterns = [
        (re.compile(rf"(?P<qty>\d+(?:\.\d+)?)\s*{UNIT_WORDS}?\s*(?:of\s+)?(?P<code>{CODE})\b"), 0.6),
        (re.compile(rf"\b(?P<code>{CODE})\s*(?:[-:x×=]|qty|quantity)?\s*(?P<qty>\d+(?:\.\d+)?)\s*{UNIT_WORDS}?(?!\d)"), 0.6),
        (re.compile(rf"(?P<qty>\d+(?:\.\d+)?)\s*{UNIT_WORDS}\s+(?:of\s+)?(?P<desc>[A-Za-z؀-ۿ][^\n,.;:]{{2,60}})", re.I), 0.5),
    ]
    result: list[dict[str, Any]] = []
    labelled = {option for options in SO_LABELS.values() for option in options}
    for line in lines:
        text = line.translate(ARABIC_DIGITS)
        label = re.match(r"^\s*([^:#\n]{1,40}?)\s*[:#]", text)
        if label and _norm(label[1]) in labelled:
            continue
        for pattern, confidence in patterns:
            m = pattern.search(text)
            if not m:
                continue
            code = m.groupdict().get("code")
            quantity = _number(m["qty"])
            if quantity is None:
                continue
            gtin = code if code and code.isdigit() else None
            if gtin and not _gtin_ok(gtin):
                continue
            result.append({
                "index": len(result),
                "sku": code if code and not gtin else None,
                "gtin": gtin,
                "description": (m.groupdict().get("desc") or "").strip() or None,
                "quantity": quantity,
                "uom": None,
                "batch": None,
                "expiry": None,
                "confidence": confidence,
                "evidence": line.strip()[:200],
                "notes": [],
            })
            break
    return result


def email_sender(lines: list[str]) -> list[dict[str, Any]]:
    for line in lines[:20]:
        m = re.match(r"^\s*(?:from|من)\s*:\s*(?P<name>[^<\n]*?)\s*<?(?P<email>[\w.+-]+@[\w-]+(?:\.[\w-]+)+)>?\s*$", line, re.I)
        if m:
            fields = [_field("customerEmail", m["email"].lower(), 0.95, line)]
            if m["name"].strip().strip('"'):
                fields.append(_field("senderName", m["name"].strip().strip('"'), 0.95, line))
            return fields
    return []


def document_text(file_name: str | None, content_type: str | None, content_base64: str | None, text: str | None) -> tuple[str | None, str, list[str]]:
    """(text, source, notes). source is text, pdf-text, image or unsupported."""
    if text:
        return text[:MAX_TEXT], "text", []
    if not content_base64:
        return None, "unsupported", ["no content was sent"]
    data = base64.b64decode(content_base64)
    kind = (content_type or "").lower()
    name = (file_name or "").lower()
    if kind.startswith("image/") or name.endswith((".png", ".jpg", ".jpeg", ".webp")):
        return None, "image", ["photos need OCR, which is not built yet (Phase 8, T121): enter the fields by hand"]
    if kind == "application/pdf" or name.endswith(".pdf"):
        from pypdf import PdfReader  # imported here: only PDFs need it

        reader = PdfReader(io.BytesIO(data))
        pages = [page.extract_text() or "" for page in reader.pages[:20]]
        content = "\n".join(pages).strip()
        if not content:
            return None, "image", ["this PDF has no text layer (a scan): it needs OCR (Phase 8, T121)"]
        # pypdf keeps the column gaps of a table as runs of spaces; that is what read_table splits on.
        return content[:MAX_TEXT], "pdf-text", []
    if kind in TEXT_TYPES or kind.startswith("text/") or name.endswith((".txt", ".csv", ".eml", ".tsv")):
        return data.decode("utf-8-sig", errors="replace")[:MAX_TEXT], "text", []
    return None, "unsupported", [f"files of type {content_type or 'unknown'} cannot be read; use PDF, TXT, CSV or EML"]


def extract(kind: str, file_name: str | None, content_type: str | None, content_base64: str | None, text: str | None) -> dict[str, Any]:
    content, source, notes = document_text(file_name, content_type, content_base64, text)
    if content is None:
        return {"source": source, "fields": [], "lines": [], "confidence": 0.0, "notes": notes}
    lines = content.translate(ARABIC_DIGITS).replace("\r", "").split("\n")
    if kind == "asn":
        fields = read_labels(lines, ASN_LABELS)
        items = read_table(lines)
    else:
        fields = email_sender(lines) + read_labels(lines, SO_LABELS)
        items = read_table(lines) or read_phrases(lines)
    if not items:
        notes.append("no item lines were found")
    values = [f["confidence"] for f in fields] + [line["confidence"] for line in items]
    return {
        "source": source,
        "fields": fields,
        "lines": items,
        # The reader's own confidence: the lowest of what it read. The backend lowers it further for names it cannot match.
        "confidence": round(min(values), 2) if values and items else 0.0,
        "notes": notes,
    }
