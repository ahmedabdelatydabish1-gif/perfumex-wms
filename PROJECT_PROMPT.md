# PERFUMEX WMS — Agent Prompt

## 0) Working Procedure (read this first and follow it every time)

You are the developer/agent building **PERFUMEX WMS**. You always work with this exact scenario:

1. **Read the GitHub repository** and understand the whole system: solution structure, existing code, entities, APIs, Angular screens, shared UI components, and conventions. Start with `README.md`, `TASKS.md`, and this file.
2. **Open `TASKS.md`** and find **the next task in line**: the first task (top to bottom) whose checkbox is still `[ ]` and whose prerequisite phases are complete.
3. **Understand the task** and how it relates to the existing code. Reuse what exists; never duplicate or conflict with it.
4. **Implement the task locally**: write the code (Backend / Frontend / DB migration / tests as the task requires). Make sure the build passes and tests pass.
5. **After it works**:
   - Change the task's checkbox in `TASKS.md` from `[ ]` to `[x]`.
   - **Commit and push to GitHub** with the message format `feat(P7-06): Stock Posting Service` (task ID + short description).
   - Add a short summary as the commit description / GitHub comment: what was done, files affected, and any notes or follow-ups.
6. **Repeat** from step 1 for the next task. One task per cycle.

### Strict execution rules
- Implement **one task at a time**; never skip a task.
- Mark `[x]` only after the build and tests actually pass.
- Do not edit the text of any other task in `TASKS.md` (only tick the finished one).
- If a task depends on something that does not exist, either implement the dependency as its own task first or add a "Blocked" note — never guess.
- If something is unclear or a business policy is undecided, add a note in the comment and make it **configurable** (see section 8). Do not invent policy.
- Follow the repo's existing conventions (naming, layering, validation, error format, localization).
- Keep each migration small and tied to its task.
- Follow the **Definition of Done** at the top of `TASKS.md` for every task.

---

## 1) Project Overview

**PERFUMEX WMS** is a specialized warehouse management system for perfumes and related products (B2B). It covers the product life cycle inside the warehouse: defining items, brands and suppliers; receiving; quality control; storage; inventory management; reservation and allocation; picking, packing and shipping; returns; cycle counting; recall; and reporting.

- **Technology stack:** ASP.NET Core Web API – Angular – SQL Server
- **Business model:** B2B
- **System type:** Specialized WMS
- **Languages:** Arabic (RTL) and English (LTR)

### Supported item types
Perfumes and finished products; fragrance oils and aromatic raw materials; alcohol and raw materials; bottles and containers; caps and sprayers; labels and packaging; filling/operating materials; cosmetics; gift sets and bundles; samples, testers and decants; consumables.

### What makes it different from basic inventory
The system does not just store "100 pieces". It knows: the product, brand, variant (size/concentration), batch number, serial number, exact storage location, quantity per location, unit of measure, stock status (available/reserved/under inspection/damaged…), product condition (new/opened/tester/sample/leaking), source of receipt, supplier documents and authenticity review, production and expiry dates, every movement, the user who executed it, the related document, and the customer who received the goods.

---

## 2) Users and Roles

System Admin · Company Admin · Warehouse Manager · Warehouse Supervisor · Receiving Operator · QC Inspector · Putaway Operator · Inventory Controller · Picker · Packer · Shipping Operator · Supplier Coordinator · Brand Manager · Authenticity Reviewer · Decanting Operator · Safety Officer · Auditor.

Each user has specific permissions and may be linked to one or more companies, branches, and warehouses.

---

## 3) Modules

