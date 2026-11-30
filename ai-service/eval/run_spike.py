"""Runs a Phase 8 spike on the team's samples and reports "N samples, M correct" (tasks20 T094, T215-T217).

Usage (from ai-service/, the samples in the team's shared folder, never in git):
    .venv\\Scripts\\python -m eval.run_spike label-ocr   --root "D:\\shared\\perfumex-samples"
    .venv\\Scripts\\python -m eval.run_spike pallet-count --root "D:\\shared\\perfumex-samples"
    .venv\\Scripts\\python -m eval.run_spike pack-verify  --root "D:\\shared\\perfumex-samples"

Manifests (eval/<spike>/manifest.csv, columns sample_id,file,origin,expected,notes):
- label-ocr: expected = "gtin|batch|yyyy-mm-dd" (leave a part empty when the label does not show it).
- pallet-count: expected = the number of pallets or cartons crossing; notes may hold "lineRatio=0.6;minAreaRatio=0.02".
- pack-verify: expected = the reference id the photo shows; notes = the reference id the order expects (for wrong-version samples);
  references are images named <reference id>.jpg in <root>/pack-verify/references/.
Generated samples are reported on their own line (README: they show the mechanism, not accuracy). Results also go to
eval/<spike>/results-<date>.csv (ignored by git: they name the team's files).
"""

from __future__ import annotations

import argparse
import csv
import sys
from datetime import date
from pathlib import Path

from app import label_ocr, pack_verify, vision

HERE = Path(__file__).resolve().parent


def run_label_ocr(path: Path, row: dict) -> tuple[bool, str]:
    got = label_ocr.read_label(path)
    want = (row["expected"].split("|") + ["", "", ""])[:3]
    have = [got["gtin"] or "", got["batch"] or "", got["expiry"] or ""]
    wrong = [name for name, w, h in zip(("gtin", "batch", "expiry"), want, have) if w and w.lstrip("0") != h.lstrip("0")]
    return not wrong, f"read {have}; wrong: {', '.join(wrong) or '-'}; {'; '.join(got['notes'])}"


def run_pallet_count(path: Path, row: dict) -> tuple[bool, str]:
    params = dict(p.split("=") for p in row.get("notes", "").split(";") if "=" in p)
    got = vision.count_line_crossings(path, float(params.get("lineRatio", 0.5)), float(params.get("minAreaRatio", 0.01)))
    return got["count"] == int(row["expected"]), f"counted {got['count']} (confidence {got['confidence']})"


def run_pack_verify(path: Path, row: dict, root: Path) -> tuple[bool, str]:
    refs = {p.stem: p for p in (root / "pack-verify" / "references").glob("*.jpg")}
    if not refs:
        raise SystemExit("No reference images in <root>/pack-verify/references/.")
    expected_ref = (row.get("notes") or row["expected"]).strip()
    got = pack_verify.verify(path, expected_ref, refs)
    correct = got["match"] == row["expected"] or (got["status"] == "unsure" and row["expected"] == "unsure")
    return correct, f"match {got['match']} ({got['status']}, verdict {got['verdict']})"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("spike", choices=["label-ocr", "pallet-count", "pack-verify"])
    parser.add_argument("--root", required=True, help="the team's shared samples folder")
    args = parser.parse_args()
    root = Path(args.root)
    rows = list(csv.DictReader(open(HERE / args.spike / "manifest.csv", encoding="utf-8")))
    if not rows:
        print(f"{args.spike}: the manifest has no samples: not run.")
        return 1
    results = []
    for row in rows:
        path = root / row["file"]
        try:
            if not path.is_file():
                ok, detail = False, "file not found"
            elif args.spike == "label-ocr":
                ok, detail = run_label_ocr(path, row)
            elif args.spike == "pallet-count":
                ok, detail = run_pallet_count(path, row)
            else:
                ok, detail = run_pack_verify(path, row, root)
        except Exception as error:  # a sample that cannot be processed is a failure, reported with its reason
            ok, detail = False, f"error: {error}"
        results.append({**row, "correct": ok, "detail": detail})
    today = date.today().isoformat()
    for group, label in ((lambda r: r["origin"] != "generated", "filmed or photographed"), (lambda r: r["origin"] == "generated", "generated")):
        part = [r for r in results if group(r)]
        if part:
            print(f"{args.spike}, {today}, {label}: {len(part)} samples, {sum(r['correct'] for r in part)} correct")
    for r in results:
        if not r["correct"]:
            print(f"  failed {r['sample_id']}: {r['detail']}")
    out = HERE / args.spike / f"results-{today}.csv"
    with open(out, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(results[0].keys()))
        writer.writeheader()
        writer.writerows(results)
    print(f"details: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
