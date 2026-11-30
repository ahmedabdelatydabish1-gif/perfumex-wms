"""Label OCR spike (tasks20 T215, T190): read GTIN, batch and expiry from a carton label photo.

Two readers, tried in order:
1. A barcode: OpenCV's barcode detector (EAN-13, UPC; GS1 DataMatrix is not decoded by OpenCV) gives the GTIN.
2. Text: Tesseract through pytesseract, only when it is installed (it is not pinned yet: the spike decides whether to add it).
   The text is parsed as GS1 element strings (app/gs1.py), plus "LOT/BATCH" and "EXP" words as a fallback.
Every value comes back with where it came from; a value that was not read is None. Nothing is guessed.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import cv2

from . import gs1


def _barcode(image) -> str | None:
    try:
        detector = cv2.barcode.BarcodeDetector()
    except AttributeError:
        return None
    ok, decoded, _types, _points = detector.detectAndDecodeWithType(image) if hasattr(detector, "detectAndDecodeWithType") else (False, [], [], None)
    if not ok:
        result = detector.detectAndDecode(image)
        decoded = result[0] if isinstance(result, tuple) else result
        decoded = [decoded] if isinstance(decoded, str) else decoded
    for value in decoded or []:
        if value and value.isdigit() and gs1.gtin_valid(value):
            return value.zfill(14)
    return None


def _text(image) -> tuple[str | None, str]:
    try:
        import pytesseract  # optional: not in requirements until the spike chooses it
    except ImportError:
        return None, "tesseract not installed"
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
    try:
        return pytesseract.image_to_string(gray), "tesseract"
    except Exception as error:  # the binary may be missing even when the package is there
        return None, f"tesseract failed: {type(error).__name__}"


_EXP = re.compile(r"\b(?:EXP|EXPIRY|USE BY|BB)\W*(\d{2})[./-](\d{2})[./-](\d{2,4})", re.I)
_LOT = re.compile(r"\b(?:LOT|BATCH|B/N|L)\W*([A-Z0-9][A-Z0-9-]{2,19})", re.I)


def read_label(path: Path) -> dict[str, Any]:
    image = cv2.imread(str(path))
    if image is None:
        raise ValueError("The image cannot be read.")
    result: dict[str, Any] = {"gtin": None, "batch": None, "expiry": None, "sources": {}, "notes": []}
    code = _barcode(image)
    if code:
        result["gtin"] = code
        result["sources"]["gtin"] = "barcode"
    text, reader = _text(image)
    result["notes"].append(f"text reader: {reader}")
    if text:
        parsed = gs1.parse(text.replace(" ", "") if "(" in text else text)
        for field in ("gtin", "batch", "expiry"):
            if result[field] is None and parsed.get(field):
                result[field] = parsed[field]
                result["sources"][field] = "gs1-text"
        if result["batch"] is None and (m := _LOT.search(text)):
            result["batch"], result["sources"]["batch"] = m.group(1).upper(), "text"
        if result["expiry"] is None and (m := _EXP.search(text)):
            dd, mm, yy = m.groups()
            year = yy if len(yy) == 4 else "20" + yy
            result["expiry"], result["sources"]["expiry"] = f"{year}-{mm}-{dd}", "text"
    return result