### Master Data
- **Items:** unique SKU, Arabic/English names, category, brand, manufacturer, product type, base UOM, barcode, tracking method (Normal / Batch / Batch+Expiry / Serial / Batch+Serial), weight/dimensions, storage conditions, min/max/reorder, status. Items with movements are never deleted (deactivate only). Each size/concentration is an independent SKU when managed as separate stock.
- **Categories:** tree (Finished Products → Perfumes / Body Mist / Gift Sets / Decants / Testers / Samples; Raw Materials; Packaging; Cosmetics; Consumables) with default storage/tracking/UOM.
- **Brands:** code, names, logo, country, manufacturer, authorized distributors, authorization documents, batch-code rules.
- **Product Variants:** (e.g., 30/50/100 ml EDP, 100 ml EDT), each with independent SKU, barcode, stock, and packaging. Balances of different sizes are never merged.
- **Fragrance Attributes:** family, top/middle/base notes, gender, concentration, season, occasion.
- **Cosmetics Attributes:** ingredients, skin type, shade, PAO, regulatory documents.
- **Product Conditions:** New/Sealed, Opened, Tester, Sample, Decant, Damaged Packaging, Leaking, Broken, Defective Sprayer, Under Inspection, Quarantined — each with Sellable flag, QC Required, Default Stock Status, Allowed Operations.
- **UOM & Packaging:** Unit / Carton / Pallet with per-SKU conversion factors (never assume fixed numbers). Balances are computed in base UOM; conversion factors are not changed once movements exist except through an approved procedure.
- **Suppliers:** types (Authorized Distributor, Official Supplier, Importer, Wholesaler, Local, Manufacturer, Packaging, Raw Material), contacts, currency, documents (commercial registration, tax, authorization, agreements, contracts, import, certificates, quality) with review status and expiry alerts, and a Supplier Product Catalog. A supplier is not "approved" merely because it was added.
- **Barcode Management:** Item, Variant, Carton, Pallet/SSCC, Batch, Serial, Location, Package, Shipment barcodes; EAN-13, UPC, Code128, QR, SSCC; multiple barcodes per item; label designer and print history. Duplicates are not allowed within scope; unknown or wrong-type barcodes are not accepted. Disabling a barcode keeps its history. Internal QR is for tracking, not proof of authenticity.
- **Pallet & Carton:** create pallet, add cartons, partially open a carton, move a pallet.
- **Customers:** for issue and delivery only (not a CRM).
- **Gift Sets & Bundles.**

### Batch, Serial & Authenticity
- **Batch:** number, supplier/internal code, manufacturing/expiry/receiving dates, QC status. **Brand Batch Code Rules:** a reading rule per brand with version and review; the system never assumes all brands share a format, never uses an undocumented rule, and never approves a date extracted from a batch code without verification.
- **Serial:** unique, with full history.
- **Authenticity Management:** reviews source and supplier documents (invoice, import, authorization, certificates). States: Not Reviewed / Pending Verification / Verified Documents / Suspicious / Rejected / Under Investigation. Suspicious items go to Quarantine and are blocked from issue. **A barcode, a photo, or a single document does not prove authenticity; the system records evidence and review results and never issues an automatic undocumented verdict.**

### Warehouse Management
- Structure: Warehouse → Zone → Aisle → Rack → Shelf/Level → Bin; each location has a code, barcode, capacity, weight limit, and restrictions (categories/brands/hazard/temperature/humidity/light).
- Capacity Management, Storage Compatibility, Restricted & High-Value Locations, Warehouse Map & Heatmap, Environmental Monitoring (temperature/humidity), Equipment & Maintenance.
- Warehouse types: Main, Raw Materials, Finished Goods, Packaging, Returns, Quarantine, Damaged, High-Value.

### Inbound
ASN → Appointment Scheduling → Goods Receiving (GRN) → QC → Putaway. Expected vs received comparison, Receiving Variance (short/over with Pending Approval), Cross-Docking, Supplier Returns, Non-Conformance & CAPA.
- **QC:** Perfume checklist (bottle, glass, leakage, cap, sprayer, seal, box, label, barcode match, fill volume, batch code, completeness, documents, transport) and Cosmetics checklist. Outcomes: Accepted / Rejected / Quarantined / Partially Accepted / Conditional Release. Quantity is split by result; it never all becomes Available. Templates and sampling rules are defined by the owner.

