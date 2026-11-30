# AI_HOOKUP: how the AI plugs into the system (one page)

Both of you and both Claudes use these names, so what the AI side builds fits what the backend and frontend build. It is a note, not a contract: if something here is wrong or you change it, edit this file in the same commit and tell the other. The long original design is in the handoff pack's `reference/` folder (optional, not needed day to day).

## The one rule
The AI proposes, a person approves, the backend executes. The AI service never writes to the database and never runs free SQL: it reads through fixed tools and suggests through cards. These are never decided by the AI (it prepares evidence, a human acts): perfume authenticity, dangerous-goods classification, quality release, stock adjustment posting, recall initiation, truck release.

## Two sides
- `ai-service`: a separate Python service (FastAPI), stateless, no database. The backend calls it; it calls the backend's tools. In real mode it runs the morning brief, the replenishment scan and the assistant on the fixed tools (Phase 2) and reads documents and messages for ASN and sales-order drafts (Phase 3); plans and vision still answer in mock mode (`ai-service/README.md`).
- Backend (ASP.NET Core) and frontend (Angular): everything else, including the AI screens (put them in `Frontend/src/app/features/ai/` to keep them together).
- Mock switch: build either side against a mock of the other. `AiFeatures:Provider = mock | real` in the backend, `AI_BACKEND_MODE = mock | real` in the ai-service. With a flag off or the ai-service down, every manual flow still works.

## The eight plugs (CP = connection point)

