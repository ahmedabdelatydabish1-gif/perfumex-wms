"""tasks20 T215-T217: the GS1 parser, the label reader, the pack check and the spike runner, on samples made in the test.
These check the code paths, not accuracy on the team's real labels, clips or bottles."""

import csv
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

from app import gs1, label_ocr, pack_verify

AI_SERVICE = Path(__file__).resolve().parents[1]


# ---- GS1 ----
def test_gtin_check_digit():
    assert gs1.gtin_valid("06291234567898") is gs1.gtin_valid("6291234567898")
    assert gs1.gtin_valid("4006381333931")
    assert not gs1.gtin_valid("4006381333932")
    assert not gs1.gtin_valid("12AB")


def test_human_readable_element_string():
    r = gs1.parse("(01)04006381333931(17)271231(10)B-42")
    assert r["gtin"] == "04006381333931"
    assert r["gtinValid"] is True
    assert r["expiry"] == "2027-12-31"
    assert r["batch"] == "B-42"
    assert r["serial"] is None


def test_raw_element_string_with_group_separator():
    r = gs1.parse("]C1" + "0104006381333931" + "10LOT7" + gs1.GS + "17280600" + "21SN1")
    assert r["batch"] == "LOT7"
    assert r["expiry"] == "2028-06-30"  # day 00 = last day of the month
    assert r["serial"] == "SN1"


def test_bad_dates_and_empty_text_give_none():
    assert gs1.gs1_date("271340") is None
    assert gs1.parse("")["gtin"] is None


# ---- label reader ----
def test_label_reader_reports_missing_values_without_guessing(tmp_path):
    path = tmp_path / "blank.png"
    cv2.imwrite(str(path), np.full((200, 300, 3), 255, np.uint8))
    r = label_ocr.read_label(path)
    assert (r["gtin"], r["batch"], r["expiry"]) == (None, None, None)
    assert any("text reader" in n for n in r["notes"])


def test_label_reader_refuses_an_unreadable_file(tmp_path):
    bad = tmp_path / "bad.png"
    bad.write_bytes(b"not an image")
    with pytest.raises(ValueError):
        label_ocr.read_label(bad)


# ---- pack verification ----
def _pattern(seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    img = np.full((400, 300, 3), 255, np.uint8)
    for _ in range(60):
        x, y = rng.integers(0, 260), rng.integers(0, 360)
        cv2.rectangle(img, (int(x), int(y)), (int(x + rng.integers(10, 40)), int(y + rng.integers(10, 40))),
                      tuple(int(c) for c in rng.integers(0, 255, 3)), -1)
    return img


@pytest.fixture()
def refs(tmp_path):
    paths = {}
    for name, seed in (("EDP-100", 1), ("EDP-50", 2)):
        p = tmp_path / f"{name}.jpg"
        cv2.imwrite(str(p), _pattern(seed))
        paths[name] = p
    return paths


def test_pack_check_passes_the_right_version_and_fails_the_wrong_one(tmp_path, refs):
    photo = tmp_path / "photo.jpg"
    img = _pattern(1)
    cv2.imwrite(str(photo), cv2.warpAffine(img, cv2.getRotationMatrix2D((150, 200), 8, 0.95), (300, 400), borderValue=(255, 255, 255)))
    assert pack_verify.verify(photo, "EDP-100", refs)["verdict"] == "pass"
    assert pack_verify.verify(photo, "EDP-50", refs)["verdict"] == "wrong-version"


def test_pack_check_sends_an_unknown_photo_to_a_person(tmp_path, refs):
    photo = tmp_path / "plain.jpg"
    cv2.imwrite(str(photo), np.full((400, 300, 3), 128, np.uint8))
    result = pack_verify.verify(photo, "EDP-100", refs)
    assert result["verdict"] == "person-check"


# ---- spike runner ----
def test_runner_reports_n_samples_m_correct_and_writes_results(tmp_path):
    from tests.test_vision import make_clip

    (tmp_path / "clips").mkdir()
    make_clip(tmp_path / "clips" / "dock.avi", boxes=2)
    manifest = AI_SERVICE / "eval" / "pallet-count" / "manifest.csv"
    original = manifest.read_bytes()
    try:
        with open(manifest, "a", newline="", encoding="utf-8") as f:
            csv.writer(f).writerows([["s1", "clips/dock.avi", "generated", "2", ""], ["s2", "clips/missing.avi", "team-clip", "3", ""]])
        out = subprocess.run([sys.executable, "-m", "eval.run_spike", "pallet-count", "--root", str(tmp_path)],
                             cwd=AI_SERVICE, capture_output=True, text=True, timeout=120)
    finally:
        manifest.write_bytes(original)
        for f in (AI_SERVICE / "eval" / "pallet-count").glob("results-*.csv"):
            f.unlink()
    assert "filmed or photographed: 1 samples, 0 correct" in out.stdout
    assert "generated: 1 samples, 1 correct" in out.stdout
    assert "failed s2: file not found" in out.stdout