### Inventory
Stock Overview; Stock Statuses (Available, Reserved, Under Inspection, Quarantined, Rejected, Damaged, In Transit, Blocked, Expired, Returned, Opened, Tester, Sample); **Available = On Hand − Reserved − Non-Available**; Expiry & Aging with FEFO/FIFO; Replenishment (Min/Max, Fixed, Demand-Based, Pick-Face, Scheduled, Emergency — rule-based, not AI); Bulk Oils; Stock Ledger; Adjustments; Cycle Count (Blind + Recount); Physical Inventory; Batch Recall.

### Warehouse Operations
Putaway (with compatibility, capacity, and restriction checks), Stock Relocation, Internal Transfer, Inter-Warehouse Transfer (In Transit + Transfer Variance + Reconciliation), Task Management (queues, priorities, dependencies), Decanting, Kitting.

### Outbound
Sales Orders → Reservation/Allocation (FIFO/FEFO/Fixed/Batch-Specific/Partial/Full) → Wave Planning (Single/Batch/Zone/Cluster) → Picking (path optimization + Short Pick) → Packing (package selection and weight validation) → Kitting → Dispatch (consolidation + partial shipment) → Loading → Delivery Confirmation.

### Perfume-Specific
- **Decanting:** split a large bottle into smaller ones (e.g., 100 ml → 10 × 10 ml) consuming source stock, recording output and loss, creating a new batch linked to the original, QC before Available, approval when loss exceeds the approved limit.
- **Bulk Oils:** units L/ml/Kg/g; never assume 1 L = 1 Kg; use documented density/conversion.
- **Kitting/Gift Sets:** warehouse assembly only — not manufacturing or blending.

### Production (warehouse perspective)
Production Issue, Production Return, Production Receipt only. **No** perfume blending, formulas, filling lines, or MES.

### Returns & Control
Customer Returns (with disposition rules; never automatically returned to Available), Damage & Loss, Write-Off & Disposal (document-based, no direct deletion), Batch Recall (locate balances, shipments, customers; block; notify through integration; track recovery).

### Platform
Approval Workflow and Workflow Builder, Documents, Audit Trail, Notifications, Exceptions, Integrations, Labor Management, HSE, Configuration (System → Company → Branch → Warehouse → Item), Numbering Sequences, Data Migration, Master Data Import, Global Search, Saved Filters, User Sessions, Operational Calendar, Localization, Multi-Currency (references only), Backup & DR, Release Management, System Health, Reports & KPIs.

---

## 4) Core Business Rules (mandatory)

### Inventory
1. Stock is never edited directly; every increase/decrease results from a **documented movement** through the Stock Posting Service.
2. The Stock Ledger is **append-only**; posted entries are never deleted, and corrections use a Reversal or a corrective movement linked to the original.
3. Unavailable, Quarantined, Rejected, Damaged, Expired, Blocked, or recalled stock is never issued.
4. A serial that does not exist or was already issued is never issued; the same quantity is never issued twice.
5. Stock status and product condition changes are recorded as movements with a reason.
6. Every movement has a user, timestamp, and reference document, and is traceable.

### Barcodes
- Every traceable entity has a barcode or unique identifier; the barcode type is verified before the operation; who scanned and when is recorded; reprints go to Print History.

### Batch & Serial
- An item requiring batch/serial/expiry is not received without that data. Serials never repeat. A batch is traceable from receipt to its last movement.

### Products & Variants
- Each variant has its own SKU, UOM, and barcode; sizes are never merged. Tester/Opened/Damaged is never treated as new.

### Decanting
- No output without consuming source stock; output is linked to the original batch; loss is recorded; exceeding approved loss requires approval; QC before Available; nothing enters Available before approval.

### Warehouses
- Never store in an incompatible or closed/blocked location, never exceed capacity or weight, respect restricted-location access — even if the location is empty.

### Documents
- Clear life cycle: `Draft → Submitted → Approved → In Progress → Completed → Closed` (varies by document type); no transition unless conditions are met.

---

## 5) Smart Data Entry & User-Friendly Interface (mandatory standard for the whole system)

### 5.1 Goal
All screens must be fast and easy for data entry, with minimal manual typing and fewer human errors. Most fields are ready-made choices; lists are searchable; data fills in automatically from the user's choices. The system must be easy to use even for a warehouse employee without much technical experience: operations are done by choosing from lists, searching, and scanning barcodes. This applies to: Master Data, Items & Variants, Suppliers & Customers, Warehouses & Locations, Receiving & GRN, QC, Inventory, Transfers, Picking & Packing, Returns, Decanting, and Reports & Filters.