| Plug | What it does | Names to use |
|---|---|---|
| CP-1 Tools | The AI reads data through fixed tools. Each tool wraps an existing backend service and checks the permission of the user. Levels: read, preview (dry run), propose (= a card, see CP-2), forbidden (not in the list). | `GET /api/v1/ai-tools` (the list; the ai-service builds its tools from it) and `POST /api/v1/ai-tools/{tool}` returning `{ tool, data, asOf }`. First tools: `stock.available`, `expiry.summary`, `expiry.fefoList`, `batch.trace`, `order.search`, `allocation.preview`, `replenishment.evaluate`, `warehouse.heatmap`, `exceptions.list`, `kpi.summary`, `item.search`, `customer.search`; added: `supplier.risk` (tasks20 T193). Add more when a feature needs them. |
| CP-2 Cards | The AI suggests an action as a card with the reason and the numbers. A person approves, edits or rejects; the backend validates again and executes. | `POST /api/v1/ai/cards` (the AI creates; 201, or 200 with the existing card when an open card has the same `dedupeKey`), `GET /api/v1/ai/cards` (filters `status`, `kind`, `entityType`, `entityId`, `warehouseId`), `GET /api/v1/ai/cards/{id}`, `GET /api/v1/ai/cards/summary`, `POST /api/v1/ai/cards/{id}/decide` with `{ outcome: Approve, Modify, Reject, Dismiss or Resolve }`, `GET` and `PUT /api/v1/ai/policy`, `GET /api/v1/ai/config`, `POST /api/v1/ai/jobs/{name}/run` with `{ warehouseId }` (needs `Ai.Cards.Decide`; built: `morning-brief`, `replenishment-scan`; `expiry-scan` and `anomaly-scan` answer invalid-contract until their phase), returning `{ job, mode, warehouseId, cardIds, created, existing, skipped, notes }`. Entities: `AiCard`, `AiPolicy`, `AiToolCall` (the tool-call log). |
| CP-3 Extract | A document, message or photo becomes a draft (ASN, sales order, label, certificate of analysis, damage). Built: `asn` and `sales-order` from text (TXT, CSV, EML, text PDF, pasted message); no language model and no OCR yet (photos and scans come back unread, T121). | Upload first: `POST /api/v1/documents/upload` (multipart `file`, `documentType`; needs `Document.Edit`; PDF, TXT, CSV, EML, PNG, JPG up to 10 MB; stored outside the web root, `Documents:StorageRoot`, default `App_Data/documents`). Then `POST /api/v1/ai/extract` (needs `Ai.Extract.Run`) with `{ kind: asn or sales-order, documentId?, text?, warehouseId, locale }`, returning `{ extractionId, kind, documentId, mode, source, draft, fields[{ path, read, value, confidence, evidence, matchedName, note }], confidence, needsConfirmation, notes[], expiresAt }`. The ai-service reads values with a confidence; the backend matches names to records (exact code, SKU, GTIN or email: the reader's confidence; exact name 0.85; one partial name 0.6; several or none: null). The `draft` has exactly the property names of the v1 create DTO, every value nullable. `confidence` is the lowest of the required values (a missing one counts 0); below 0.8 `needsConfirmation`. A person saves with `POST /api/v1/ai/extract/save/asn` `{ extractionId, asn, confirmedByPerson }` (also needs `Inbound.Create`) or `/save/sales-order` `{ extractionId, order, confirmedByPerson }` (also `SalesOrders.Create`): only the user who ran it, within an hour, once; every supplier, customer, warehouse and item must exist (v1's create would fill a missing one with the first record); the result is a Draft with `CreatedByAi` and `SourceDocumentId`. Errors: `needs-confirmation` (422), `extraction-expired` (410), `draft-reference-missing` (422, the fields listed). |
| CP-4 Vision | A camera clip produces events (pallet count at the dock, unregistered exit, pack check). Backend rules decide what a mismatch means; a pallet-count mismatch blocks closing the loading session until a person resolves it. | `POST /api/v1/vision/events` (from the ai-service), `GET /api/v1/vision/cameras`, `GET /api/v1/vision/events`, `GET /api/v1/vision/evidence/{key}`. Sources: sample clip (default; filmed by the team or AI-generated; labelled "sample clip"), webcam (optional), RTSP (Planned). Faces blurred; keep events, not raw video. Built (Phase 5, not yet run): the ai-service `POST /vision/process` `{ cameraId (camera code), clipKey (file under VISION_CLIPS_DIR), source, kind: line-count or presence, eventType: PalletCount, CartonCount, Exit or RestrictedPresence, loadingSessionId?, reference?, params? }` runs OpenCV (MOG2 line count, HOG people, Haar face blur) and posts `{ cameraCode, eventType, source, clipKey, count, confidence, detector, loadingSessionId, reference, snapshotBase64, facesBlurred }` to `POST /api/v1/vision/events` as svc-ai. Rules: count vs packed packages (Mismatch blocks closing the loading session, 409 `vision_count_mismatch`, until `POST /api/v1/vision/events/{id}/resolve` with Dispatch.Edit); Exit without a stock movement within 15 minutes and presence without an open task raise a HumanOnly Alert card. Cameras: `POST /api/v1/vision/cameras` (Warehouse.Edit). |
| CP-5 Plans | Cartons, pallets, load, slotting, transfer, pick, and "what if". Deterministic optimization; the backend re-checks hard limits (weight, hazard segregation, stacking, vehicle capacity); the language model only explains. | `POST /api/v1/ai/plans` with `{ kind, entityType, entityId, options }`, `GET /api/v1/ai/plans/{id}`, `POST /api/v1/ai/plans/{id}/accept`, `POST /api/v1/ai/plans/what-if`. A plan with violations cannot be accepted. |
| CP-6 Ask | The assistant (chat) on the fixed tools, with the user's own permissions; it only reads. Replaces v1's text-to-SQL endpoint (`/api/v1/ai-assistant/query`, removed). No language model yet: it routes the question to a tool by words (Arabic and English) and answers from templates. | `POST /api/v1/ai/assistant/ask` (needs `Ai.Assistant.Use`) with `{ message, locale: ar or en, history[{ role, text }], context?: { warehouseId } }`, returning `{ answer, facts[], citations[{ tool, asOf, label }], toolCalls[{ tool, outcome }], cardIds[], mode }`. The backend's number guard refuses an answer that states a number not in `facts` (invalid-contract). |
| CP-7 Slots | The places in the existing screens where AI components appear. One line in a template; the AI component decides what to show. | `<app-ai-slot slotId="inbound.asn.create" [context]="{ warehouseId }">`. Slot ids: `app.assistant`, `inbound.asn.create`, `sales.order.create`, `receiving.scan`, `outbound.pack`, `shipping.load`, `warehouse.map`, `entity.ai-panel`. AI pages: `/ai/control-tower`, `/ai/vision`, `/ai/policy`. Registered so far: `app.assistant` (the assistant panel), `inbound.asn.create` and `sales.order.create` (the extraction panel); the other slots render nothing yet. |
| CP-8 Plumbing | Flags, identity, secrets, errors. | See the next two sections. |

