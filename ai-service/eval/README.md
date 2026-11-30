# eval: the team's own test samples

Each AI spike and each AI feature is measured here on samples the team owns (tasks20 T093, T094; Phase 8 spikes T215 to T217).

## What may go in
- Only samples the team made or generated: photos and clips filmed by Adel or Ahmed (a few cartons on a desk), AI-generated
  images or clips, and synthetic documents. Never a company document, photo, label or recording, and never a real
  customer's or supplier's data.
- Each sample has a line in its folder's `manifest.csv` that says where it came from (`origin`: `team-photo`,
  `team-clip`, `generated`, `synthetic`) and what the right answer is (`expected`).

## What stays out of git
The media files themselves (images, clips, PDFs) stay in the team's shared folder, not in git (CLAUDE.md rule 8: no
video clips, no model weights). `.gitignore` here lets only this README and the `manifest.csv` files in. The `file`
column of a manifest is the path inside the shared folder.

## The reporting rule (T094)
Accuracy is reported only as **"N samples, M correct"**, with the folder and the date, for example
"label-ocr, 2026-12-03: 20 samples, 17 correct". Also:
- No percentage without N next to it, and no claim beyond the samples that were run.
- List the samples that failed and why, next to the count.
- Generated clips may count objects inconsistently: they show that the mechanism runs, not how accurate it is. Report
  them on their own line, never mixed with filmed samples.
- Models on seeded demo data show the mechanism, not accuracy (PROJECT_STATE section 7, honesty rules).
- If a run was not done, say "not run", never an estimate.

## Folders
| Folder | Question it answers | Task |
|---|---|---|
| `label-ocr/` | Does OCR read GTIN, batch and expiry from our carton labels? | T215 |
| `pallet-count/` | Does the detector count pallets and cartons on our dock clip? | T216 |
| `pack-verify/` | Does the pack-station check spot the wrong size or version? | T217 |
| `extract-asn/` | Does a supplier document become the right draft ASN? | T114 to T118 |

Manifest columns: `sample_id,file,origin,expected,notes`. Add a folder with its own manifest when a feature needs one.

## Running a spike (Phase 8)
`.venv\Scripts\python -m eval.run_spike <label-ocr|pallet-count|pack-verify> --root <shared samples folder>` (from `ai-service/`).
It prints "N samples, M correct" per origin (generated samples on their own line), lists each failure with its reason, and writes
`<spike>/results-<date>.csv` (not in git). Expected formats are in the script's header. Label text OCR needs Tesseract
(`pip install pytesseract` plus the Tesseract program); without it only barcodes are read and the run says so.