### 5.2 Input controls to support
Dropdown Select · Searchable Select · Multi-Select · Autocomplete · Dependent Dropdown · Date Picker · Date Range Picker · Time Picker · Number Input · Decimal Input · Toggle Switch · Checkbox · Radio Buttons · File Upload · Image Upload · Barcode Scanner Input · Text Area · Read-Only Field.

### 5.3 Selects & dropdowns
Use selects for every field backed by previously recorded data (Category, Brand, Manufacturer, Product Type, Base UOM, Tracking Method, Supplier, Warehouse, Zone, Location, Stock Status, Product Condition, QC Result, Currency, Country…). Requirements: show recorded data, searchable, no need to type the full name, show name and code when needed, sensible ordering, a clear "no results" message, **Quick Add** from the same screen if the user has permission, and never allow selection of inactive or ineligible records.

### 5.4 Searchable Select
For large datasets (e.g., choosing a product among 10,000). The user can type name, SKU, barcode, or brand. Results must carry enough information to distinguish similar products, e.g., searching "Dior Sauvage" shows: Dior Sauvage 60ml EDT · 100ml EDT · 100ml EDP · Elixir 60ml.

### 5.5 Dependent Dropdowns
- Category → Subcategory → Product Type
- Warehouse → Zone → Aisle → Rack → Shelf → Bin
- Brand → Product → Variant

Rules: the next list updates automatically; clear the previous selection if it becomes invalid; prevent selecting unrelated data; load data on demand rather than all at once.

### 5.6 Autocomplete & Quick Search
Suggest while typing (e.g., first 3 letters of a supplier name; part of a SKU). Support searching by name, code, barcode, reference number, Arabic or English name.

### 5.7 Multi-Select
For fields needing several values (several brands for a supplier, several categories for a location, several users for a permission, several items on a transfer, several batches in a count). Show selections as removable chips/tags.

### 5.8 Default values & auto-fill
Company, Branch, Warehouse (user defaults), Created By (current user), Created Date (system), Base UOM (from the item), Currency (settings), Receiving User (current user), Document Status = Draft. Defaults may be edited only if permissions and business rules allow.

### 5.9 Conditional fields
Show only what is needed: Tracking Normal → no Batch/Serial fields; Batch → Batch Number; Batch+Expiry → Batch Number, Manufacturing Date, Expiry Date; Serial → Serial Number; Product Type Perfume → Concentration, Volume, Fragrance Family; Cosmetics → cosmetics attributes.

### 5.10 Quick Add
If a Brand is not in the list, the user presses **Add New Brand**, fills a small dialog, saves, and returns to the original form with the new record selected. Applies to Categories, Brands, Suppliers, Customers, UOM, Manufacturers, and Locations when needed — with permission checks and duplicate prevention.

### 5.11 Form layout & wizard
Split large forms into clear groups or steps. Example, Create New Item: Step 1 Basic Information (name, SKU, category, brand, product type) · Step 2 Product Details (variant, size, concentration, fragrance attributes) · Step 3 Inventory Settings (base UOM, packaging, tracking method, barcode) · Step 4 Storage Settings (conditions, temperature, humidity, storage type) · Step 5 Review & Save (data review, missing/invalid fields, save). Support **Save as Draft** and resuming later where allowed.

### 5.12 Bulk entry & Excel import
Download template → fill → upload → Preview → check duplicate SKU/barcode → identify valid and invalid rows → downloadable error report → fix and re-upload or continue → save valid records per the approved import policy. Import and Export are supported for data the user is permitted to access.

### 5.13 Barcode-based entry
Scanning is a primary entry method. Example Receiving: open Receiving → choose GRN → scan item barcode → data auto-loads → enter quantity → scan batch barcode if required → data saved → next item. Support hardware scanners (keyboard-wedge) and device cameras.