The ai-service itself exposes: `POST /agent/ask`, `POST /extract/{kind}` (kinds `asn`, `sales-order`, `label`, `coa`, `damage`), `POST /plan/{kind}` (kinds `carton`, `pallet`, `load`, `slotting`, `transfer`, `pick`, `what-if`), `POST /vision/process` (source `sample-clip` or `webcam`), `POST /jobs/{name}`, `GET /tools` (diagnostics: the tools the backend offers the caller), `GET /health` (no key). Only the backend calls it, with the header `X-Service-Key`; the browser never does. A missing or wrong key is 401; no key configured refuses everything but `/health`.

Tool permissions (CP-1): each tool needs the permission of the screen it wraps. `stock.available`, `expiry.summary`, `expiry.fefoList`: `Inventory.View`; `batch.trace`: `Batch.View`; `order.search`: `SalesOrders.View`; `allocation.preview`: `Allocations.View` (preview, reserves nothing); `replenishment.evaluate`: `Replenishment.View` (creates no tasks); `warehouse.heatmap`: `Warehouse.View`; `exceptions.list`: `Exceptions.View`; `kpi.summary`: `Report.View` (only `spaceUtilizationRate` = active locations holding stock / active locations, with `locationsWithStock` and `locations`; v1's other KPIs are fixed numbers, listed in `notCalculated` and never stated); `item.search`: `Item.View`; `customer.search`: `Customer.View`; `supplier.risk`: `Supplier.View` (args `days`, `limit`; score = 40% late arrivals + 30% short GRN lines + 30% QC rejected quantity). The list shows only the tools the caller may run. Every call is logged in `AiToolCalls`: user, whether an AI token was used, tool, SHA-256 of the arguments, outcome (`Ok`, `Denied`, `Invalid`, `NotFound`, `Error`), duration, correlation id.

## Authority levels (who must decide)
- Auto: runs without a person. Only for notifications, reports and drafts.
- Confirm: one authorized user clicks. Approve: the approver role decides.
- HumanOnly: locked. The AI prepares evidence; a person acts in the normal screens.

| Action type | Default level |
|---|---|
| `notify.send` | Auto |
| `offer.draft`, `count.request` | Confirm |
| `replenish.move`, `order.hold` | Approve |
| `quality.release`, `dg.classify`, `authenticity.judge`, `stock.adjust`, `recall.initiate`, `truck.release` | HumanOnly (locked) |

Each action type has a handler in the backend that declares its permission, validates the parameters and calls the existing services. Built: `notify.send` (`Notification.Create`) and `replenish.move` (`Replenishment.Execute`; params `{ warehouseId, itemId, fromLocationId, toLocationId, quantity, batchId?, ruleId? }`, quantity editable): approving creates a pending replenishment task; the stock moves through the ledger when the operator scans it. A new action type needs a handler first.

## The card (the object both sides must agree on)
```json
{
  "id": "…", "kind": "Decision", "status": "Open", "level": "Approve",
  "title":  { "ar": "تجديد منطقة الالتقاط: Oud Royal 100 مل", "en": "Pick-face replenishment: Oud Royal 100 ml" },
  "signal": { "ar": "…", "en": "A-03 holds 82 units; open orders need 120." },
  "why":    { "ar": "…", "en": "Reserve R-12 holds batch B-2291 with 14 months left; two customers require more than 9." },
  "facts": [ { "key": "pickFace.qty", "value": 82, "unit": "unit", "tool": "stock.available" } ],
  "proposedAction": { "type": "replenish.move", "params": { "itemId": "…", "fromLocationId": "…", "toLocationId": "…", "quantity": 120 }, "editableParams": ["quantity"] },
  "entity": { "entityType": "Item", "entityId": "…" },
  "preparedBy": { "kind": "Agent", "name": "replenishment" },
  "dedupeKey": "replenish:<itemId>:A-03:2026-11-27",
  "expiresAt": "2026-11-27T14:00:00Z"
}
```
- `kind`: Decision, Brief or Alert. `status`: Open, Executed, Failed, Rejected, Dismissed, Resolved, Expired. Text is `{ ar, en }`.
- The AI fills title, signal, why, facts, proposedAction, entity, dedupeKey, expiresAt. The backend fills id, status, level (from the policy), who may confirm, timestamps, and the decision. The frontend only renders.
- Number guard: every number in the text must appear in `facts`. The same `dedupeKey` gives back the existing card while it is open and after a person decided it (Executed, Rejected, Dismissed, Resolved); only an Expired or Failed card lets the key be used again. The agents put the UTC date in the key and expire the card at the next UTC midnight: `replenish:<itemId>:<toLocationId>:<yyyy-MM-dd>`, `replenish-short:…` (Alert: no reserve stock), `brief:<warehouseId>:<yyyy-MM-dd>`.
- A decision carries `decidedBy` (user id) and `decidedByName`.

## Identity, secrets, permissions
- Calls made for a user (assistant, extract, plans): the backend sends a short-lived token (10 minutes at most, never beyond the user's own token) and the AI acts with exactly that user's permissions. The token carries the claim `ai_delegated`; only the `/api/v1/ai-tools` endpoints accept it (policy `AiCaller`), and signing out ends it. Made by `TokenService.CreateAiDelegationToken`; no endpoint uses it yet (Phase 2: assistant).
- Background jobs (morning brief, scans, camera events): a service account `svc-ai` with the role `AI_SERVICE`: View on the business modules (not Auth, Settings, Platform, User, Role, Permission, Audit, Integration) plus `Ai.Cards.Create` and `Vision.Events.Write`, and every company, branch and warehouse in its data scope. Its password is `AiFeatures__ServiceAccountSecret` (unset: it cannot sign in). Do not use v1's `IsSystemContext` for it: it skips permission checks.
- Backend settings (section `AiFeatures`): `Enabled` (off hides every slot and page), `Provider` (`mock` or `real`), `ServiceUrl` (on Windows `http://127.0.0.1:8000`, not localhost), `ServiceKey`, `TimeoutSeconds`, `ServiceAccountSecret`. `GET /api/v1/ai/config` shows `provider`, `serviceConfigured` and, in real mode, `serviceReachable`.
- Secrets only in environment variables or an uncommitted config, never in git or in chat. Names: `AI_BACKEND_URL`, `AI_BACKEND_MODE`, `AI_SERVICE_KEY`, `AI_LLM_PROVIDER`, `AI_LLM_API_KEY`, `AI_SERVICE_ACCOUNT_ID`, `AI_SERVICE_ACCOUNT_SECRET`; backend `AiFeatures__ServiceKey`, `AiFeatures__ServiceAccountSecret`. Commit only `.env.example` and `appsettings.Example.json` with placeholders.
- New permission codes (nine): `Ai.Assistant.Use`, `Ai.Cards.View`, `Ai.Cards.Create` (service account only), `Ai.Cards.Decide`, `Ai.Policy.Manage`, `Ai.Extract.Run`, `Ai.Plans.Run`, `Vision.Events.Write` (service account only), `Vision.Events.View`. The module is everything before the last dot: `Ai.Cards.*` covers `Ai.Cards.Decide` but not `Ai.Policy.Manage` (backend and frontend match the same way). The admin roles hold the seven non-service codes, so they can still grant every built-in role.
- Errors use ProblemDetails with these types: `ai-unavailable` (503), `ai-timeout` (504), `permission-denied` (403; 401 at the ai-service for a wrong key), `invalid-contract` (422), `stale-card` (409), and `human-only` (409: approving a HumanOnly card, or changing a locked policy row).
- Enums are PascalCase strings in everything new. For existing v1 DTOs, copy the real JSON from a real response; some v1 enums are numbers. Do not assume.

## When something does not connect

| Symptom | Usual cause |
|---|---|
| 403 on a tool call | The user or `svc-ai` lacks the permission the tool wraps. Check the role seeding. |
| 400 or 422 when creating a draft | The `draft` does not match the v1 create DTO (name, casing, enum as a number). Compare with a real response. |
| A card shows but its button does nothing | No handler for the action type, or its level is HumanOnly. |
| A slot shows nothing | Flag off, missing permission, or a typo in the slot id. Check `GET /api/v1/ai/config`. |
| Cards do not appear | The `dedupeKey` matches a card from today (open or decided), `svc-ai` lacks `Ai.Cards.Create`, the backend runs with `AiFeatures:Provider=mock`, or the ai-service has no `AI_SERVICE_ACCOUNT_SECRET` (the job answers ai-unavailable). |
| The assistant says mock mode | `AiFeatures:Provider=mock`, or the ai-service runs with `AI_BACKEND_MODE=mock`. |
| A plan cannot be accepted | `violations[]` is not empty: a hard limit failed. |
| Slow or timeouts | Model latency or a big clip. Follow the `X-Correlation-Id` across the three logs. |
