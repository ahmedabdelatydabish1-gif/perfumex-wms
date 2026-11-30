"""GS1 element strings read from label text (tasks20 T190, T215): GTIN (01), batch (10), expiry (17), best before (15), serial (21).

Accepts the human-readable form "(01)06291234567893(17)271231(10)B-42" and the raw form with FNC1/GS separators. Pure parsing:
it never guesses a missing value, and a GTIN with a wrong check digit is reported as invalid, not corrected.
"""

from __future__ import annotations

import re
from datetime import date

GS = "\x1d"
FIXED = {"01": 14, "17": 6, "15": 6, "11": 6, "00": 18}
VARIABLE = {"10": 20, "21": 20}
NAMES = {"01": "gtin", "10": "batch", "17": "expiry", "15": "bestBefore", "11": "production", "21": "serial", "00": "sscc"}


def gtin_valid(gtin: str) -> bool:
    if not re.fullmatch(r"\d{8}|\d{12,14}", gtin):
        return False
    digits = [int(c) for c in gtin.zfill(14)]
    total = sum(d * (3 if i % 2 == 0 else 1) for i, d in enumerate(digits[:-1]))
    return (10 - total % 10) % 10 == digits[-1]


def gs1_date(yymmdd: str) -> str | None:
    """YYMMDD to ISO; day 00 means the last day of the month (GS1 rule). Years 00-49 are 20xx, 50-99 are 19xx (simplified)."""
    if not re.fullmatch(r"\d{6}", yymmdd):
        return None
    yy, mm, dd = int(yymmdd[:2]), int(yymmdd[2:4]), int(yymmdd[4:])
    year = 2000 + yy if yy < 50 else 1900 + yy
    if not 1 <= mm <= 12:
        return None
    if dd == 0:
        dd = (date(year + (mm == 12), mm % 12 + 1, 1) - date(year, mm, 1)).days
    try:
        return date(year, mm, dd).isoformat()
    except ValueError:
        return None


def parse(text: str) -> dict[str, str | bool | None]:
    """Returns gtin, gtinValid, batch, expiry (ISO), bestBefore, serial, sscc; a field not on the label is None."""
    out: dict[str, str | bool | None] = {name: None for name in NAMES.values()}
    if not text:
        out["gtinValid"] = None
        return out
    if "(" in text:
        for ai, value in re.findall(r"\((\d{2})\)\s*([^()\n]+)", text):
            _set(out, ai, value.strip())
    else:
        raw = re.sub(r"^\]C1|^\]d2|^\]Q3", "", text.strip())
        i = 0
        while i + 2 <= len(raw):
            ai = raw[i:i + 2]
            i += 2
            if ai in FIXED:
                _set(out, ai, raw[i:i + FIXED[ai]])
                i += FIXED[ai]
            elif ai in VARIABLE:
                end = raw.find(GS, i)
                end = len(raw) if end < 0 else end
                _set(out, ai, raw[i:min(end, i + VARIABLE[ai])])
                i = end + 1
            else:
                break
    out["gtinValid"] = gtin_valid(out["gtin"]) if out["gtin"] else None
    return out


def _set(out: dict, ai: str, value: str) -> None:
    name = NAMES.get(ai)
    if not name:
        return
    if ai in ("17", "15", "11"):
        out[name] = gs1_date(value)
    else:
        out[name] = value