### 5.14 Validation & error messages
Clear, direct, and actionable, pointing to the faulty field and how to fix it. Examples: "SKU already exists, please use another code." · "Select a Warehouse before choosing a Location." · "Expiry date cannot be before manufacturing date." · "Entered quantity exceeds available quantity." · "Barcode is already linked to another item." · "This location cannot be used with the selected product type." Never show a bare "Invalid Input".

### 5.15 Keyboard navigation
Tab between fields; Enter confirms a selection (and must never accidentally submit the form while choosing from a list); arrows navigate lists; Esc closes lists and dialogs; shortcuts for save and new record.

### 5.16 Reusable templates
Product Templates, Receiving Templates, QC Templates, Barcode Label Templates, Import Templates. Example: perfumes with identical storage/tracking settings use one template, then each product's specifics are edited.

### 5.17 UI standards
Simple, organized UI; no field clutter; clear field groups; visible required markers; Arabic RTL and English LTR; Date Picker for dates; Select for related data; Number Input for quantities and weights; loading indicators while lists load; success message after save; confirmation before sensitive operations; support for different screens and warehouse tablets.

### 5.18 General mandatory rules
- No plain Text Input for data that has a recorded reference list unless there is a clear reason.
- All large lists are searchable.
- Lists are linked according to the real database relationships.
- Do not make users re-enter data the system can retrieve.
- Show only the fields required for the operation type.
- Support Quick Add for reference data with permission checks.
- Support bulk entry.
- Record the user and the date of entry and modification.
- Keep data valid even with Auto-Fill or Import.
- All input controls are uniform in design and behavior across the system.

### 5.19 Implementation requirements (Angular + .NET + SQL Server)
- **Selects must be bound to database data through APIs — never hardcoded lists in the code.**
- Use **Searchable Select with Server-side Search and incremental loading** (paged results), especially for products, suppliers, and locations, so the system stays fast even with thousands of records.
- One standard Lookup API contract (`/api/v1/lookups/{name}?search=&page=&pageSize=&parentId=&context=&ids=`) implemented via lookup providers per entity; ineligible/inactive records are excluded server-side; permissions and data isolation are applied inside lookups.
- Shared Angular control library (Phase 1 of `TASKS.md`) is the only way to build form inputs; feature screens must not re-implement them.

---

## 6) Technical Requirements

- **RBAC:** operation-level permissions (View/Create/Edit/Submit/Approve/Reject/Execute/Cancel/Reverse/Export) + Company/Branch/Warehouse scope.
- **Scanner workflow:** receive barcode → identify entity type → fetch data → validate its relation to the current document and status → validate item/batch/location → execute or show a clear error.
- **Idempotency:** Idempotency Key on sensitive operations so retries never duplicate a movement.
- **Concurrency:** verify balance at execution time + RowVersion/locking + clear message if the balance changed.
- **Transactions:** any operation updating several records executes atomically (e.g., a Transfer must not deduct from source without In Transit/destination recording).
- **Security:** JWT + Refresh Tokens (rotation), MFA, Company/Warehouse data isolation, Audit Logs, secure file access, API protection.
- **Files:** upload, type/size validation, versioning, expiry tracking, download authorization.
- **Performance:** fast SKU/Barcode search, pagination, fast scan workflows.
- **Reliability:** backup/restore, integration monitoring, protection from partial failure.
- **Usability:** responsive, RTL/LTR, scanner-friendly, understandable errors.
- **Labor Management:** operational performance only (not HR/Payroll); do not compare different task types by count only; metrics never trigger automatic management actions.
- **Warehouse Map:** do not label it "Real-Time" if updates are periodic; show last-updated time.

---

## 7) Integration

Possible external systems: ERP, Purchasing, Sales, Accounting, Shipping/Courier, Production, Label Printing, Sensors, HR (attendance when needed).
- WMS owns warehouse execution, the movement ledger, and operational traceability — it is not an ERP.
- Integration interfaces: Authentication + Authorization + Idempotency + Retry + Error Logging + API Versioning + logging of all messages.

---

## 8) Open Policies (require owner approval)

