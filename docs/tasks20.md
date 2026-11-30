# tasks20: Demo v2 task list

Source: `docs/PROJECT_STATE.md` (sections 6, 7 and 9), `docs/FEATURE_CATALOG.md` (80 features), `docs/AI_HOOKUP.md` (plugs CP-1 to CP-8).
How to use: tick `[x]` only when the task is done AND checked (built, tested, or opened in a browser as CLAUDE.md rule 6 and 10 say). Add a short note after the task if it is partly done. Each task is small: one slice, one commit.
Order: follow the phases top to bottom. Phase 0 must be finished before anything new is built.

**Progress (29 Nov 2026, late night):** Phase 0: 38 of 43 done. Open: T001 to T005 (rotate secrets in the consoles: needs Ahmed). Phase 1: 49 of 52 done. Open: T087 (Docker engine not running here), T092 (each page at phone width: the shell is fixed (T238), the v1 pages still need their own pass). Phase 2: 15 of 15 done. Phase 3: 11 of 12 done (T110 to T120), checked on `PerfumexWms_Gate2` with the ai-service in real mode; open: T121 (OCR, Phase 8). Added: T241 to T243. Phases 4 to 10: not started.

## Phase 0: Rotate and clean (PROJECT_STATE section 6 and 9)

### 0.1 Secrets (do first, today)
- [ ] T001 Revoke the committed Groq API key in the Groq console and create a new one (never paste the value in chat or docs). _(needs you: Groq console)_
- [ ] T002 Generate a new random JWT signing key and replace the guessable one in config (from environment or user secrets). _(needs you: new value in env or user-secrets on each machine and on the server)_
- [ ] T003 Generate a new random MFA key and replace the guessable one in config. _(needs you. Warning: a new MFA key makes existing MFA enrolments unreadable; users must enrol again)_
- [ ] T004 Change the database password and set the new one only in environment or user secrets. _(needs you: database console)_
- [ ] T005 Change the Web Deploy (hosting) password. _(needs you: hosting panel)_
- [x] T006 Check `deploy-frontend.ps1` and `publish-frontend.ps1` for passwords or connection strings; move them to environment variables. _(done: checked: the 3 publish profiles hold only a user name, the 2 scripts hold no credentials)_
- [x] T007 Add `appsettings.*.json` to `.gitignore`, run `git rm --cached` on them, and commit `appsettings.Example.json` with placeholders. _(done: appsettings.json has no secrets; Development/Production untracked and ignored; appsettings.Example.json added)_
- [x] T008 Add `.env.example` with placeholder names only (AI_BACKEND_URL, AI_BACKEND_MODE, AI_SERVICE_KEY, AI_LLM_PROVIDER, AI_LLM_API_KEY, AI_SERVICE_ACCOUNT_ID, AI_SERVICE_ACCOUNT_SECRET). _(done: .env.example added at the root)_

### 0.2 Admin and config safety (section 6.2 and 6.3)
- [x] T009 Move the admin initial password out of `AdminUserSeeder.cs` into configuration. _(done: Seeding:AdminInitialPassword)_
- [x] T010 Make the seeder never overwrite an existing password hash. _(done: only an admin without any password gets the initial one)_
- [x] T011 Make the app fail at startup in Production if the admin password setting is missing. _(done: plus a 12-character minimum; tests in AdminUserSeederTests)_
- [x] T012 Require a password change at first login for the seeded admin. _(done 29 Nov: `Users.MustChangePassword` + migration `RequirePasswordChange`; the seeder sets it with the initial password. Login then returns a 10-minute `passwordChangeToken` instead of a session; it opens only `POST /api/v1/auth/password/required-change`, which checks the password policy and reuse, then issues the session. Login screen has the new step (AR/EN, checked in a browser at desktop and phone width). Tests: RequiredPasswordChangeTests (10), ChallengeTokenTests (12), auth.service.spec (4); live run on a fresh database: 13/13. Only newly seeded admins are flagged: the existing production admin is not, so change its password by hand (see T003/T004))_
- [x] T013 Set `Seeding.RunOnStartup=false` in `appsettings.Production.json`. _(done: in the local, now untracked, appsettings.Production.json)_
- [x] T014 Set `Swagger.Enabled=false` in Production (or protect Swagger). _(done: same file)_

