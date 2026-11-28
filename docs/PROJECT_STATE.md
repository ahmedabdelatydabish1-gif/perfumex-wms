# PROJECT_STATE: H.Hunters B2B Perfume WMS with AI (Demo v2)

Last updated: 2026-11-28 (Adel + Claude), v2.4. Update after every decision or milestone. Edit the sections in place; append one line to the Log at the bottom (date, initials, what). Link to files instead of copying them.

## 1. Where we are
- Phase: Demo v2. The company gave the team a free work period to modify, improve or redo the system. No report is due. The next contact is a final meeting when we finish. The manager (Mr. Muhannad Al-Sheikh) and his assistant (Ms. Taqa Ghazi) cannot be asked questions meanwhile, so open points become recorded assumptions (section 10).
- Goal: convince a UAE manufacturer that also sells: one scenario that really works end to end, with scanning and an agent doing the typing, not a list of screens.
- Team: Adel Saeed and Ahmed Abdelati. One private GitHub repo (`ahmedabdelatydabish1-gif/perfumex-wms`), created by Ahmed; Adel is a collaborator. It holds v1 with its full history (336 commits on 27 Nov), one branch (`main`), and CI. Both engineers work on everything, usually together on a shared screen (Adel is strongest in AI, Ahmed has web and backend experience). Each has a Claude Project with the same instructions and files, plus Claude Code on the repo; this file and CLAUDE.md keep them in sync.
- Way of working (v2.4, 28 Nov): one team, no lanes and no required pull requests; either of you changes anything. Section 9 has the few rules (pull first, small commits to `main`, one person at a time on migrations). The AI plugs into the system through `docs/AI_HOOKUP.md`. The 80 features are in `docs/FEATURE_CATALOG.md`. The control tower screen is drawn in `docs/design/control_tower_design.png`.
- v1 was built by an agent following `TASKS.md` (432 tasks, all ticked) written from a ChatGPT-made `PROJECT_PROMPT.md`. No third person has reviewed it. Treat it as unreviewed.

## 2. Feedback from the 27 Nov meeting (reported by Adel from memory; NOT in writing)
- They expected better than what they saw; they want a system that can compete in the market, so it can be shown to companies and win a client.
- Target customers: large manufacturers/companies with their own warehouses; the manufacturer is also the seller. The team should have researched how UAE factories run their systems.
- They want all of this handled with modern methods and AI.
- They noticed manual data entry, although barcode scanning and an agent could do it.
- The BRD was only a starting point; they expected the team to research and do better.
- They gave one more chance to modify, improve or redo.

## 3. Decisions
Already told to the company in Report 04 (24 Nov); keep consistent, or tell them when we change:
- The assistant (chatbot) only reads and answers. The agent works in four tool levels: read, preview (dry run), propose (needs human approval), forbidden. The agent also prepares and sends reports and manages the notification system (suppliers, customers, managers). Everything, including chat, agent, menus and the CCTV idea, follows per-user permissions. Report 04 also said CCTV is not shown in the demo: that is superseded by the decision of 2026-11-27 night below (cameras are in the demo as sample clips). Tell the company at the final meeting.