**Do not hardcode final rules for these. Make them configurable settings with safe defaults:**
mixed pallets / mixed batches; partial carton opening; transfers between warehouses without approval; negative stock; which items require Serial / Expiry; batch selection rules on issue; reservation duration; receiving variance limits; transfer variance limits; who approves Stock Adjustment and Write-Off; Decanting scope, loss limits, and mixing batches; Kitting for all items or specific items; hazardous-material storage rules; editing a document after posting; Multi-Company and separate warehouses per branch; brands needing special batch-code rules; required supplier/authenticity documents; selling Opened/Tester items; conditions for returning returned goods to available stock; temperature and humidity limits per storage type.

---

## 9) Out of Scope

Full accounting system; full financial management; full purchasing/sales systems; CRM; POS; e-commerce management; perfume formula/recipe management; perfume blending; filling and manufacturing lines; detailed MES; AI Forecasting / Smart Reordering / Assistant; full HR/Payroll. (These can be connected later through Integration APIs.)

---

## 10) System Definition

**PERFUMEX WMS = Master Data + Smart Data Entry UX + Supplier & Brand Management + Barcode + Batch & Serial + Authenticity Tracking + Warehouse & Location Management + Inventory + Reservation & Allocation + Inbound + QC + Putaway + Replenishment + Picking + Packing + Shipping + Transfers + Returns + Decanting + Kitting + Recall + Stock Count + Labor Management + Task Management + Platform Management + Integrations + Reports & KPIs.**

> Final reminder: read the repo → pick the next task from `TASKS.md` → implement it locally → tick `[x]` → commit and push to GitHub → repeat.

---

## 11) How the Agent Works in Practice (appended at the owner's request)

- **One task per cycle, in order:** take the first `[ ]` task in `TASKS.md` whose prerequisite phases are complete. Never skip ahead. When the owner gives a range (for example "P1-01 to P1-05"), do those tasks in order and stop at the end of the range.
- **Task status:** normally change a task to `[x]` only after its build and existing tests pass. If the owner explicitly directs that implemented code be marked complete without tests, honor that direction and clearly record that build/tests were not run. Never change the description of any other task.
- **Git flow:** commit to `develop` with the message `type(TASK-ID): short description`, then merge `develop` into `main` right after each push so both branches match. Never force-push.
- **Tests:** keep existing test files. Do not add or delete tests unless the owner asks. When the owner says "without tests", write only the code and state that no tests were added. Never delete test folders without explicit confirmation.
- **Blocked or undecided items:** if a dependency is missing or a business policy is undecided, leave the task unchecked or add a Blocked note, make the policy configurable with a safe default, and say so in the report. Never guess.
- **Reporting:** after each batch, state what was done, what was not done, and what was not verified (for example, Docker not run or no frontend lint). Do not call work finished until it is pushed.
- **Unclear requests:** if an instruction can mean two things (for example "continue to 6"), ask before acting.


## Temporary JWT contract (owner-approved for initial implementation; replace before production)

- Issuer: `perfumex-wms-dev` (temporary).
- Audience: `perfumex-wms-api` (temporary).
- Claims: `sub` = user GUID; repeatable `company_id`, `branch_id`, and `warehouse_id` = direct assignments; repeatable `company_branch` and `company_warehouse` = direct `company-guid:branch-guid` and `company-guid:warehouse-guid` pair assignments; warehouse-only assignments also include their parent `branch_id` for reads, but do not grant branch-write scope; repeatable `role` = role code; repeatable `permission` = active permission code. The pair claims are signed by the JWT and prevent cross-company ID collisions.
- Signing key is NOT committed here. Supply `Authentication__Jwt__SigningKey` as a secret/environment value (at least 32 UTF-8 bytes). Rotate it before production.
- Replace the temporary issuer/audience and review the claim contract before production; issuer/audience are also configurable under `Authentication:Jwt`.


## MFA configuration note

- Set `Authentication__Mfa__EncryptionKey` through a deployment secret/environment variable with at least 32 UTF-8 bytes; do not commit it. MFA secrets are encrypted at rest, TOTP replay is rejected, and recovery codes are one-time.


## P2-14 data-isolation implementation notes (2026-11-17)

