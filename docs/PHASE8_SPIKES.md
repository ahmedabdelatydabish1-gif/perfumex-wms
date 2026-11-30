# Phase 8: spikes and open decisions

Status 30 Nov 2026. The code for the three spikes exists; no spike has been run on the team's samples yet (the manifests are empty).
Nothing here is a measured result. Decisions below are for Adel and Ahmed; this page only lays out the options.

## Spikes (T215, T216, T217)
Run from `ai-service/`: `.venv\Scripts\python -m eval.run_spike <spike> --root <shared samples folder>` (details in `ai-service/eval/README.md`).

| Spike | Code | What it uses | What the team must supply |
|---|---|---|---|
| T215 label OCR | `app/label_ocr.py`, `app/gs1.py` | OpenCV barcode reader (EAN/UPC) for the GTIN; Tesseract text (optional, not installed) parsed as GS1 `(01)(10)(17)` or LOT/EXP words | 20+ photos of our own carton labels, with `gtin|batch|expiry` in the manifest |
| T216 pallet count | `app/vision.py` (MOG2 line count) | OpenCV background subtraction and line crossing | 1+ filmed dock clips with the true count; generated clips on their own line |
| T217 pack verification | `app/pack_verify.py` | OpenCV ORB feature matching against one reference photo per version | reference photos per version and test photos, including wrong-size and wrong-version cases |

Known limits before running: OpenCV does not decode GS1 DataMatrix; ORB may confuse two sizes of the same bottle design; MOG2 counting
merges boxes that move together. The spike numbers decide whether each approach is kept.

## T218 Detector and licence (open)
- Today: OpenCV only (Apache-2.0 licence for OpenCV 4.5 and later; re-verify on opencv.org), no model weights in the repo.
- If a trained detector is needed after the spikes: Ultralytics YOLO is distributed under AGPL-3.0 with a paid enterprise licence
  (as understood in Nov 2026; re-verify on ultralytics.com before choosing). Other options to compare then: detectors under
  Apache-2.0 or MIT licences. Not legal advice; the team decides with the licence text in front of them.

## T219 Demo hosting (open, team decision)
| Option | Fits | Watch out |
|---|---|---|
| Local Docker Compose on the presenter's laptop (`docker-compose.yml` + `ai-service/docker-compose.ai.yml`) | No hosting cost; works offline | The laptop must run Docker; camera demo uses local files |
| A small VPS or container service for the ai-service, backend where it is now | Shareable link | Secrets in the host's secret store; cost; the ai-service needs OpenCV (Linux wheels exist) |
| Shared hosting (MonsterASP) for everything | Already used for the backend | Probably cannot run Python: confirm with the provider before relying on it |

## T220, T221, T222 Research (open)
Not done: each needs reading the official sources (mof.gov.ae for e-invoicing dates; UAE rules for cosmetics traceability and
dangerous-goods shipping; the reference implementations in PROJECT_STATE section 13). No dates or rules are quoted here until checked.