Decision log (date | decision | status):
- 2026-11-27 | Stay in the existing repo: no new repo and no history rewrite (it is private; rotate the secrets instead). Tag the current `main` as `v1-baseline` so v1 stays available as a fallback demo. Work for v2 is committed to `main` in small steps (a short branch only for risky work). Keep the platform (auth, MFA, permissions, audit, ledger, CI, tests); rebuild the product layer on top: the UI for the key flows, the AI layer, the manufacturer-seller domain, the ERP connector. Rewrite a module only if it fails the gate in section 9. | Recommended by Claude. Becomes decided when Adel and Ahmed write "Decided" here.
- 2026-11-27 | The repo (CLAUDE.md, docs/) is the shared source of truth; each Claude Project is a private workspace. | Recommended; same.
- 2026-11-27 | Design first: interactive mockups of the key screens are made and chosen before they are implemented. | Recommended; same.
- 2026-11-27 night | Cameras are in the demo: sample clips (a few seconds each, filmed small-scale by the team with a few cartons on a desk, or AI-generated; no real company footage and no recording of anything) shown as a camera wall labelled "sample clip", plus an optional live webcam moment. The detector really runs on every clip and the camera page exists in the UI. Real RTSP/ONVIF/VMS stays Planned. Reverses Report 04's "CCTV is not shown". | Decided by Adel in chat; Ahmed to confirm; tell the company at the final meeting.
- 2026-11-27 night | Split of work into an AI lane and an App lane, with `.github/CODEOWNERS`, branches and contract PRs. | SUPERSEDED on 28 Nov (see the 28 Nov line below).
- 2026-11-28 | No lanes, no CODEOWNERS, no required pull requests, no long contract: Ahmed found them too heavy for two people who work together on a demo. Both change anything; one set of Project instructions for both; one short page (`docs/AI_HOOKUP.md`) keeps the AI and the backend names aligned; one person at a time creates EF migrations. | Decided by Adel in chat after Ahmed's objection; Ahmed to confirm.
- 2026-11-27 night | Scope is the 80-feature catalog (`docs/FEATURE_CATALOG.md`): tier A (38) core, tier B (34) advanced, tier C (8) expansion and mostly Planned. The golden path in section 7 is the minimum. | Recommended by Claude because Adel asked for a comprehensive system. Becomes decided when both write "Decided".
- 2026-11-27 night | AI authority levels on top of Report 04's tool levels: Auto (only notifications, reports and drafts), Confirm, Approve, HumanOnly (locked: quality release, dangerous-goods classification, authenticity judgement, stock adjustment posting, recall initiation, truck release). Management sets the level per action; every record shows who prepared and who confirmed. Auto formalizes what Report 04 said about reports and notifications; it adds nothing for stock, orders or quality. | Recommended; same.
- 2026-11-27 night | Mock-first: each side can be built against a mock of the other (`AiFeatures:Provider`, `AI_BACKEND_MODE`) and switched to the real one with a config value; the shared names are in `docs/AI_HOOKUP.md`. | Recommended; same.

Not confirmed (do not treat as decided): technology stack (v1 uses ASP.NET Core + Angular + SQL Server; no company confirmation); which AI parts must be in the demo; base currency; real data availability.

## 4. What exists in v1 (Claude read the final zips and the 23 Nov repo snapshot; it did NOT run them: NuGet is blocked in Claude's sandbox. Run the gate)
- Backend: ASP.NET Core 8; layers Api / Application / Domain / Infrastructure; EF Core + SQL Server, one migration (InitialCreate); JWT + MFA; permissions with [HasPermission] on 56 of 87 controllers; idempotency keys; audit-trail interceptor; stock ledger; Serilog; Dockerfile and docker-compose. 127 test methods (Api 20, Application 86, Domain 21); some need Docker (Testcontainers SQL Server).
- Frontend: Angular 19, standalone components, Angular Material, Tailwind; "Smart Data Entry" controls (searchable selects with server lookups, defaults, quick add; a CI check enforces their use); permission-filtered navigation; barcode-input and camera-scanner components; 7 unit spec files, and no real end-to-end test (the only e2e spec, smart-data-entry, is a placeholder: `expect(true)`).
- CI (`.github/workflows/ci.yml`): backend restore, build, tests with coverage; frontend install and production build; reference-usage check.
- Domain breadth: inbound (ASN, receiving, putaway), batch/expiry/FEFO, quarantine, counting, adjustments, returns, recall, production issue/return/receipt, production warehouse, bulk oils, decanting, labor, safety/HSE, workflows, KPIs, reports, a Companies concept (CompanyId; how far multi-company goes is not checked).
- Docs written by the agent during v1 (`docs/`: security review, release notes, handover checklist, user and admin guides, and others): claims, not evidence. Example: the security review says permissions were verified with [HasPermission]; section 6 item 4 shows 21 controllers without it.
- Hosting: Angular build copied into backend wwwroot and published as one site (Web Deploy to runasp.net); two PowerShell scripts (`deploy-frontend.ps1`, `publish-frontend.ps1`) were added around 24 Nov and not seen by Claude.