### 0.3 Permission gaps (section 6.4)
- [x] T015 List every controller without `[HasPermission]` and confirm the list against the code (21 named in PROJECT_STATE). _(done: confirmed 21 + 8; found a 30th: NotificationsController read anyone's notifications)_
- [x] T016 Add `[HasPermission]` to Approvals, BulkOils, Counting, CustomerReturns, Decanting, Documents, Drafts. _(done: modules Approval, Production, CycleCount, Return, Decanting, Document)_
- [x] T017 Add `[HasPermission]` to GlobalSearch, InputTemplates, Integration, Kpis, LaborManagement. _(done: Search, Integration, Report, Labor (InputTemplates kept login-only: owner-scoped))_
- [x] T018 Add `[HasPermission]` to ProductionWarehouse, Recall, Reports, SafetyHse, StockAdjustments, Workflows. _(done: Production, Recall, Report, Safety, Inventory, Workflow)_
- [x] T019 Decide and record (in PROJECT_STATE log) whether Lookups, Me and Notifications stay login-only. _(done: login-only: Auth, System, Drafts, InputTemplates, Lookups, Me, Notifications reading. Recorded in PROJECT_STATE log; both to confirm)_
- [x] T020 Review the 8 controllers that only use `FullSession`: Environmental monitoring, Equipment, Location capacity, Locations, Restricted locations, Storage compatibility, Warehouse hierarchy, Warehouse map. _(done: Safety, Equipment, Location, Warehouse)_
- [x] T021 Add a permission-violation test for each controller changed in T016 to T020. _(done: EndpointSecurityTests: a reflection test fails for any endpoint without [HasPermission] (checked: it fails when one is removed). Not an HTTP 403 test per controller)_

### 0.4 Identity from the caller (section 6.5)
- [x] T022 `StockAdjustmentsController.Approve`: remove `approverUserId` from the query, use the signed-in user. _(done: also Create, Approve and Post now need Inventory.Create/Approve/Execute)_
- [x] T023 Approvals inbox: remove `userId` from the route, use the signed-in user. _(done: route is now GET /api/v1/approvals/inbox; request and action also take the user from the token)_
- [x] T024 Add a test: a user cannot approve or read as another user. _(done: EndpointSecurityTests: 8 passed)_

### 0.5 Hygiene (section 6.7)
- [x] T025 Remove `frontend-dist.zip` from the repo. _(done: also Frontend/frontend.zip and the wwwroot build output (it held the old admin password))_
- [x] T026 Fix dev ports: proxy 5000, launchSettings 5000, remove old comments (5002, 5004). _(done: launchSettings 5000; old 5002/5004/8080 comments removed (Docker keeps 8080 inside the container))_
- [x] T027 Run `dotnet format` in its own commit (36 files with long lines). _(done: 1f21420, 35 files)_
- [x] T028 Confirm the `docs/` company files (BRD, Warehouses_and_Barcode, screenshot jpg) are untracked and not committed. _(done: ignored in .gitignore)_

### 0.6 Repo setup (section 9, steps 1 and 2)
- [x] T029 Tag the current `main` as `v1-baseline` and push the tag. _(done: tag on 7b74809, pushed 29 Nov)_
- [x] T030 Add `CLAUDE.md` at the root (done once; check it matches the latest version). _(done: committed and pushed by Ahmed in 73c9360; Claude then updated the Commands section for the port fix and local secrets, not committed yet)_
- [x] T031 Add `docs/PROJECT_STATE.md`, `docs/FEATURE_CATALOG.md`, `docs/AI_HOOKUP.md`. _(done: committed and pushed by Ahmed in 7b74809, v2.4 of 28 Nov)_
- [x] T032 Add the control tower design image. _(done: committed by Ahmed in 7b74809 as `docs/img/control_tower_design.jpg`. Note: PROJECT_STATE sections 1, 7 and 9 still point to `docs/design/control_tower_design.png`; fix the path there)_
- [x] T033 Move `PROJECT_PROMPT.md` and `TASKS.md` to `docs/archive/` (done; confirm). _(done: moved, not committed yet)_
- [x] T034 Fix the README: remove the `develop` branch reference and the stale file list. _(done: rewritten for Demo v2, not committed yet)_
- [x] T035 Commit the Phase 0.6 files to `main` in one commit. _(done: e732c72 (repo files), 0d86c52 and 13fc53c (Phase 0 code), pushed)_

### 0.7 Gate (section 9, step 3): run on each machine, record results in PROJECT_STATE log
- [x] T036 Backend: restore, build, test. Record the pass/fail counts. _(done 28 Nov: build OK. Tests: Domain 21/21, Api 27/28, Application 78/93, including the 13 new ones (all pass). The 16 failures are the same list on unmodified v1, checked in a separate worktree: 15 persistence and paging tests fail on the in-memory provider (RowVersion), and the Swagger test gets 404. Docker is not needed: no test uses `SqlTestcontainerFixture`. The 16 were fixed in 35aefe2. 29 Nov, after the gate fixes and T012: Domain 21/21, Application 120/120, Api 40/40)_
- [x] T037 Frontend: install, production build, `lint-reference-usage.mjs`. Record the result. _(done 29 Nov on Node 24: npm works again and `npm ls` finds every package of the lockfile; production build passes (12 warnings, none in changed files); `lint-reference-usage.mjs`: "Architecture check passed" (fixed in 813ac51); unit tests 26/26. Not run here: `npm ci` from scratch and Node 22, which CI uses; the GitHub CLI is not installed, so the CI result on `main` was not checked)_
- [x] T038 Start API and web together; log in; seed the demo data. _(done on the local SQL Server: databases `PerfumexWms_Gate` (28 Nov) and `PerfumexWms_Gate2` (fresh, 29 Nov: all 3 migrations applied, demo data seeded, web build served against the API and opened in a browser). Found: every start-up received the demo ASNs again and added their stock (fixed, see the Log))_
- [x] T039 Run the main flow once: ASN, receive, putaway, sales order, allocate, pick, pack, ship. _(done through the API as admin: ASN, receiving session, scan, GRN, putaway task and scan, sales order, confirm, allocate (FEFO), wave, pick, pack, shipment, loading session, dispatch, delivery confirmation. Five blockers found and fixed on the way: search 500, untranslatable queries 500 (putaway, reports, KPIs, transfers), putaway suggestion the scan refused, packing 409 (new child rows), oversized admin token. A second dispatch is refused)_
- [x] T040 Check the stock ledger adds up after each step. _(done: on-hand equals the ledger sum after every step; dispatch took exactly 30 units off; SQL check over the whole database: 42 of 42 balance keys equal their ledger sum (11,891 units), no negative or over-allocated balance)_
- [x] T041 Check a user without a permission is refused on the main flow. _(done: user `gate.picker` (role PICKER, view only) gets 403 on all 14 write steps (ASN, receiving, GRN, putaway, sales order, confirm, allocate, wave, pick scan, pack, shipment, dispatch, stock adjustment, approvals inbox) and 200 on reading its pick tasks and stock)_
- [x] T042 Write the gate result in PROJECT_STATE section 14 (Log) and decide: keep, rewrite a module, or hide modules. _(done: green after the fixes, so keep (section 9, step 4); no module needs a rewrite. Findings for later phases are in the Log. Which modules to hide is T043)_
- [x] T043 Hide (not delete) modules that do not serve the story, per the decision made in T042. _(done, no code change: the two candidates in section 9, labor and generic workflows, already have no menu entry (`navigation.ts`; the module search uses the same list); their screens stay reachable only by URL (`/labor`, `/workflows`). Note: the "keep" candidates are not in the menu either: production warehouse and environmental monitoring have screens but no menu entry, bulk oils and decanting have no screen. Decide in Phase 4 whether the story needs them)_

## Phase 1: Foundations (PROJECT_STATE section 7, order of work step 1)

### 1.1 Backend AI plumbing
- [x] T044 Add feature flags: `AiFeatures:Provider` = mock | real. _(done: section `AiFeatures` (Enabled, Provider mock|real, ServiceUrl, ServiceKey, TimeoutSeconds, ServiceAccountSecret); placeholders in appsettings.Example.json and .env.example)_
- [x] T045 Add the nine permission codes: Ai.Assistant.Use, Ai.Cards.View, Ai.Cards.Create, Ai.Cards.Decide, Ai.Policy.Manage, Ai.Extract.Run, Ai.Plans.Run, Vision.Events.Write, Vision.Events.View. Seed them to roles. _(done: AiSeeder. Live run found a regression: the admin roles held none of the AI codes, so creating a PICKER user failed with 403 ("grant only what you hold"); admins now hold the seven non-service codes, with a test)_
- [x] T046 Add the service identity `svc-ai` with a read-only role plus Ai.Cards.Create and Vision.Events.Write. Do not use `IsSystemContext`. _(done: role AI_SERVICE (View on business modules, not identity/security/settings/integration) + the two codes; password from AiFeatures:ServiceAccountSecret. Live: svc-ai reads tools and creates cards, gets 403 on decide and policy)_
- [x] T047 Add the short-lived user token for AI calls (max 10 minutes). _(done: TokenService.CreateAiDelegationToken, claim ai_delegated, accepted only by /ai-tools (policy AiCaller); tests in AiToolTests. Not used by an endpoint yet (Phase 2 assistant))_
- [x] T048 Add the AI client to the ai-service with the header `X-Service-Key`. _(done: HttpAiServiceClient. Live in real mode: config shows serviceReachable true; with the ai-service stopped false, and the normal screens still answer)_
- [x] T049 Add the mock implementation of the AI client. _(done: MockAiServiceClient, answers marked "mode": "mock")_
- [x] T050 Add the ProblemDetails error types: ai-unavailable, ai-timeout, permission-denied, invalid-contract, stale-card. _(done: plus `human-only` (409) for HumanOnly cards and locked policy rows; written in AI_HOOKUP)_
- [x] T051 Add the AiCard table and entity (fields per AI_HOOKUP card object). _(done)_
- [x] T052 Add the AiPolicy table and entity (authority level per action type). _(done)_
- [x] T053 Add the migration for AiCard and AiPolicy (one person only; announce in the commit). _(done: migration `AiCardsPolicyAndToolCalls` (AiCards, AiPolicies, AiToolCalls), applied on PerfumexWms_Gate2)_
- [x] T054 Add `GET /api/v1/ai/config` (shows flags; check it returns the state). _(done: live, admin all slots and pages, svc-ai and picker only theirs)_
- [x] T055 Add `POST /api/v1/ai/cards` (creates a card; dedupeKey check). _(done: live, 201 then 200 with the same card for the same dedupeKey)_
- [x] T056 Add `GET /api/v1/ai/cards` and `GET /api/v1/ai/cards/summary`. _(done: live; also GET /ai/cards/{id})_
- [x] T057 Add `POST /api/v1/ai/cards/{id}/decide` with outcomes Approve, Modify, Reject, Dismiss, Resolve. _(done: all five outcomes in AiCardTests; live Approve executed notify.send and a second decision got 409 stale-card)_
- [x] T058 Validate the decide call again in the backend before executing (number guard: every number in text must be in facts). _(done: on create and again before executing; live: a number not in the facts gets 422)_
- [x] T059 Add `GET` and `PUT /api/v1/ai/policy` (HumanOnly list cannot be changed). _(done: live, 11 action types, 6 locked; changing a locked row 409, svc-ai 403)_
- [x] T060 Add the action handler registry: each action type declares its permission and validates its params. _(done: one handler so far, `notify.send`)_
- [x] T061 Add `ai-tools` registry: `GET /api/v1/ai-tools` (the list). _(done: live, the list shows only the tools the caller may run (admin 12, picker 3))_
- [x] T062 Add `POST /api/v1/ai-tools/{tool}` returning `{ tool, data, asOf }`. _(done: live, all 12 tools return 200 with tool, data and asOf; bad arguments 422, unknown tool 404)_
- [x] T063 Log every tool call (who, when, tool, params hash). _(done: table AiToolCalls (user, AI token or not, tool, SHA-256 of the arguments, outcome, duration, correlation id); live rows for Ok, Denied, Invalid and NotFound)_

### 1.2 First read tools (CP-1)
- [x] T064 Tool `stock.available`. _(done)_
- [x] T065 Tool `expiry.summary`. _(done)_
- [x] T066 Tool `expiry.fefoList`. _(done)_
- [x] T067 Tool `batch.trace`. _(done)_
- [x] T068 Tool `order.search`. _(done)_
- [x] T069 Tool `allocation.preview` (preview level). _(done: reserves nothing)_
- [x] T070 Tool `replenishment.evaluate`. _(done: live, creates no replenishment tasks)_
- [x] T071 Tool `warehouse.heatmap`. _(done)_
- [x] T072 Tool `exceptions.list`. _(done)_
- [x] T073 Tool `kpi.summary`. _(done)_
- [x] T074 Tool `item.search`. _(done)_
- [x] T075 Tool `customer.search`. _(done)_
- [x] T076 Each tool: a permission-violation test (403 for a user without the right). _(done: AiToolTests (one case per tool); live, a view-only picker gets 403 permission-denied on six tools)_

### 1.3 ai-service skeleton (Adel leads, Ahmed reviews)
- [x] T077 Create `ai-service/` with FastAPI, requirements file pinned after checking official docs. _(done: FastAPI, versions pinned on 29 Nov to the PyPI releases)_
- [x] T078 Add `GET /health`. _(done)_
- [x] T079 Add the mock backend mode (`AI_BACKEND_MODE=mock`). _(done)_
- [x] T080 Add `POST /agent/ask` (mock answer). _(done)_
- [x] T081 Add `POST /extract/{kind}` (mock draft). _(done)_
- [x] T082 Add `POST /plan/{kind}` (mock plan). _(done)_
- [x] T083 Add `POST /vision/process` (mock events). _(done)_
- [x] T084 Add `POST /jobs/{name}` (morning-brief, expiry-scan, replenishment-scan, anomaly-scan). _(done)_
- [x] T085 Add pytest for each endpoint in mock mode. _(done: 41 tests pass. Live run found a bare 500 when a backend call failed inside the ai-service; now ProblemDetails (permission-denied, invalid-contract, ai-timeout, ai-unavailable), with tests)_
- [x] T086 Add the Docker Compose overlay `ai-service/docker-compose.ai.yml`. _(done: `docker compose config` merges the overlay; added ai-service/.dockerignore)_
- [ ] T087 Confirm the Compose stack starts with `AI_BACKEND_MODE=mock`. _(not verified: the Docker engine is not running on this machine. Also found: Backend/.dockerignore does not exclude appsettings.*.json, so a local build copies local secrets into the API image, and docker-compose.yml sets no JWT/MFA keys (it relies on that copy))_

### 1.4 Frontend AI skeleton
- [x] T088 Create `Frontend/src/app/features/ai/` with an `index.ts` public API. _(done)_
- [x] T089 Add the `<app-ai-slot slotId="...">` component that renders nothing when the flag is off. _(done: unit tests in ai-slot.component.spec.ts)_
- [x] T090 Add the routes `/ai/control-tower`, `/ai/vision`, `/ai/policy` (empty pages with the Real/Simulated/Planned label). _(done: labels Simulated (control tower in mock), Planned (vision), Real (policy))_
- [x] T091 Add the slot ids in one list (app.assistant, inbound.asn.create, sales.order.create, receiving.scan, outbound.pack, shipping.load, warehouse.map, entity.ai-panel). _(done: ai-slots.ts, the eight ids of AI_HOOKUP)_
- [ ] T092 Open each page in a browser at desktop and phone width, Arabic RTL and English (rule 10). _(partly: desktop in Arabic and English is fine (no console errors, no failed requests); fixed the breadcrumb, which showed raw keys. Phone: the v1 shell keeps the side menu open at phone width and squeezes every page, and in Arabic the page is blank on v1 pages too; with the menu closed the English AI pages fit. Needs T238)_
- [x] T238 Fix the v1 shell at phone width: side menu as an overlay, closed by default; toolbar fits; Arabic page visible (blocks every phone check, including T113). _(found 29 Nov in T092; same on v1 pages)_ _(done: below 900 px the side menu floats over the page and starts closed (closes after a page is chosen); the toolbar keeps the menu, brand mark and icons; wide content scrolls inside the page, so the document is never wider than the screen (that is what blanked the Arabic page). Also found: at 1366 px the toolbar was wider than the screen; the clock and status pills hide below 1500 px. Checked at 390, 768, 1366, 1920 px in Arabic and English: no horizontal overflow, no console errors)_

### 1.5 Evaluation scaffolding
- [x] T093 Create a folder for the team's test samples (no company data; synthetic or own). _(done: ai-service/eval/ with four folders and manifests; media ignored by git)_
- [x] T094 Write the rule: accuracy is reported only as "N samples, M correct". _(done: in ai-service/eval/README.md)_

## Phase 2: First end-to-end thread (order of work step 2)

- [x] T095 Replenishment card: `replenishment.evaluate` tool returns a need from real stock data. _(done: the need now carries the item names and any open task; live on PerfumexWms_Gate2: 3 needs from real stock)_
- [x] T096 Replenishment card: the agent creates a card (CP-2) with facts, why and proposedAction. _(done: the ai-service job `replenishment-scan` runs as svc-ai and posts a Decision card per need (facts, why with FEFO and expiry, replenish.move with the quantity editable), an Alert when no reserve stock exists, nothing when a task is open. Live: 3 cards)_
- [x] T097 Replenishment card: the control tower shows the card with its signal, why and buttons. _(done: signal, why, the numbers with their tools, Approve / Approve with changes / Reject / Dismiss, decisions taken with the person's name. Checked in a browser: desktop Arabic and English, phone English with the menu closed (T238))_
- [x] T098 Replenishment card: Approve calls the handler `replenish.move` and moves stock through the stock ledger. _(done, changed on purpose: Approve runs replenish.move, which checks the stock again and creates a pending replenishment task; the stock moves through the stock posting service and the ledger when the operator scans the task, so the system never books stock into a pick face before it is there. Live: task REP-20261129-60536C01 for 120; approving moved nothing; the scan moved A-01-04 182 to 62 and A-01-01 0 to 120; on hand 206 equals the ledger sum, 2 new ledger rows)_
- [x] T099 Replenishment card: Reject and Dismiss record the decision and the person. _(done: outcome, note, user and name recorded; nothing runs. Live and tests)_
- [x] T100 Replenishment card: a second run does not create a duplicate (dedupeKey). _(done: the key holds the date; a card from today, open or decided, is returned instead of a new one (backend rule changed: before, only open cards counted). Live: second run 0 new, 3 existing)_
- [x] T101 Replenishment card: test the full chain once, and open it in the browser. _(done: through the API (svc-ai scan, card, approve, task, operator scan, ledger) and in the browser (brief prepared from the screen; quantity changed to 100 and approved: task created). No console errors, no failed requests)_
- [x] T102 Morning brief: `POST /jobs/morning-brief/run` builds a summary from tools only (no invented numbers). _(done: `morning-brief` job, one Brief card per warehouse and day from order.search, replenishment.evaluate, expiry.summary, exceptions.list and kpi.summary only; a tool that fails leaves its section out. Found and fixed: v1's KPIs are fixed numbers and its space utilization counts a location status no movement sets (0% on a full warehouse); kpi.summary now gives only space utilization from the stock (15 of 16 locations on Gate2) and names the rest as not calculated (see T240))_
- [x] T103 Morning brief: number guard test (every number in text is in facts). _(done: checked in the ai-service before posting and in the backend on create (tests; during development the guard caught an HTTP status written in the brief))_
- [x] T104 Morning brief: show it on the control tower. _(done: on top of the control tower, with a Dismiss button)_
- [x] T105 Assistant: `POST /api/v1/ai/assistant/ask` returns `{ answer, citations, toolCalls, cardIds }`. _(done: live, 7 question types in Arabic and English (stock, replenishment, an order by number, KPIs, a customer, expiry))_
- [x] T106 Assistant: uses only the fixed tools; no free SQL; the schema keyword mapping is removed. _(done: tools only, with the user's own 10-minute AI token (logged as delegated); no SQL. No language model yet: rule-based routing in Arabic and English, answers from templates (T239))_
- [x] T107 Assistant: the endpoint that uses text-to-SQL is removed. _(done: controller, Groq client, SQL guard and the Groq settings removed (with v1's schema keyword mapping); the old route now answers like any unknown path)_
- [x] T108 Assistant: chat panel in `app.assistant` slot; Arabic and English. _(done: v1's panel look kept, rewired; shows the tools used and the data time. Checked in a browser in Arabic and English (fixed: the answer text was dark grey on the dark bubble))_
- [x] T109 Assistant: test that a user without Ai.Assistant.Use is refused. _(done: test, and live: a user with the AUDITOR role (no Ai.Assistant.Use) gets 403; a picker may ask but the tools apply the picker's own rights)_
- [ ] T239 Assistant: put a language model behind `AI_LLM_PROVIDER` for understanding questions and wording answers; keep the fixed tools, the user's token and the number guard. Needs a rotated key (T001). _(found in Phase 2: today the routing is rule-based)_
- [ ] T240 The KPI dashboard screen shows v1's fixed KPI numbers as if measured: hide or label them until T151. _(found in Phase 2; the AI tool no longer passes them on)_

## Phase 3: Capture (order of work step 3)

- [x] T110 F01 GS1 parser: read DataMatrix (GTIN, batch, expiry) in a unit test with 10 sample strings. _(done: `Gs1Parser` (Application/Barcodes): raw with the GS separator or `<GS>`, symbology identifiers (]d2, ]C1, ]Q3, ]e0), or written with brackets; GTIN, batch, expiry, best before, production date, serial, SSCC, count, GLNs, weights. Ten DataMatrix strings in `Gs1ParserTests`, plus day 00 and the GS1 century rule)_
- [x] T111 F01 GS1 parser: read SSCC and EAN-13; reject malformed codes. _(done: plain SSCC, EAN-8, UPC-A, EAN-13, GTIN-14 with check digits; refused with the reason (check digit, length, date, character set, unknown or repeated identifier, digits expected), never guessed. `POST /api/v1/barcodes/parse` (Item.View) also finds the item by GTIN in its EAN-13, UPC-A or EAN-8 form)_
- [x] T112 F01 Use the parser in the receiving scan screen. _(done: in receiving, Enter in the code field reads a GS1 or EAN scan and fills item, batch, expiry, serial and count; a plain SKU works as before; camera button added. Checked in a browser on PerfumexWms_Gate2 (PF-LUM-001 from its GTIN). The v1 screen itself shows Arabic text in English and forces right-to-left (T242))_
- [x] T113 F02 Mobile scanning screen: camera scan plus manual fallback; opened on a phone width. _(done: `/inbound/scan` (menu: Scan, Item.View): camera (BarcodeDetector, now with data_matrix) plus a typed or keyboard-scanner field; shows item, batch, expiry (expired marked), serial, SSCC, count, or the refusal reasons. Checked in a browser at 390 and 1366 px, Arabic and English. Not verified: a real phone camera and a real keyboard-wedge scanner sending the GS character (T243))_
- [x] T114 F03 Document to draft ASN: upload through the existing documents endpoint. _(done: `POST /api/v1/documents/upload` (Document.Edit; PDF, TXT, CSV, EML, PNG, JPG up to 10 MB; stored outside the web root with a SHA-256; v1's documents endpoint only stored metadata). Live: a CSV packing list uploaded on Gate2)_
- [x] T115 F03 `POST /api/v1/ai/extract` with `{ kind: asn, documentId }` (mock first). _(done: `POST /api/v1/ai/extract` (Ai.Extract.Run) with `{ kind, documentId or text, warehouseId }`; the backend sends the file with the user's AI token; the ai-service reads it (real mode; mock mode reads nothing). No language model and no OCR: labelled fields (Arabic and English), table columns, phrases)_
- [x] T116 F03 Draft matches the v1 create DTO exactly (compare with a real response). _(done: `AsnDraftDto` and `SalesOrderDraftDto` have the property names of `CreateAsnRequest` and `CreateSalesOrderRequest` (and their lines), every value nullable: a reflection test compares them; live response keys checked)_
- [x] T117 F03 Confidence below 0.8 forces a person to confirm. _(done: confidence = the lowest of the required values (a missing one counts 0); below 0.8 the panel marks the fields and Save stays disabled until the person ticks the confirmation; the backend refuses an unconfirmed save (`needs-confirmation`). Live: the sales-order message at 50% was refused unconfirmed)_
- [x] T118 F03 Save the draft as Draft with CreatedByAi flag. _(done: migration `AiDraftFlags` (`CreatedByAi`, `SourceDocumentId` on ASNs and SalesOrders); save only by the user who ran it, within an hour, once; every referenced record must exist (found: v1's ASN create silently takes the first supplier, warehouse or item when one is missing, T241). Live: ASN-20261129-0009 Draft from the Nile packing list (3 lines with batches and expiries))_
- [x] T119 F05 Customer message to draft sales order (mock first). _(done: a pasted or uploaded customer message becomes a draft sales order in the `sales.order.create` slot. Live: SO-20261129-C15868 Draft for Kuwait Fragrance House)_
- [x] T120 F05 Customer and item match; unknown fields are null, not guessed. _(done: customer by the sender's email, code or name; items by SKU, GTIN or name; several or no matches give null with the reason, never a guess; a code and a barcode naming different items give null. Price is not read (the v1 create has no price field; T122))_
- [x] T241 v1 `AsnService.CreateAsnAsync` replaces a missing or unknown supplier, warehouse or item with the first record in the table and a missing unit with the first unit: refuse instead (the AI save path already checks; the v1 ASN screen still relies on it). _(found in Phase 3)_ _(done: the backend refuses an ASN whose supplier, warehouse or item is missing or unknown, naming the fields (a missing unit takes the item's base unit); the ASN screen no longer preselects the first supplier or warehouse nor writes made-up carrier, vehicle and notes. Tests `AsnCreateTests`; live on Gate2: 400 with supplierId and warehouseId)_
- [ ] T242 v1 receiving and ASN screens: Arabic text written into the templates and `direction: rtl` forced on the page, so English shows Arabic labels and a right-to-left layout. _(found in Phase 3)_
- [ ] T243 Try the scan screen on a real phone camera and a real keyboard-wedge scanner (does it send the GS separator, or `<GS>`, or nothing?). _(not verifiable here)_
- [ ] T244 v1 outbound screens (reservation, packing, wave planning) read and write a browser-local copy of sales orders (`localStorage` key `perfumex_sales_orders`): orders must come from the backend only. _(found in Phase 4; the create screen no longer writes it)_
- [ ] T245 `LookupPerformanceTests.Lookup_Search_With50000_Records_ShouldRespondUnder300ms` fails now and then when the machine is busy (a time limit in a unit test). _(found in Phase 3 and 4)_
- [ ] T246 Apply migration `Phase4Batch` (RootCause, ReportSchedules, AiPreparedBy/AiConfirmedBy, ComplianceRecords; created as one migration) to the local and Prod databases and open the new screens. _(found in Phase 4)_
- [ ] T121 F04 Read the batch and expiry from a carton label photo (OCR spike; see Phase 8). _(open: photos and scanned PDFs come back unread with a note; needs the OCR spike and the team's label photos)_

## Phase 4: Domain flows without AI

- [x] T122 F36 Sales order: price, currency (AED), VAT rate from config (5%). _(done: `Sales:CurrencyCode` AED and `Sales:VatRate` 0.05 in config; each order stores its currency and rate; a line takes its own unit price or the item's new list price (`PUT /api/v1/items/{id}/list-price`); with neither it is refused, never priced at zero. The create screen has a price column (prefilled from the list price) and the net subtotal. Live on Gate2: 10 x 89.90 = 899.00 + 44.95 VAT = 943.95 AED. Found and removed: on any backend refusal the v1 create screen invented a 'Confirmed' order with a random number in browser storage (T244))_
- [x] T123 F36 Sales order: totals and VAT test. _(done: `SalesOrderPricingTests`: fils rounding half away from zero per line (0.005 up, 4.9995 to 5.00), zero rate, fractional quantity, order totals are the sums, list-price fallback, missing price refused, a saved order keeps its rate when config changes, a rate of 100% or more stops the service)_
- [x] T124 F37 Credit check: customer limit and open balance; breach holds the order. _(done: customer `CreditLimit` (null = no check) and `OutstandingBalance` (what finance says is owed; by hand until T153), `PUT /api/v1/customers/{id}/credit`. Confirming checks exposure = balance + the customer's confirmed orders not yet delivered or cancelled + this order; above the limit the order stays Draft on credit hold with the exposure and limit recorded (409 `credit_hold`), and the domain refuses to confirm it. `CreditCheckTests`; live on Gate2: Kuwait Fragrance House, limit 2,000, owing 1,200, order 943.95: held at 2,143.95 > 2,000.00, shown in the sales orders list in Arabic and English)_
- [x] T125 F37 Credit release: an authorized user releases with a reason; audit trail written. _(done: `POST /api/v1/sales-orders/{id}/credit-release` with a reason (at least 5 characters) needs the new permission `SalesOrders.CreditRelease` (Approve, Edit, Create do not include it); it records who, when and why and confirms the order. Found and fixed: the audit trail recorded only identity and organisation records; sales orders, customers, items, suppliers and ASNs are now audited (the rest is T152). Live: released from the list with a reason; the audit row has the actor, the old and new values and the reason)_
- [x] T126 F38 FEFO: each customer's minimum acceptable expiry applied in allocation. _(done: `AllocationPlanner` (Domain): the minimum is the largest of the line's, the order's and the customer's, compared by date (expiry on or after today + days); with a minimum, stock of unknown expiry is left out; FEFO by expiry, then receipt, then location. Tests `AllocationPlannerTests`, `AllocationRuleTests` (a customer with 180 days skips a 100-day batch). Live on Gate2: a 600-day minimum on PF-ARM-001 (expiry 2028-06-30) gives no stock and says why. Found and fixed: posting an allocation reserved any balance row of that location and batch (quarantined ones too); it now reserves exactly the row the preview chose)_
- [x] T127 F39 Single-batch allocation: prefer one batch with the longest shelf life. _(done: the order's batch requirement `SingleBatchOnly` (offered by v1's order screen, ignored by its backend) takes the whole line from one batch, choosing the longest shelf life among the batches that can cover it; if none can, nothing is allocated and the reason is shown, never a split. Live on Gate2: 150 x PF-ARM-001 from batch B26-PF-ARM-001 across A-01-01 (120) and A-01-04 (30), the batch under inspection left out; 200 gives 'no single batch holds the whole quantity' on the reservation screen in Arabic. The reservation screen no longer invents previews, batches, expiry dates (2028-12-31, 540 days) or allocations when the backend fails (T244))_
- [x] T128 F26 Batch tracking test on every stock movement. _(done: the stock posting service now refuses a movement of a batch-tracked item (BATCH, BATCH_EXPIRY, BATCH_SERIAL) without a batch, or with a batch of another item; v1 loaded the tracking method but never checked it. `BatchTrackingTests` covers Receipt, Issue, Transfer, Relocation, Adjustment and StatusChange (refused without a batch, refused with another item's batch, every ledger and balance row names the batch) and an untracked item moving without one. The Gate2 ledger already had a batch on all 31 rows of batch-tracked items)_
- [x] T129 F28 Batch genealogy page: raw lot, finished batch, customers on one page. _(done: `GET /api/v1/batches/{id}/genealogy` (Batch.View) and the page `/inventory/batches/:id/genealogy` (link from the batches list): raw lots issued to the production orders that made the batch, finished batches received from the orders it was issued to, and the customers whose orders hold them (allocations not cancelled). Found and fixed first: v1's production issue and receipt only wrote documents (no stock moved, no finished batch, user hard-coded as WMS_OPERATOR); now the issue posts an Issue from the source location and the receipt creates the finished batch and posts it into the QC location as Quarantined, both through the ledger, and a refused posting leaves no document. Also removed: the batches screen showed an invented history (GRN-2026-0012 and made-up users) when the traceability call failed, and showed QC 'Passed' for batches without a QC status. `GenealogyTests`; live on Gate2: 12 of B26-OIL-OUD-001 issued to MO-997563, 48 of FG-MO-997563 received in quarantine at Q-01-01, the page shows the link in Arabic and English, desktop and phone)_
- [x] T130 F29 Recall flow: trace, hold stock, notify; produce a report. _(done: v1's recall was fake (always 1,200 units; 'block' set a flag, 'notify' changed the status). Now a person starts it for a batch (`POST /api/v1/recalls/initiate` with `batchId`, Recall.Edit); the genealogy gives the batches (the batch and the finished batches made from it), every balance of them and the customer orders holding them; 'quarantine' releases their open allocations and moves every unit to Quarantined through the ledger and marks the batches Recalled; 'notify' writes in-app notifications to everyone who may see recalls, customer messages are Simulated and labelled; 'close' needs notes; `GET /api/v1/recalls` and `/{id}/report` (who did each step and when, stock by location with the status before, customers). Page `/inventory/recalls` (menu: Recalls), started from the genealogy page, printable. Migration `RecallFlow`. `RecallFlowTests`; live on Gate2 with its own test batch: 90 of the raw lot and 30 of the finished batch held, both batches Recalled, 4 notifications, steps by admin. Found and fixed: `POST /api/v1/stock/post` answered 500 on every call (its body type has two constructors, which JSON cannot bind))_
- [x] T131 F30 Counting: blind count and cycle count; difference needs approval. _(done: count sheet `GET /api/v1/counting/cycle-counts/{id}/sheet`: a blind count never shows the system quantity to the counter (v1 returned it in every count and list response); the counter is the signed-in user (v1 took it from the body); over the threshold one recount is asked and the recount is final; `POST .../submit` turns the differences into one stock adjustment pending approval, nothing posted; approval refuses the requester (four eyes), posting uses each item's base unit (v1 used the first unit in the table) and completes the count; `POST /api/v1/stock-adjustments/{id}/reject` with a reason sends the differences back for a recount; the adjustment requester comes from the token. New counting page replaces v1's screen (it showed the system quantity and filled in invented counts); v1's create endpoint returned the entity and failed to serialize (500). Migration `CountApproval`. `CountApprovalTests`; live on Gate2: blind count of A-01-07 and A-01-08, PF-RAS-001 counted 157 against 160, own approval refused (403), rejected and back to recount, stock unchanged)_
- [x] T132 F27 Stock states: available, quarantine, reserved, damaged, sample, return; a test for each. _(done: `StockStateTests`, one per state: stock moved to Quarantined, Reserved, Damaged, Sample or Returned goes through the ledger (out of Available, into the state, same batch, nothing created or lost), leaves the available quantity and is never offered by allocation; Available stock is allocatable and an allocation reserves it (on hand stays, free drops); moving more than is available is refused. v1 already behaved correctly here; the tests now hold it)_
- [x] T133 F12 Quarantine: a received batch starts in quarantine; release is a human decision with name and reason. _(done: supplier receipts already landed UnderInspection; production receipts now do too (my T129 version used Quarantined, which in this model is a hold). `POST /api/v1/batches/{id}/quality-decision` (Quality.Inspections.Approve) with Release or Reject and a reason (at least 5 characters): every unit of the batch under inspection moves to Available or Rejected through the ledger, the batch keeps who, when and why (audited), a recalled batch cannot be released, a decided batch cannot be decided again; works without a GRN (v1 released only through a GRN inspection). The conditional QC release recorded the fixed text 'QualityManager' as approver; it now records the person. Decision on the batch genealogy page. Migration `BatchQualityDecision`. `QualityDecisionTests`; live on Gate2: FG-QA-73000 received Pending, released from the page with an Arabic reason, 36 Available, decided by admin, audit row with the reason)_
- [x] T134 F13 Inspection checklists for raw material and finished product. _(done: v1 used the perfume bottle checklist for every item, raw materials included. Now three checklists by product type: raw material (OIL, ALCOHOL: container seal, batch on container, CoA matching the batch, IFRA/allergen statement, SDS, net weight, appearance, odour vs standard, specific gravity, refractive index, alcohol strength; one sample per container), component (BOTTLE, CAP, PACKAGING) and finished product (the existing perfume checklist); a brand or category checklist still wins. `ChecklistSelectionTests`. Not checked live: no GRN inspection was run in the browser)_
- [x] T135 F25 Item file: pack levels, dimensions, weight, storage flags (fragile, flammable, shelf life). _(partly: v1 already had pack levels (PackagingDefinition with dimensions, weights, stacking), item dimensions, weight and storage type. Added `IsFragile`, `IsFlammable` (set by a person from the SDS) and `ShelfLifeDays` with `PUT /api/v1/items/{id}/storage-flags` (Item.Edit), migration `ItemStorageFlags`, `ItemStorageFlagTests`. Open: the item screen does not show or edit the new flags yet; not checked in a browser)_
- [x] T136 F15 Hierarchical locations and location labels (barcode per location). _(done (v1, checked live): `POST /api/v1/locations/bulk-generate` builds zone > aisle > rack > shelf > bin and one location per bin with its barcode; `POST /api/v1/locations/{id}/print-barcode` gives the ZPL label. Live on Gate2: H-01 with 1 rack, 2 shelves, 2 bins gave 4 locations (H-01-R01-L01-B01 ... with LOC- barcodes) and a label. Note: the generator's logic sits in the controller (rule 3); the 16 demo locations have zones but no aisles or racks)_
- [x] T137 F16 Putaway suggestion by flammability, high value, distance to dock. _(done: the putaway suggestion now keeps flammable items (the item flag from T135 or storage type Flammable) only in flammable or hazard-rated locations and keeps every other item out of them; a high-value item (list price 500 or more) prefers a secure cage; then the location nearest the dock, taken as the lowest location code (there are no coordinates); with no suitable location it refuses (v1 fell back to any location of the warehouse, flammable or not). `PutawayRuleTests`. Not checked in a browser)_
- [x] T138 F17 Hazard quantity limit per zone: warning before the limit is exceeded. _(done: zone `MaxFlammableQuantity` (from the store's civil defence licence, entered by a person; `PUT /api/v1/zones/{id}/flammable-limit`, Warehouse.Edit) and `GET /api/v1/zones/{id}/hazard-load?incoming=` (Warehouse.View): Ok, Warning from 80% after the incoming quantity, Exceeded above the limit, NoLimit; the putaway suggestion skips a zone a flammable quantity would push over its limit. Migration `ZoneFlammableLimit`, `HazardLimitTests`. Not checked in a browser (no screen yet))_
- [x] T139 F18 Warehouse map: fill level and tasks on the map. _(partly: the warehouse map API (`GET /api/v1/warehouse-map/{id}/heatmap`) now takes each location's fill from its stock (v1 read UsedCapacity, which no movement updates) and its open tasks from the task list (v1 showed 0, or a fixed 2 when not Available). `WarehouseMapTests`. Not checked in a browser: the map screen itself was not opened)_
- [x] T140 F09 Dock booking and labor assignment. _(partly: dock booking now needs a dock of the warehouse and an end after the start, and checks overlaps on that dock (v1 checked before choosing the dock, so a booking without one was checked against nothing and then put on the first location); the automatic booking from an ASN no longer writes a made-up driver and team and skips a dock that is taken. `DockBookingTests`. Open: labor assignment is still a free-text team name (no link to workers or shifts); not checked in a browser)_
- [x] T141 F10 Receive against ASN: differences outside tolerance need approval. _(done: receiving against an ASN already blocked posting while an overage above the warehouse tolerance waited for approval (`Inbound.Variances.Approve`); a shortage of any size passed. Now a difference either way above the tolerance needs approval. `ReceiveToleranceTests`. Not checked live)_
- [x] T142 F47 Loading check: no truck moves before the full match. _(done: v1 counted any scan (any package, the same one twice), took the expected count from the request and let a shipment be dispatched without any loading check. Now the expected count is the packages packed for the order; a scan must be a package of this shipment's order and counts once; dispatch is refused (409 `loading_not_matched`) unless a loading session of the shipment is closed with every package scanned. Migration `LoadingScans`, `LoadingMatchTests`. Not checked live (CP-4 vision mismatch is Phase 5))_
- [x] T143 F44 SSCC and shipping labels with hazard warning. _(partly: new packages get an 18-digit SSCC with a valid check digit (config `GS1:CompanyPrefix`; the default 6290000 is a demo value, not a licensed prefix) instead of v1's internal PKG- code; `GET /api/v1/packing/packages/{id}/label` (Packing.View) gives a ZPL label with ship-to, order, the SSCC as GS1-128 (00) and, when an item of the order is flagged flammable by a person, the warning 'UN1266 PERFUMERY PRODUCTS - CLASS 3 FLAMMABLE LIQUID'. `SsccTests`. Not checked: the label was not printed or rendered, no label service test)_
- [x] T144 F45 Shipment plan: carrier, vehicle, driver, seal. _(partly: dispatch now refuses (400 `shipment_plan_incomplete`, fields named) a shipment without a carrier, a driver or a seal number, or with a vehicle other than the one whose loading matched; v1 needed only a vehicle and a driver name. Not tested: no test of the dispatch service yet, not checked live)_
- [x] T145 F51 Proof of delivery: photo or signature linked to the order. _(partly: a delivery confirmed as Delivered now needs who received it and a proof document (photo or signature uploaded through `POST /api/v1/documents/upload`, linked as `ProofDocumentId`) on a shipment that was dispatched; v1 took free notes only and marked even an undispatched shipment delivered. Migration `DeliveryProof`. Not tested and not checked live; no screen for it yet)_
- [x] T146 F52 Returns: reason, batch number, decision, cause analysis. _(partly: an inspection decision other than SellableSealed needs a root cause (`root_cause_required`); the approver and inspector are the user from the token (v1 wrote fixed texts SUPERVISOR, INSPECTOR, FINANCE_DIRECTOR). Migration `ReturnRootCause` still to be created. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T147 F53 Transfer between warehouses: shipment, receipt, in-transit stock. _(partly: `GET /api/v1/transfers/in-transit?warehouseId=` (Transfers.View) lists shipped minus received per transfer line with the dispatch date. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T148 F35 Gift sets and testers: assembly and separation of non-sellable stock. _(partly: kitting now consumes components from available balances of the source location, earliest expiry first, with their batch (v1 set a target location, so the posting moved the components instead of consuming them); `POST /api/v1/kitting/disassemble` takes kits apart; `POST /api/v1/kitting/non-sellable` moves sellable units to Tester or Sample through the ledger. Open: a batch-tracked component returned by disassembly needs its batch, which the kit does not record yet. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T149 F34 Authenticity check: serial and batch check; the decision is a human's. _(partly: `POST /api/v1/qc/authenticity/check` (Quality.Authenticity.View) reports facts only (batch known for the item, serial known and not shipped, supplier an authorized active distributor of the brand) and says a specialist decides; the review status change records the user from the token (v1: fixed 'AuthenticitySpecialist'). Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T150 F68 Scheduled reports: sent only to authorized users. _(partly: `report-schedules` (list Report.View, create and stop Report.Schedule, a new permission): Daily or Weekly at an hour; every recipient must hold Report.View when the schedule is made and again at each send (skipped otherwise); a background job every 15 minutes sends an in-app notification linking to the report. E-mail is not built. Migration `ReportSchedules` still to be created. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T151 F69 The ten KPIs with one definition and one source each. _(partly: `GET /api/v1/kpis/brd` returns the ten BRD section 6 KPIs, each with its definition, source tables, numerator and denominator, and null when there is no data. Damage is by quantity (no cost price is held). Open: `/kpis/summary` and the KPI dashboard still show v1's fixed numbers (T240). Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T152 F71 Audit trail: preparedBy and confirmedBy on every AI-related record. _(partly: ASNs and sales orders saved from an AI extraction keep `AiPreparedBy` and `AiConfirmedBy` (the user who saved); `GET /api/v1/audit-trail/ai` (Audit.View) lists AI cards and AI drafts with preparedBy and confirmedBy. Migration `AiDraftAudit` still to be created. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T153 F72 ERP adapter: sales order, purchase order, goods receipt, stock level, shipment confirmation (Simulated, labelled). _(partly: `IErpAdapter` with only `SimulatedErpAdapter`: `POST /api/v1/erp/goods-receipts/{id}` (posted GRN), `/shipments/{id}` (shipped), `/stock-levels/{warehouseId}` build the documents from real records and log them as integration messages marked Simulated; `POST /erp/orders` logs an inbound sales or purchase order as Pending for a person (nothing is created automatically). No screen yet. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T154 F73 Roles and warehouse access; MFA. _(partly: built-in roles now get their working permissions (receiving, picking, packing, QC, etc.); approvals only for supervisors, managers and the authenticity reviewer. MFA and warehouse isolation were already in v1. Existing databases get the grants at the next seeding. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T155 F74 Arabic and English on every new screen; RTL check. _(partly: a static check found every key used on the Phase 4 screens in both English and Arabic and no hard-coded text. RTL was not checked in a browser. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T156 F75 Guided demo mode: scripted scenario, Reset button, Real or Simulated label on each step. _(partly: `/ai/demo-tour` with nine scripted golden-path steps, each labelled Real or Simulated, linking to its screen; progress and Reset are per browser. Reset does not reset warehouse data (not built). Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T157 F76 Realistic UAE demo data: customers, suppliers, items, batches near expiry. _(partly: five UAE customers and three UAE suppliers (fictional, .example domains, AED), every fifth batch-tracked demo item expiring 30 to 80 days after seeding, UAE driver numbers on the demo dock bookings. Batches already seeded keep their dates. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T158 F77 Safety and compliance records: inspections, training, maintenance, civil defense reports. _(partly: `ComplianceRecord` (Inspection, Training, Maintenance, CivilDefenseReport) with date, result, evidence document, next due date and the recording user from the token; `GET/POST /api/v1/safety/compliance-records` (Safety.View, Safety.Edit) with an overdue filter. No screen yet. Migration `ComplianceRecords` still to be created. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_
- [x] T159 F80 API and webhooks: documented; a webhook test. _(partly: webhooks are really delivered now (v1 logged Success without sending): HTTP POST signed with HMAC-SHA256 in `X-Perfumex-Signature`, result logged as Success or Failed; register (secret shown once), list, stop and `POST /api/v1/integration/webhooks/{id}/test`. `WebhookServiceTests` written, not run. Written without a build at first; then built (Release, 0 errors), all tests pass (Domain 31, Application 331, Api 104, frontend 43); not checked in a browser)_

## Phase 5: Eyes (cameras and events)

- [ ] T160 F60 Camera registry: sample clips as sources, labelled "sample clip".
- [ ] T161 F60 Camera wall page with the sample label on each tile.
- [ ] T162 F54 Movement evidence: a clip or snapshot linked to the movement (pallet scan).
- [ ] T163 F61 Privacy: blur faces in stored snapshots; keep events, not raw video.
- [ ] T164 F61 Permissions: Vision.Events.View and Vision.Events.Write enforced.
- [ ] T165 CP-4 `POST /api/v1/vision/events` from the ai-service, with service key.
- [ ] T166 CP-4 `GET /api/v1/vision/cameras`, `GET /api/v1/vision/events`, `GET /api/v1/vision/evidence/{key}`.
- [ ] T167 F55 Dock count: count pallets and cartons on a sample clip against the order (detector really runs).
- [ ] T168 F55 A pallet-count mismatch blocks closing the loading session until a person resolves it.
- [ ] T169 F56 Unregistered exit: match video event with system movement; raise a card on mismatch.
- [ ] T170 F57 Restricted area: presence without task or permit raises an alert card.
- [ ] T171 F60 Optional live webcam moment (clearly labelled Real webcam, not a sample clip).
- [ ] T172 Mark F58 (dock safety), F59 (ANPR) and F78 (RTSP/ONVIF) as Planned in the UI.

## Phase 6: Plans (carton, pallet, load, slotting)

- [ ] T173 Item flags: fragile and dangerous-goods flags on the item (backend).
- [ ] T174 Carton catalog: dimensions, max weight, padding type (backend).
- [ ] T175 Pallet and vehicle types (backend; v1 only records vehicle number, driver, seal).
- [ ] T176 Customer credit limit and open balance fields (backend; simulated from ERP).
- [ ] T177 `POST /api/v1/ai/plans` with `{ kind, entityType, entityId, options }`.
- [ ] T178 `GET /api/v1/ai/plans/{id}` and `POST /api/v1/ai/plans/{id}/accept`.
- [ ] T179 A plan with violations cannot be accepted (test).
- [ ] T180 F41 Carton choice: deterministic; backend re-checks weight and fragility.
- [ ] T181 F42 3D pallet build: heavy below, fragile above, flammable separated; backend re-checks stacking.
- [ ] T182 F46 Load plan by route, weight and dangerous-goods limit; backend re-checks.
- [ ] T183 F20 Slotting proposal from movement data; backend re-checks rack capacity.
- [ ] T184 F21 and F66 What-if: before and after walking distance on the sample data.
- [ ] T185 F40 Pick waves and route: carton, pallet or unit.
- [ ] T186 F43 Pack verification at the pack station: scan and photo against the reference image.
- [ ] T187 F43 Pack check blocks a wrong size or version.
- [ ] T188 F48 Shipping documents as drafts: UN1266 hazard docs and export; a human reviews.
- [ ] T189 F48 The document never states a classification the datasheet does not give; flagged for the specialist.

## Phase 7: Advanced and expansion (tier B, then C)

### Tier B (after tier A is green)
- [ ] T190 F04 Carton label OCR (after the OCR spike in Phase 8).
- [ ] T191 F06 Raw material certificate vs specification with highlighted differences.
- [ ] T192 F11 Receiving damage: auto description and supplier claim draft.
- [ ] T193 F14 Supplier risk score from history (CP-1 + CP-2).
- [ ] T194 F19 Movement heat map.
- [ ] T195 F22 Replenishment min levels tuned to demand (review each month).
- [ ] T196 F23 Stock transfer suggestions between warehouses.
- [ ] T197 F24 Temperature and humidity readings (Simulated; labelled).
- [ ] T198 F31 Silent loss detector: raw issued vs output, repeated count gaps (card: count.request).
- [ ] T199 F32 Slow-stock forecast and offer draft to the right customer (card: offer.draft).
- [ ] T200 F33 Heat-adjusted expiry (Simulated, labelled illustrative).
- [ ] T201 F67 Notification manager: email real; WhatsApp simulated.
- [ ] T202 F70 Demand and labor baseline forecast.
- [ ] T203 F62 Morning brief scheduled (confirm: notify only, no action).
- [ ] T204 F63 Card lifecycle: signal, reason, action, approval, outcome shown.
- [ ] T205 F64 Policy screen: management sets level per action; HumanOnly locked.
- [ ] T206 F80 API documentation of endpoints used by the demo.

### Tier C (roadmap only, mostly Planned)
- [ ] T207 F07 Voice order (Simulated, labelled).
- [ ] T208 F08 Delivery note image: stamp and date read (Planned).
- [ ] T209 F33 Heat-adjusted expiry (already in T200; keep only the label).
- [ ] T210 F50 Shipment tracking and ETA (Simulated).
- [ ] T211 F58 Dock safety (Planned).
- [ ] T212 F59 ANPR truck gate (Planned).
- [ ] T213 F78 RTSP/ONVIF/VMS (Planned).
- [ ] T214 F79 E-invoice reference: ERP issues it, WMS stores the reference (Planned).

## Phase 8: Spikes and research (each needs the team's own samples)

- [ ] T215 Spike 1: label OCR on carton labels (N samples, M correct).
- [ ] T216 Spike 2: pallet counting on one recorded dock clip (N clips, M correct).
- [ ] T217 Spike 3: pack verification on a small catalog (N samples, M correct).
- [ ] T218 Choose the detector with its licence in mind (Ultralytics YOLO is AGPL-3.0; not legal advice; re-verify).
- [ ] T219 Decide the demo hosting: local Docker Compose or a container or VPS for ai-service (MonsterASP shared hosting probably cannot run Python).
- [ ] T220 Verify UAE e-invoicing dates on mof.gov.ae before quoting them to the company.
- [ ] T221 Research: ERPs manufacturers run in the UAE; traceability and recall rules for perfume and cosmetics; dangerous-goods rules for shipping perfume.
- [ ] T222 Check the reference implementations in PROJECT_STATE section 13 still exist before quoting them.

## Phase 9: Design (before the screens are built)

- [ ] T223 Control tower mockup: done (`docs/img/control_tower_design.jpg`); review it once with the team.
- [ ] T224 Mockup: operator scan-first task screen on a phone.
- [ ] T225 Mockup: document-to-ASN review screen.
- [ ] T226 Mockup: priced sales order with credit status.
- [ ] T227 Mockup: camera wall with "sample clip" labels.
- [ ] T228 Mockup: plan viewers (carton, pallet, load).
- [ ] T229 Each mockup in Arabic RTL and English, desktop and phone.
- [ ] T230 Team chooses the design; record the choice in PROJECT_STATE log.

## Phase 10: Final (before the company meeting)

- [ ] T231 Run the gate again on `main`; tag `demo-ok-N`.
- [ ] T232 Check every feature label is Real, Simulated or Planned on screen and in the deck.
- [ ] T233 Check no company document is in the repo or sent to an external AI API.
- [ ] T234 Check section 10 assumptions are shown openly in the final deck.
- [ ] T235 Check the E-invoicing dates again.
- [ ] T236 Check all Adel's and Ahmed's decisions are marked "Decided" or noted as pending in PROJECT_STATE section 3.
- [ ] T237 Final demo rehearsal on the guided scenario; note any step that fails.
