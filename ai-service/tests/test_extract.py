"""tasks20 T114 to T120: reading a packing list or invoice (ASN) and a customer message (sales order) into fields with a
confidence; nothing is guessed. The backend matches the names to ids (Backend tests: AiExtractTests)."""

from __future__ import annotations

import base64

import pytest
from fastapi.testclient import TestClient

from app import extract as ex
from app.config import Settings
from app.main import create_app

KEY = "test-service-key"
HEADERS = {"X-Service-Key": KEY}

PACKING_LIST_CSV = """PACKING LIST
Supplier: Al Haramain Perfumes LLC
PO No: PO-2026-0412
Invoice No: INV-88213
ETA: 2026-12-03
Carrier: Aramex Freight
Truck No: DXB-T-4471

SKU,EAN,Description,Qty,Batch,Expiry
PF-LUM-001,6291693665131,Crystal Lumen 100ml,240,LUM-2611A,2029-10-31
PF-LUM-002,6291693665148,Crystal Lumen 50ml,120,LUM-2611B,31/10/2029
,6291693665149,Unknown tester,12,T-1,
TOTAL,,,372,,
"""

INVOICE_COLUMNS = """فاتورة رقم: INV-5521
المورد: مصنع العطور الملكي
تاريخ الوصول: 05/12/2026

Item Code    Item Name              Quantity    Lot No      Expiry Date
PF-MNO-002   Monaco Noir 100 ml     60          MN-77       06/2028
OIL-SAND-001 Sandal Oil 1 L         15          SD-01       2030-01-15
"""

CUSTOMER_EMAIL = """From: Sara Haddad <orders@alnoor-trading.ae>
Subject: New order

Hello, please prepare the following for Al Noor Trading:
120 x PF-LUM-001
PF-MNO-002 - 24 pcs
60 bottles of Crystal Lumen 50ml
PO: AN-7781
Deliver by: 10 Dec 2026
Thanks
"""


def _by_name(fields: list[dict]) -> dict[str, dict]:
    return {f["name"]: f for f in fields}


def test_packing_list_csv_gives_the_header_fields_and_the_lines() -> None:
    result = ex.extract("asn", "pl.csv", "text/csv", base64.b64encode(PACKING_LIST_CSV.encode()).decode(), None)
    fields = _by_name(result["fields"])
    assert fields["supplier"]["value"] == "Al Haramain Perfumes LLC"
    assert fields["poReference"]["value"] == "PO-2026-0412"
    assert fields["shippingReference"]["value"] == "INV-88213"
    assert fields["expectedArrivalDate"]["value"] == "2026-12-03"
    assert fields["carrierName"]["value"] == "Aramex Freight"
    assert fields["vehicleInfo"]["value"] == "DXB-T-4471"
    lines = result["lines"]
    assert [(l["sku"], l["gtin"], l["quantity"], l["batch"], l["expiry"]) for l in lines[:2]] == [
        ("PF-LUM-001", "6291693665131", 240, "LUM-2611A", "2029-10-31"),
        ("PF-LUM-002", "6291693665148", 120, "LUM-2611B", "2029-10-31"),
    ]
    # A barcode with a wrong check digit is left out, not trusted; the TOTAL line ends the table.
    assert lines[2]["gtin"] is None and lines[2]["notes"]
    assert len(lines) == 3
    assert all(l["evidence"] for l in lines)


def test_columns_two_spaces_apart_and_arabic_labels() -> None:
    result = ex.extract("asn", None, None, None, INVOICE_COLUMNS)
    fields = _by_name(result["fields"])
    assert fields["supplier"]["value"] == "مصنع العطور الملكي"
    assert fields["shippingReference"]["value"] == "INV-5521"
    # 05/12/2026 could be 5 December or 12 May: read day first (UAE) and marked unsure.
    assert fields["expectedArrivalDate"]["value"] == "2026-12-05"
    assert fields["expectedArrivalDate"]["confidence"] < 0.8
    assert [(l["sku"], l["quantity"], l["batch"], l["expiry"]) for l in result["lines"]] == [
        ("PF-MNO-002", 60, "MN-77", "2028-06-30"),  # MM/YYYY: the last day of the month
        ("OIL-SAND-001", 15, "SD-01", "2030-01-15"),
    ]
    assert result["confidence"] < 0.8  # the unsure date pulls the whole draft below 0.8