## 5. Gaps against the feedback and the BRD
- Shape: v1 is a distributor/importer WMS (brands, authorized distributors, authenticity review, SAR base currency, Egyptian and Saudi demo data). The reported target is a UAE manufacturer-seller: raw materials and packaging, production, finished goods, sales, own warehouses. Production, bulk oils and decanting exist; check how well they chain into batch genealogy (raw lot, finished batch, customers).
- Sales orders have no price, currency, VAT or credit data. BRD FR-10 (credit check before a pick order) is not implemented.
- ERP: the integration module only stores messages (no webhook calls, no processing, API keys unused). There is no ERP connector.
- Manual entry: Smart Data Entry cuts typing in forms, but nothing is scan-first. No GS1 DataMatrix or SSCC parsing (the BRD asks for both), no document reading (OCR), no forecasting, no real notification channel, no agent that acts.
- AI assistant: text-to-SQL on a Groq-hosted model. It loads `database-schema.md`, which is not in the final zip and is not copied to the build output, so the endpoint answers 500 "schema reference is missing" unless the file sits where the code looks for it (`docs/database-schema.md` exists in the repo; whether the deployed server has it is unverified). Its keyword mapping can also pull the Users, Roles and AuditTrail tables into the prompt.
- Data that packing, loading and the credit rule need and v1 lacks (read in the code, not run): a fragility or dangerous-goods flag on the item (v1 has hazard classes on locations only), a carton catalog, pallet and vehicle types (v1 records only vehicle number, driver and seal), customer credit limit and open balance, order prices and VAT. `PackagingDefinition` (levels, dimensions, weights, max stacking) already exists and is the base for cartons and pallets. These are backend items; do them before the packing and credit features.
- No AI-facing seams yet: no tool facade, no card or policy tables, no vision events, no plan storage, no service identity. The v1 routes that tools can wrap do exist (`docs/AI_HOOKUP.md`, CP-1).

## 6. Security and hygiene to-do (do before any new feature; never write secret values in docs or chat)
1. Rotate today. The Groq API key is committed in plain text in `appsettings.json` and `appsettings.Development.json` (23 Nov snapshot, so it is in the git history too): revoke it in the Groq console. The JWT signing key and the MFA key in those files are default-looking text anyone could guess; whoever knows the signing key can forge login tokens: replace both with new random keys. Also change the database password and the hosting (Web Deploy) password. Check the two PowerShell scripts for connection strings or passwords. Keys that were ever committed are leaked even after deletion; rotation is the fix, so the history does not need to be rewritten. The admin password can only be rotated after item 2 is fixed.
2. `AdminUserSeeder.cs` holds a hard-coded admin password, and on every run it overwrites the stored admin password with that constant if the two differ. Production has the seeder on (item 3), so changing the admin password in the UI does not stick, and anyone who has seen the constant can pass the first login step. Read the initial password from configuration, require a change at first login, never overwrite an existing hash, and fail in Production if the setting is missing.
3. `appsettings.Production.json` has `Seeding.RunOnStartup=true` and `Swagger.Enabled=true`. Turn both off in Production (or protect them).
4. 21 controllers have no permission check (only a logged-in user is needed, any role): Approvals, BulkOils, Counting, CustomerReturns, Decanting, Documents, Drafts, GlobalSearch, InputTemplates, Integration, Kpis, LaborManagement, Lookups, Me, Notifications, ProductionWarehouse, Recall, Reports, SafetyHse, StockAdjustments, Workflows. Lookups, Me and Notifications may be fine with login only; the rest need [HasPermission]. Eight more use only `FullSession` (MFA complete) without a permission: Environmental monitoring, Equipment, Location capacity, Locations, Restricted locations, Storage compatibility, Warehouse hierarchy, Warehouse map. Review them too.
5. Identity from the caller, not the URL: `StockAdjustmentsController.Approve` takes `approverUserId` from the query string, and the approvals inbox takes `userId` from the route. Any user can approve as anyone or read anyone's inbox. Use the signed-in user.
6. Replace text-to-SQL with fixed tools (section 7C). Remove the schema-keyword mapping.
7. Hygiene: `.gitignore` does not cover `appsettings.*.json` (add them, `git rm --cached`, commit `appsettings.Example.json`); `frontend-dist.zip` is committed (remove it); archive `PROJECT_PROMPT.md` and `TASKS.md` in `docs/archive/` and fix the README (it mentions a `develop` branch that does not exist); 36 C# files have lines over 300 characters (run `dotnet format` in its own commit); dev ports disagree (proxy 5000, launchSettings 8080, old comments 5002 and 5004).

