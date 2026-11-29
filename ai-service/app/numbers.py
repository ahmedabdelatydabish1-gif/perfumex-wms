"""The number guard (CLAUDE.md rule 4), the same rules as the backend's AiNumberGuard: every number in a text must appear in
its facts. A token with letters (A-03, B-2291, 100ml) is an identifier, not a stated number. Arabic-Indic digits count as
digits. A number matches a numeric fact of the same value, or appears inside a text fact (an item name, a date).

The agent checks its own text before it sends anything; the backend checks again and has the last word.
"""

from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation
from typing import Any, Iterable

_SPLIT = re.compile(r"[ \t\n\r()\[\]{}\"'«»;!?؟،|]+")
_TRIM = ".,:-/+*=…"
_DIGITS = str.maketrans({**{chr(0x0660 + i): str(i) for i in range(10)}, **{chr(0x06F0 + i): str(i) for i in range(10)}, "٫": ".", "٬": ","})


def normalize(text: str) -> str:
    return text.translate(_DIGITS)


def _tokens(text: str) -> Iterable[str]:
    for raw in _SPLIT.split(text):
        token = raw.strip(_TRIM)
        if not token or not any(c.isdigit() for c in token) or any(c.isalpha() for c in token):
            continue
        if all(c.isdigit() or c in ".,:-/%" for c in token):
            yield token


def _collect(value: Any, numbers: list[Decimal], texts: list[str]) -> None:
    if isinstance(value, bool) or value is None:
        return
    if isinstance(value, (int, float)):
        numbers.append(Decimal(str(value)))
    elif isinstance(value, str):
        text = normalize(value)
        texts.append(text)
        try:
            numbers.append(Decimal(text.replace(",", "")))
        except InvalidOperation:
            pass
    elif isinstance(value, list):
        for item in value:
            _collect(item, numbers, texts)
    elif isinstance(value, dict):
        for item in value.values():
            _collect(item, numbers, texts)


def _contains_whole(text: str, token: str) -> bool:
    start = text.find(token)
    while start >= 0:
        before = text[start - 1] if start > 0 else " "
        end = start + len(token)
        after = text[end] if end < len(text) else " "
        if not before.isdigit() and not after.isdigit():
            return True
        start = text.find(token, start + 1)
    return False


def unbacked_numbers(texts: Iterable[str | None], fact_values: Iterable[Any]) -> list[str]:
    numbers: list[Decimal] = []
    fact_texts: list[str] = []
    for value in fact_values:
        _collect(value, numbers, fact_texts)
    missing: list[str] = []
    for text in texts:
        if not text:
            continue
        for token in _tokens(normalize(text)):
            if any(_contains_whole(fact, token) for fact in fact_texts):
                continue
            try:
                if Decimal(token.rstrip("%").replace(",", "")) in numbers:
                    continue
            except InvalidOperation:
                pass
            if token not in missing:
                missing.append(token)
    return missing


def fmt(value: Any) -> str:
    """A quantity as people write it: 120 not 120.000, 37.5 not 37.50."""
    number = Decimal(str(value))
    if number == number.to_integral_value():
        return str(int(number))
    return format(number.normalize(), "f")