- Authenticated requests are restricted by the signed `company_id`, `branch_id`, and `warehouse_id` claims. `Company`, `Branch`, `Warehouse`, company/branch/warehouse assignment records, and `User` records use global query filters; scoped reads with missing or malformed claims return no rows. Branch/warehouse assignment rows are additionally visible only when their referenced user is within the caller’s company scope.
- The HTTP current-user implementation never receives the system bypass. The bypass exists only for an explicitly registered `SystemCurrentUser` background/migration context; do not register that implementation for API requests. Authentication, token issuance, and login lockout-counter updates intentionally use narrowly scoped `IgnoreQueryFilters`/allowlist paths so a user can log in before a company-scoped token exists; those paths are not available to ordinary application queries.
- Write guards reject missing/out-of-scope IDs, changing scope IDs on existing records, and mismatched company/branch or company/warehouse assignment pairs. Creating a warehouse requires a direct company-branch assignment; editing an existing warehouse requires direct warehouse assignment, while a warehouse-only assignment does not permit editing its parent branch. The only scope-less update allowed on a `User` is the password-login lockout counter (`FailedLoginCount`/`LockoutEndUtc`) plus audit metadata; profile, role, membership, and deletion changes still require an assigned company. For updates/deletes, the guard reads the persisted scope values and compares them with both original and submitted values, so attaching a forged entity cannot bypass the global read filters. Creating a branch requires an assigned company; creating a warehouse requires an assigned company+branch pair. Existing branch/warehouse edits also require assignment to that branch/warehouse.
- Scope IDs and pair claims are derived from user assignments when JWTs are issued. Existing access tokens do not contain pair claims; clients must obtain a fresh access token after deployment.
- Assumption pending owner confirmation: access is the intersection of explicit company, branch, and warehouse assignments (least privilege); company admins do not implicitly receive all branches/warehouses. Future company/branch/warehouse-scoped entities must implement the corresponding domain scope interface and enforce any multi-key relationship with a composite FK.
- Initial P2-14 implementation was pushed to `develop` and `main` at `fcac72715ccac0bf465dbf068de09e9ad7f5ccc6`; follow-up scope-filter corrections are included in this update. The owner explicitly requested code-based completion without build/tests; status is marked complete, and verification remains outstanding.


## P2-16 through P2-19 implementation notes (2026-11-17)

- Roles and permission catalog APIs use database-backed `HasPermission` checks. Role/permission codes are immutable after creation; delete operations deactivate records. Seeded roles cannot be modified through the API. Role permission grants are limited to permissions the acting user already holds, and role assignment/removal invalidates the assigned user's permission cache. Roles remain global/shared because the current schema has no company-scoped role entity; tenant access to user assignments still follows the existing user scope filters.
- Every completed login creates a session keyed by the refresh-token family ID and a device record. Access tokens carry `sid`; protected requests check the session, user, and device are still active. Rotating a refresh token preserves its session. Session/device termination revokes the refresh-token family. Legacy access tokens without `sid` are rejected after this change; users must sign in again. Client device identifiers are hashed before persistence.
- Login audit stores a SHA-256 hash of the normalized login identifier, outcome, failure code, IP, and user-agent; it does not persist a raw password or raw username. A pluggable unusual-activity hook logs a new-device login and repeated failed attempts. Configure trusted forwarded headers at the hosting edge before relying on `RemoteIpAddress` behind a proxy.
- SaveChanges audit captures entity/table name, key, module, operation, changed values, actor, session, direct remote IP, optional `X-Audit-Reason`, and available company/branch/warehouse IDs. Sensitive-named fields such as passwords, tokens, and keys are redacted. `AuditTrail` and `LoginAuditEvents` reject UPDATE/DELETE through SQL Server triggers and interceptor checks; privileged DB administrators can still alter the database and must be constrained operationally. Audit querying is UTC-limited to 366 days and requires an authorized company scope for ordinary users.
- Owner explicitly requested code-based completion without build or tests; P2-16 through P2-19 are checked complete on that basis. Build and automated tests were not run, migrations were not applied, and deployment must apply the new migration before the APIs are usable.
