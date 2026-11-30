# Design review and final checks (Phases 9 and 10)

Status 30 Nov 2026. This page lists what to look at; the choices and the rehearsal are Adel's and Ahmed's.

## Phase 9: screens to review (T223 to T230)
The plan was mockups before building. Most of these screens were built first, so the review is on the real screens. Each must be
opened in Arabic (RTL) and English, on a desktop and a phone (T229): not done by Claude.

| Task | Screen to review | Route | State |
|---|---|---|---|
| T223 | Control tower (design `docs/img/control_tower_design.jpg`) | `/ai/control-tower` | built; review once with the team |
| T224 | Operator scan-first task on a phone | `/inbound/scan`, `/tasks/my-tasks` | built (v1 + Phase 3); no separate mockup |
| T225 | Document to ASN review | `/inbound/asn` (extraction panel) | built (Phase 3) |
| T226 | Priced sales order with credit status | `/sales-orders/create`, `/sales-orders` | built (Phase 4) |
| T227 | Camera wall with "sample clip" labels | `/ai/vision` | built (Phase 5) |
| T228 | Plan viewers (carton, pallet, load, slotting, pick) | `/ai/plans` | built (Phase 9) |
| T230 | The team's choice | record in `docs/PROJECT_STATE.md` log | open |

## Phase 10: before the company meeting
| Task | How | State |
|---|---|---|
| T231 | `bash scripts/gate.sh` (builds, tests, migrations, labels, hygiene), then the golden path in a browser, then tag `demo-ok-N` | the script exists; the browser run and the tag are a person's step |
| T232 | `node scripts/check-labels.mjs` checks code and catalog; the deck is checked by a person | script exists |
| T233 | in `scripts/gate.sh` (no company files, no outside AI calls) | done 30 Nov 2026 |
| T234 | PROJECT_STATE section 10 assumptions shown in the deck | person, with the deck |
| T235 | E-invoicing dates checked on mof.gov.ae | person, official source (T220) |
| T236 | Every decision in PROJECT_STATE section 3 is "Decided" or marked pending | see below |
| T237 | Rehearsal on the guided scenario (`/ai/demo-tour`); note any step that fails | person |

### T236: decisions in PROJECT_STATE section 3 that still wait for a word (30 Nov 2026)
- Stay in the existing repo, tag `v1-baseline`, rebuild the product layer: recommended, needs "Decided" from both.
- The repo is the shared source of truth: recommended, needs "Decided".
- Design first (mockups before screens): recommended, needs "Decided"; in practice the screens were built first (see Phase 9 above).
- Cameras in the demo as sample clips: decided by Adel, Ahmed to confirm; tell the company.
- No lanes, no CODEOWNERS: decided by Adel, Ahmed to confirm.
- Scope is the 80-feature catalog: recommended, needs "Decided".
- AI authority levels: recommended, needs "Decided".
- Mock-first: recommended, needs "Decided".
- Not confirmed at all: technology stack, which AI parts must be in the demo, base currency (the demo uses AED), real data availability.