## 7. Proposed Demo v2 scope (PROPOSAL, not decided)
One story: a UAE perfume manufacturer-seller, from a supplier delivery to a customer shipment, with scanning, the agent and the cameras doing the typing and the watching. Cameras are in (sample clips, filmed or generated), per the decision of 2026-11-27 night.

Feature list: `docs/FEATURE_CATALOG.md`: 80 features in 9 groups. Tier A (38) = core, B (34) = advanced, C (8) = expansion (mostly Planned: a roadmap slide, not code). Each feature has a status (Real 69, Simulated 6, Planned 5), a source (exists 21, strengthen 18, new 41) and a focus (APP 41, BOTH 28, AI 11: a hint of where the work is, not who owns it).

Golden path (the minimum; ten steps, one lot from factory to customer):
1. Factory: a photo of the raw-material certificate of analysis is read and compared to the specification; differences are highlighted for review.
2. Quality: batch B-2291 is produced; the silent-loss detector compares raw material issued with output. Releasing the batch is a human decision.
3. Warehouse, truck to shelf: scan a DataMatrix or read the supplier document, receive, and a storage location is chosen by flammability and shelf-life rules.
4. Distribution: the movement heat map shows fast items far from the dock, slotting proposes moves, and "what if we change it?" shows walking before and after.
5. Sales, from a customer message: a message or PDF becomes a draft sales order with price, VAT and credit; a credit breach waits for approval.
6. Warehouse, the manager's card: pick-face stock is short, so a card proposes moving 120 units from reserve, with a single-batch pick that leaves the fewest leftovers.
7. Packing: the system picks the carton and builds the 3D pallet; the pack-station camera checks pack size and version.
8. Shipping, loading under watch: a load plan by route, scanning, and the dock camera counts pallets against the order. If one is missing, the truck is held with the evidence clip.
9. Shipping documents and delivery: UN1266 documents as a draft reviewed by the safety officer, carrier and ETA (simulated), proof of delivery by photo.
10. Customer, when there is a problem: the lot passport shows who received the lot and how many units remain; a hold-and-notify draft waits for the manager's approval.

Scope valve (no durations: our speed on a shared Pro allowance is unknown): the golden path is the minimum. Inside it, build the simplest working version of each step first. Then add the rest of tier A, then tier B. Tier C stays a roadmap slide. If something is cut, say so openly at the final meeting.

Order of work (by dependency, not by date):
0. Day-1 together (section 9).
1. Foundations. Backend: flags, the nine permission codes, service identity, AI client with a mock, card and policy tables, the `ai-tools` registry with the first read tools, and the section 6 security items. AI side: `ai-service` skeleton with a mock backend, the `features/ai` skeleton (slot component and routes), evaluation scaffolding.
2. First end-to-end thread: one card from data to screen to a human decision (the replenishment card), then the morning brief, then the assistant on fixed tools.
3. Capture: GS1 parser, document to draft ASN, customer message to draft sales order (extraction in the ai-service, draft plumbing in the backend).
4. Domain flows that need no AI: priced sales order with VAT and credit rule, single-batch allocation, production genealogy, ERP adapter, demo mode and seed data.
5. Eyes: camera registry and events, dock count on a sample clip, matching rule and card, camera wall, privacy.
6. Plans: carton catalog and item flags first, then cartons, pallets, load plan, slotting and what-if.
7. Advanced and expansion items by tier.
A step may start before the previous one ends when its plug is written in `docs/AI_HOOKUP.md` and a mock stands in for the other side.