def test_customer_message_gives_sender_reference_date_and_lines() -> None:
    result = ex.extract("sales-order", None, None, None, CUSTOMER_EMAIL)
    fields = _by_name(result["fields"])
    assert fields["customerEmail"]["value"] == "orders@alnoor-trading.ae"
    assert fields["externalReference"]["value"] == "AN-7781"
    assert fields["requestedDeliveryDate"]["value"] == "2026-12-10"
    assert [(l["sku"], l["description"], l["quantity"]) for l in result["lines"]] == [
        ("PF-LUM-001", None, 120),
        ("PF-MNO-002", None, 24),
        (None, "Crystal Lumen 50ml", 60),
    ]
    assert "customer" not in fields  # no "Customer:" label: the company name in the sentence is not guessed


def test_arabic_digits_and_arabic_message() -> None:
    result = ex.extract("sales-order", None, None, None, "العميل: مؤسسة الندى\n١٢٠ حبة PF-LUM-001\nرقم الطلب: ND-12")
    fields = _by_name(result["fields"])
    assert fields["customer"]["value"] == "مؤسسة الندى"
    assert fields["externalReference"]["value"] == "ND-12"
    assert result["lines"][0]["sku"] == "PF-LUM-001" and result["lines"][0]["quantity"] == 120


def _pdf(lines: list[str]) -> bytes:
    """A one-page PDF with a text layer (Helvetica), built by hand so the test needs no PDF writer."""
    stream = "BT /F1 10 Tf 40 800 Td 14 TL " + " ".join(f"({l}) Tj T*" for l in lines) + " ET"
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = "%PDF-1.4\n", []
    for i, body in enumerate(objects, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{body}\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n" + "".join(f"{o:010d} 00000 n \n" for o in offsets)
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return out.encode("latin-1")


def test_text_pdf_is_read() -> None:
    pdf = _pdf(["Supplier: Royal Oud Co", "PO No: PO-9", "SKU,Qty,Batch", "PF-LUM-001,48,B-1"])
    result = ex.extract("asn", "invoice.pdf", "application/pdf", base64.b64encode(pdf).decode(), None)
    assert result["source"] == "pdf-text"
    assert _by_name(result["fields"])["supplier"]["value"] == "Royal Oud Co"
    assert result["lines"][0]["sku"] == "PF-LUM-001" and result["lines"][0]["quantity"] == 48


def test_photo_is_not_read_without_ocr() -> None:
    result = ex.extract("asn", "label.jpg", "image/jpeg", base64.b64encode(b"\xff\xd8\xff").decode(), None)
    assert result["source"] == "image"
    assert result["fields"] == [] and result["lines"] == [] and result["confidence"] == 0.0
    assert "OCR" in result["notes"][0]


def test_a_document_without_lines_has_zero_confidence() -> None:
    result = ex.extract("asn", None, None, None, "Supplier: Someone")
    assert result["confidence"] == 0.0
    assert "no item lines were found" in result["notes"]


@pytest.mark.parametrize("raw,expected", [("2027-06-30", "2027-06-30"), ("30/06/2027", "2027-06-30"), ("30 Jun 2027", "2027-06-30"),
                                          ("June 30, 2027", "2027-06-30"), ("31/02/2027", None), ("soon", None)])
def test_dates(raw: str, expected: str | None) -> None:
    assert ex.parse_date(raw)[0] == expected


def real_client() -> TestClient:
    settings = Settings(backend_mode="real", backend_url="http://backend.invalid", service_key=KEY, llm_provider="none",
                        service_account_id="svc-ai", request_timeout_seconds=5)
    return TestClient(create_app(settings))


def test_extract_endpoint_in_real_mode() -> None:
    client = real_client()
    body = client.post("/extract/sales-order", json={"text": CUSTOMER_EMAIL}, headers=HEADERS).json()
    assert body["mode"] == "real" and body["kind"] == "sales-order"
    assert len(body["lines"]) == 3
    assert client.post("/extract/coa", json={"text": "x"}, headers=HEADERS).status_code == 422
    assert client.post("/extract/asn", json={"documentId": "d"}, headers=HEADERS).status_code == 422
    assert client.post("/extract/asn", json={"text": "x"}).status_code == 401