AI spikes (proposed, not started; each needs Adel's photos or clips): (1) label OCR on carton labels, (2) pallet counting on one recorded dock clip, (3) pack verification on a small catalog. A spike answers one question: does the technique work well enough on our own samples to promise it in the demo? Report accuracy only as "N samples, M correct".

Design: interactive mockups first, then the choice. Drawn so far: the control tower (`docs/design/control_tower_design.png`; a mockup, not the real system). Still to draw: operator scan-first task screen on a phone, document-to-ASN review, priced sales order with credit status, camera wall, plan viewers. Arabic RTL and English.

E-invoicing: the ERP issues the tax invoice through an accredited provider; the WMS sends shipment data and stores the invoice reference. Do not build an invoicing engine. Delivery notes and packing lists as PDF are not e-invoices.

Hosting: the current site is published to MonsterASP.NET (runasp.net) shared hosting, whose own page lists .NET, Node.js and PHP, not Python (checked 27 Nov: https://www.monsterasp.net). A Python `ai-service` most likely cannot run there. Options to decide before the vision work: run the demo locally with Docker Compose (backend, frontend, SQL Server, ai-service), or host `ai-service` on a small container or VPS host and point `AiFeatures:ServiceUrl` at it. Not decided.

Honesty rules: models on seeded demo data show the mechanism, not accuracy; cameras show sample clips (filmed or AI-generated), labelled "sample clip", never as live; the detector really runs on them, but accuracy is stated only as "N clips, M correct" on our own clips (generated clips may give inconsistent object counts, so they show the mechanism, not real accuracy); heat parameters are illustrative until calibrated with stability data; ERP, shipment tracking and sensors are Simulated and labelled; perfume authenticity, dangerous-goods classification and quality release are never decided automatically.

## 8. UAE context (checked 27 Nov 2026)
- E-invoicing (MoF Decisions 243 and 244 of 2025, amended in 2026): Peppol 5-corner model, PINT-AE format, through MoF-accredited service providers. Pilot and voluntary phase from 1 Jul 2026. Revenue of AED 50 million or more: go-live 1 Jan 2027 (the deadline to appoint a provider was extended from 31 Jul to 30 Oct 2026). Below AED 50 million: go-live 1 Jul 2027. Government entities: 1 Oct 2027. PDFs, Word files, images, scans and emails are not e-invoices. VAT must be reported in AED even when the invoice is in another currency (secondary source). Check mof.gov.ae/einvoicing for the current text before quoting.
- To research next (not verified): which ERPs target manufacturers actually run; traceability and recall requirements for perfumes and cosmetics in the UAE and GCC; dangerous-goods rules for shipping perfume (flammable solvents; classification comes from the safety data sheet).

## 9. Day-1 plan (in this order, together)
0. Rotate (section 6.1) today.
1. Tag the current `main` as `v1-baseline` (fallback demo).
2. First commit, straight to `main`: add `CLAUDE.md` (root), `docs/PROJECT_STATE.md`, `docs/FEATURE_CATALOG.md`, `docs/AI_HOOKUP.md` and `docs/design/control_tower_design.png`; move `PROJECT_PROMPT.md` and `TASKS.md` to `docs/archive/`; fix the README; ignore and untrack `appsettings.*.json` and add `appsettings.Example.json`; remove `frontend-dist.zip`. The company documents (BRD and the warehouse guide) stay in the Claude Projects, not in the repo.
3. Gate, run by Claude Code on each machine: restore, build and test the backend (Docker running); install, build and lint-check the frontend; start API and web together (fix the port mismatch); seed; log in; run the main flow ASN, receive, putaway, sales order, allocate, pick, pack, ship; check that the stock ledger adds up after each step; check that a user without the permission is refused.
4. Result: green means keep. A module that fails is rewritten in its own commit, not patched. Hide from the menu (do not delete) modules that do not serve the story; candidates to keep are production warehouse, bulk oils, decanting and environmental monitoring; candidates to hide are labor and generic workflows. If the gate fails widely, revisit the decision in section 3 with that evidence.
5. Then the order of work in section 7.

Working together:
- `git pull` before you start. Small commits straight to `main`; push when it builds and the tests you touched pass. Use a short branch only for risky work (the vision spike, a big refactor) and merge it yourself.
- Say which files you are touching. One person at a time creates EF migrations and edits the shared hot files (`Program.cs`, DI registration, navigation, `app.routes.ts`, `appsettings.Example.json`, `docker-compose.yml`, `ci.yml`).
- Tag a working state (`demo-ok-1`, `demo-ok-2`, ...) whenever the golden path runs. If `main` breaks, go back to the last tag.
- Changing a name the AI and the backend share (an endpoint, a field, a permission, a slot id)? Edit `docs/AI_HOOKUP.md` in the same commit.
- After a decision or milestone, add a line to the Log here and re-upload this file to both Claude Projects.

## 10. Assumptions (nobody can be asked; shown openly at the final meeting)
Each: assumption | why | if wrong.
1. The customer is a UAE perfume or oud manufacturer-seller: own factory, central warehouse, B2B sales to distributors, retailers and export. | The reported feedback and the BRD title. | Customer master data and flows stay; the production module can be hidden.
2. The ERP is unknown, so we build a generic connector: REST/webhook plus CSV or XML files, with fixed messages (sales order, purchase order or ASN, goods receipt, stock level, shipment confirmation). The demo adapter is Simulated. | Regional manufacturers run SAP-, Oracle-, Dynamics-, Odoo- or ERPNext-class systems (to verify). | Only the adapter changes.
3. Scope is B2B only; raw materials, packaging, bulk oils, production and filling are in scope. | A manufacturer needs them. | Hide those modules.
4. The credit check lives in the WMS as a configurable rule (limit and open balance come from the ERP, simulated in the demo); a breach holds the order until an authorized user releases it. | BRD FR-10. | Switch the rule off or point it at the ERP.
5. Purchase orders come from the ERP; the WMS receives expected deliveries and suggests replenishment but does not own purchasing. | A WMS integrates with the ERP. | Add a PO module later.
6. Barcodes: GS1 DataMatrix and SSCC as the BRD asks, plus EAN-13 and Code 128 for retail units. | The BRD. | Drop the unused formats.
7. AI priority: scan-first, document reading and the agent come first; forecasting and CCTV are stretch. | The reported complaint is manual entry. | Reorder.
8. Base currency AED, VAT rate in configuration (UAE standard rate 5%), UAE-realistic demo data. | The target is the UAE. | Change configuration and data only.
9. Demo data and external AI calls use synthetic data only; no company document goes to an external AI API. | The company's data policy is unknown. | Relax later.
10. Cameras: short sample clips, filmed small-scale by the team or AI-generated (no real company footage, nothing is recorded), labelled "sample clip", plus an optional live webcam moment; detector, privacy blur and event matching are built; real RTSP/ONVIF/VMS is Planned. | Adel's decision of 27 Nov night; the BRD mentions cameras and access control. | Hide the camera pages; nothing else changes.
11. The AI runs as a separate Python service (`ai-service`, FastAPI as the recommended framework, versions pinned at build time after checking the docs) in the same repo and Docker Compose, behind the backend. | Python has the vision, OCR and optimization libraries, and a separate service keeps them out of the .NET code. Unconfirmed. | Move the logic into the backend; the plug names do not change.
12. Carton, pallet, load, slotting and replenishment plans come from deterministic optimization with hard constraints re-checked by backend code; the language model only explains them. | A model's guess must not decide weight or hazard limits. | None; this is the safe default.
13. Camera features are measured only on the team's own test clips; no accuracy is promised to the company beyond "N clips, M correct". | Honesty rule. | None.
14. The AI authority levels of section 3 are the default policy; the company can change them per action except the HumanOnly list. | Report 04 promised human approval for anything that acts. | Tighten or loosen per action in the policy screen.

## 11. Documents and authority
1. The company's documents (highest): BRD v1.0 Nov 2026 (15 operations, FR-01 to FR-20, KPIs, AI ideas in section 7, roadmap) and "Warehouses and Barcode" (warehouses and barcode first). Kept in each Claude Project, not in the repo.
2. Decisions and assumptions in this file and in `docs/AI_HOOKUP.md`; then the reported 27 Nov feedback (section 2). `docs/FEATURE_CATALOG.md` is a proposal until section 3 says otherwise.
3. Derived or study material, never requirements: the ChatGPT spec, the screen map, the PERFUMEX2 notes, the warehouse guide, `PROJECT_PROMPT.md`, `TASKS.md` and the v1 guides in `docs/`.
Known differences between the BRD and v1, to settle by assumption (section 10): credit check (FR-10, absent); purchase orders; barcode levels (BRD: 5 levels, GS1 DataMatrix, SSCC per pallet; spec: 9 types, no DataMatrix); shipping documents and raw-material QC (in the BRD, thin in v1); security (cameras, access control, civil defense inspections: in the BRD, partly in v1).

## 12. Risks
- Unreviewed generated code hides bugs: the gate, small commits, and the second engineer reading the change while pairing.
- Too many modules show nothing well: one story, shown end to end.
- A demo that looks finished is read as a product: label Real, Simulated, Planned.
- Over-claiming AI: seeded data shows the mechanism, not accuracy.
- A wrong assumption is found only at the final meeting: keep risky ones configurable, research them, and list them openly.
- Usage limits: Claude and Claude Code share one allowance per account, with a rolling 5-hour window and a weekly cap (https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan). Work in focused blocks with small tasks; a full rewrite is the most expensive way to spend it.
- Exposed secrets until rotated; company data going to external AI APIs without a policy.
- Two people, one branch: `git pull` first, small commits, one person at a time on migrations and shared hot files, tag working states.
- Where the work is: in tier A, 36 of 38 features need backend or frontend work and 11 need AI work (across all 80: APP 41, BOTH 28, AI 11). The AI-specific unknowns are vision and OCR: do those together on the shared screen, and cut tier B first if time runs short.
- Detector licence: Ultralytics YOLO is AGPL-3.0 and a model trained on your data stays AGPL; closed or internal-only use needs a commercial licence (checked 27 Nov, not legal advice, re-verify). Choose the detector in the vision spike with its licence in mind.
- Camera, OCR and pack-verification accuracy are unknown until the spikes run on our own samples.
- The AI service most likely cannot run on the current hosting (section 7): decide the demo hosting before the vision work.

## 13. Reference implementations (found 20 Nov; re-check before quoting)
- Oracle WMS Inventory Expiry Assistant: https://docs.oracle.com/en/cloud/saas/warehouse-management/26b/owaig/ai-agent-inventory-expiry-assistant.html
- Extensiv AI, chat over live WMS data: https://www.extensiv.com/product-extensiv-ai
- Mecalux Easy WMS generative AI: https://www.mecalux.com/news/generative-ai-easy-wms-mecalux
- Read-only warehouse agent with tools (code and article): https://github.com/jmix-edu/ai-warehouse and https://jmix.io/blog/ai-agent-for-warehouse-in-jmix-part-1-basics-and-tool-calls
- Single-lot allocation rules in a WMS: https://docs.infor.com/wms/2026.x/en-us/wmsolh/wvi1612894203074.html
- Lot and expiry OCR pipeline: https://blog.roboflow.com/ocr-lot-code-and-expiry-date-verification/
- Forecasting for slow or intermittent demand: https://github.com/Nixtla/statsforecast
- WMS linked to CCTV: https://www.hikvision.com/uk/newsroom/blog/parcel-tracking-hours-reduced-to-seconds-with-integrated-visualized-solutions
- No perfume-specific AI warehouse system was found; these are general WMS or other industries.

## 14. Log
- 2026-11-27 AS+Claude: audited the final zips (read, not run); recorded the 27 Nov feedback; wrote Project Instructions, CLAUDE.md and this file.
- 2026-11-27 AS+Claude (evening): the repo already exists with history, so the earlier "fresh history" advice was dropped in favor of: rotate secrets, tag v1, stay in the repo. No report is due and nobody can be asked: open questions became assumptions (section 10). Found that the Groq key and guessable JWT/MFA keys are committed.
- 2026-11-27 AS+Claude (night): cameras back in; scope widened to the 80-feature catalog; work split into an AI lane and an App lane with an integration contract, mocks and CODEOWNERS; AI authority levels added; handoff pack for Ahmed's and Adel's Claude Projects. Report 04's "CCTV is not shown" is superseded: tell the company at the final meeting.
- 2026-11-28 AS+Claude (morning): lane limit loosened to "default owner" (superseded the same day, see the next line).

- 2026-11-28 AS+Claude (afternoon): Ahmed found the lanes, CODEOWNERS, required pull requests and the long contract too heavy for two people working together. Replaced by one set of Project instructions for both, no lanes, commits to `main` with pull-first, and the one-page `docs/AI_HOOKUP.md`. The long contract is kept in the handoff pack's `reference/` folder, not needed day to day.
- 2026-11-28 AA+Claude (evening): Phase 0 of `docs/tasks20.md`, code part (not yet run against a real database). Admin password now from `Seeding:AdminInitialPassword`, never overwrites an existing hash, required in Production; the "Sign in as Admin" button that held the password in the frontend bundle is removed. `[HasPermission]` added to the 24 unprotected controllers with new catalog modules (Approval, Production, Document, Search, Integration, Labor, Safety, Workflow, Equipment, Notification) granted View to the matching built-in roles. Login-only on purpose (decision T019, recommended; both to confirm): Auth, System, Drafts, InputTemplates, Lookups, Me, and Notifications reading (now limited to the caller; sending needs `Notification.Create`). Caller identity from the token in StockAdjustments approve, Approvals (request, action, inbox) and Notifications (the route `user/{userId}` became `mine`). Secrets removed from `appsettings.json`; `appsettings.*.json`, `wwwroot/` (build output that held the old admin password) and zip files are untracked and ignored; `appsettings.Example.json` added. Production: `Seeding.RunOnStartup=false` and `Swagger.Enabled=false` (note: seeding also runs migrations, so run it once on purpose after each deploy that adds a migration or permission). Ports: launchSettings now 5000. Tests: `EndpointSecurityTests` (8) and `AdminUserSeederTests` (5) pass. Full suite: Domain 21/21, Api 27/28, Application 78/93. The 16 failures are the same list on unmodified v1 (checked in a separate worktree): 15 persistence and paging tests fail on the in-memory provider (RowVersion) and the Swagger test returns 404. No test uses `SqlTestcontainerFixture`, so the suite does not need Docker (CLAUDE.md's "some tests need Docker" is a v1 claim). Frontend: the production build passes (warnings only, in files this work did not touch; built on Node 24, which Angular 19.2 reports as unsupported; CI uses Node 22) and the new bundle no longer contains the old admin password; `lint-reference-usage.mjs` fails on one v1 file (`wave-planning.component.ts:13`), so CI is likely red on `main` for that reason. The deployed site still serves the old bundle until the next publish. Still open: rotating the Groq, JWT, MFA, database and hosting secrets (needs the consoles), forced password change at first login (needs a column and a migration), `dotnet format`, the gate on a real database, the `v1-baseline` tag push.
