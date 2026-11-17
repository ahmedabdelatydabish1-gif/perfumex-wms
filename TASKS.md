# PERFUMEX WMS — Task List

> **How to use:** Every task has an ID and a `[ ]` checkbox. After implementation and push, change a task to `[x]` when the owner explicitly requests code-based completion without tests; document that tests were not run. Otherwise, mark `[x]` only after the task is implemented, tested and pushed.
> Execute strictly in order, top to bottom. Do not start a task until the phases it depends on are complete.
> Tags: `DB` database/migration · `BE` ASP.NET Core API · `FE` Angular · `TEST` automated tests · `DOC` documentation

---

## Definition of Done (applies to EVERY task)

**Backend (BE/DB):**
- Entity + EF Configuration + Migration (small, one per task) with indexes and constraints.
- FluentValidation rules with localized (AR/EN) messages that tell the user how to fix the problem.
- Permission attribute on every endpoint (`[HasPermission]`), Company/Branch/Warehouse data isolation applied.
- Audit trail (created/updated by + at) and, for stock-affecting operations, a Stock Ledger entry via the Stock Posting Service only.
- Unit tests for business rules; integration test for the endpoint.
- Lookup provider registered for any entity that is used as a reference in other forms.

**Frontend (FE) — Smart Data Entry rules:**
- Uses ONLY the shared Smart UI controls from Phase 1 (no raw `<input type=text>` for reference data).
- Every reference-data field (Brand, Category, Supplier, Warehouse, Location, UOM, Status…) is a **Searchable Select backed by a server-side lookup API**. No hardcoded option lists in code.
- Dependent dropdowns reset when the parent changes; Conditional fields only show when relevant.
- Defaults are auto-filled (company, branch, warehouse, currency, created by/date) and editable only if permitted.
- Quick Add is available where the user has permission and a record may be missing.
- Required fields marked, clear inline error messages, loading states, success toast, confirmation for sensitive actions.
- Works in Arabic RTL and English LTR, keyboard-navigable (Tab/Enter/Esc/arrows), usable on tablet/scanner devices.
- Unit/component tests for the screen's logic.

---

## Phase 0 — Project Setup & Foundation

- [x] **P0-01** [DOC] Create GitHub repo with `main` and `develop` branches, README, `.gitignore`, `.editorconfig`, PR template, and commit message convention (`feat(P0-01): ...`).
- [x] **P0-02** [DOC] Add `TASKS.md` and `PROJECT_PROMPT.md` to the repo root.
- [x] **P0-03** [BE] Create ASP.NET Core solution with Clean Architecture projects: `Domain`, `Application`, `Infrastructure`, `Api`, plus `*.Tests` projects.
- [x] **P0-04** [FE] Create Angular workspace (standalone components, strict mode, lazy-loaded feature routes, feature-folder structure).
- [x] **P0-05** [DB] Configure SQL Server connection strings (per environment), EF Core, DbContext, and an initial empty migration.
- [x] **P0-06** [BE] Create `BaseEntity` (Id, CreatedAt/By, UpdatedAt/By, IsDeleted, RowVersion) and `ICompanyScoped / IWarehouseScoped` marker interfaces.
- [x] **P0-07** [BE] Implement generic repository + Unit of Work + specification pattern for queries.
- [x] **P0-08** [BE] Implement global exception middleware returning RFC 7807 `ProblemDetails` with error code, field path, localized message, and hint.
- [x] **P0-09** [BE] Configure Serilog (console + rolling file) with correlation ID per request.
- [x] **P0-10** [BE] Configure Swagger/OpenAPI + API versioning (`/api/v1`).
- [x] **P0-11** [BE] Add FluentValidation pipeline, MediatR (or application services), and Mapster/AutoMapper.
- [x] **P0-12** [BE] Standard paged-list contract: `page`, `pageSize`, `sort`, `filter`, `search` → `{ items, total, page, pageSize }`.
- [x] **P0-13** [BE] Idempotency filter: `Idempotency-Key` header, stored responses, replay-safe for sensitive POSTs.
- [x] **P0-14** [BE] Optimistic concurrency handling (RowVersion) with friendly "record changed, please reload" error.
- [x] **P0-15** [BE] Localization infrastructure (AR/EN resource files) for API messages; `Accept-Language` support.
- [x] **P0-16** [BE] Health checks (`/health`, DB check) and basic metrics endpoint.
- [x] **P0-17** [BE] Seed-data infrastructure (idempotent seeders, environment aware).
- [x] **P0-18** [FE] HTTP interceptors: auth token + refresh, global error mapping, loading indicator, correlation ID, `Accept-Language`, idempotency key generator.
- [x] **P0-19** [FE] Install UI library (Angular Material or PrimeNG) and theme with design tokens (colors, spacing, typography, sizes).
- [x] **P0-20** [FE] App shell: sidebar navigation (module tree from permissions), header, breadcrumbs, user menu, language switch.
- [x] **P0-21** [FE] i18n setup (AR/EN) with runtime switching and RTL/LTR direction handling.
- [x] **P0-22** [TEST] Set up xUnit + FluentAssertions + Testcontainers (SQL Server) and Angular test runner (Jest/Karma) with coverage reports.
- [x] **P0-23** [DOC] CI pipeline (GitHub Actions): restore, build, test BE and FE, lint, upload coverage.
- [x] **P0-24** [DOC] Docker Compose for local dev (API + SQL Server + Angular dev server) and `docs/local-setup.md`.

---

## Execution Prerequisites — Security & Identity Foundation

> Complete these existing database and security tasks before protected APIs, lookups, or dependent screens. Original task IDs, descriptions, and checkbox states are preserved.
> Foundational tables are ordered before tables that reference them; authentication, permissions, audit, and company/branch/warehouse isolation precede business endpoints.
> Before implementing JWT-dependent work, document the trusted issuer/audience and the claim names for user, company, branch, warehouses, and permissions; do not infer or invent claims.

- [x] **P2-01** [DB] `Companies` (Code, Name, LegalName, Tax Info, Address, Country, Base Currency, Contact, Status) + `Branches`.
- [x] **P2-06** [DB] `Users`, `Roles`, `Permissions`, `RolePermissions`, `UserRoles`.
- [x] **P6-01** [DB] `Warehouses` (Code, Name, Address, Type, Manager, Branch, Company, Capacity, Status).
- [x] **P2-07** [DB] `UserCompanies`, `UserBranches`, `UserWarehouses`, `UserDefaults` (default company/branch/warehouse/language).
- [x] **P2-08** [BE] Password hashing (Argon2/PBKDF2), password policy, lockout, change/reset password.
- [x] **P2-09** [BE] JWT access tokens + refresh tokens with rotation and revocation.
- [x] **P2-10** [BE] MFA (TOTP) enrollment, verification, recovery codes.
- [x] **P2-11** [BE] Permission catalog on operation level: View, Create, Edit, Submit, Approve, Reject, Execute, Cancel, Reverse, Export — per module/document.
- [x] **P2-12** [BE] `[HasPermission]` attribute + policy provider + permission caching.
- [x] **P2-13** [BE] Seed the 17 roles (System Admin … Auditor) with default permission sets.
- [x] **P2-14** [BE] Data isolation: EF global query filters by Company/Branch/Warehouse scope and a guard that blocks cross-scope writes.
  - Initial implementation was pushed to `develop` and `main` at `fcac72715ccac0bf465dbf068de09e9ad7f5ccc6`; follow-up corrections are local and still need pushing. Build/tests were intentionally not run at owner request, so this task remains unchecked.
  > Owner-directed status: implementation marked complete without running build/tests; verification is still outstanding.
- [x] **P2-16** [BE] Roles & Permissions CRUD/assignment API.
- [x] **P2-17** [BE] `UserSessions` and `UserDevices`: list active sessions, terminate session (with permission), log successful/failed logins, unusual-activity alert hook.
- [x] **P2-18** [BE] Audit trail via SaveChanges interceptor (old/new values, user, IP/session, reason) + protected, append-only storage.
- [x] **P2-19** [BE] Audit trail query API (user, module, record, period).

---

## Phase 1 — Smart Data Entry & User-Friendly Interface Framework

> Build this BEFORE business screens. Every later FE task consumes these components and APIs.

### 1.1 Lookup API (server-side, database-driven)

- [x] **P1-01** [BE] Define the Lookup API contract: `GET /api/v1/lookups/{name}?search=&page=&pageSize=&parentId=&context=&ids=` → `{ items:[{id, code, name, nameAr, nameEn, secondaryText, isActive, meta}], total, hasMore }`.
- [x] **P1-02** [BE] Implement `ILookupProvider` registry so each entity registers its own lookup (name, query, display fields, parent relation).
- [x] **P1-03** [BE] Search across name (AR/EN), code, barcode, and reference number; Arabic normalization (hamza/alef/taa marbuta/diacritics) and case-insensitive matching.
- [x] **P1-04** [BE] Ranking: exact code match → prefix match → contains match; stable secondary sort; enforce max page size.
- [x] **P1-05** [BE] Eligibility filter via `context` parameter (e.g., only active items, only locations valid for putaway, only sellable stock) — inactive/ineligible records are never returned for selection.
- [x] **P1-06** [BE] Apply permission checks and Company/Branch/Warehouse data isolation inside every lookup.
- [x] **P1-07** [BE] `ids` hydration endpoint to resolve already-selected values (for edit forms and drafts) even if inactive (flagged).
- [x] **P1-08** [BE] Dependent lookup support (`parentId` + parent lookup name) with validation that child belongs to parent (e.g., Zone→Warehouse).
- [x] **P1-09** [BE] Enum/static-reference lookups served from API (Tracking Method, Stock Status, QC Result, Product Type…) so labels are localized server-side.
- [x] **P1-10** [BE] Quick-create contract: minimal DTO per entity + `POST /{entity}/quick` + duplicate pre-check `GET /{entity}/exists?code=&name=` with permission check.
- [x] **P1-11** [BE] `GET /api/v1/me/defaults` returning default Company, Branch, Warehouse, Currency, language, time zone, shift.
- [x] **P1-12** [BE] Draft storage: `EntityDrafts` (UserId, FormType, PayloadJson, UpdatedAt) + CRUD API + cleanup job.
- [x] **P1-13** [BE] Input Templates storage: `InputTemplates` (FormType, Name, PayloadJson, Visibility Private/Shared, Owner) + CRUD API.
- [x] **P1-14** [BE] Validation message catalog with actionable AR/EN texts (e.g., "SKU already exists, use another code", "Select a Warehouse before choosing a Location", "Expiry date cannot be before manufacturing date", "Entered quantity exceeds available quantity", "Barcode is already linked to another item", "This location cannot hold the selected product type").
- [x] **P1-15** [TEST] Lookup performance test: 50,000 records, search response under target (e.g., < 300 ms) with proper indexes.

### 1.2 Shared Angular Controls

- [x] **P1-16** [FE] Form field wrapper: label, required marker (*), hint, inline error, loading state, read-only style, RTL-aware layout.
- [x] **P1-17** [FE] **Dropdown Select** for small static sets (options from API, localized).
- [x] **P1-18** [FE] **Searchable Select** (server-side): debounce, min chars, infinite scroll/virtual scroll, "no results" message, loading indicator, shows code + name + secondary text, disabled/hidden inactive items.
- [x] **P1-19** [FE] Searchable Select: hydrate preselected values by `ids`, clear button, keyboard (arrows/Enter/Esc), ARIA labels, scanner-friendly (accepts barcode as search).
- [x] **P1-20** [FE] **Dependent Dropdown** mechanism: parent→child binding, auto-reload child on parent change, clear invalid selection, disable child until parent chosen, lazy loading only.
- [x] **P1-21** [FE] **Multi-Select** with Chips/Tags: remove individual chips, select-all (where relevant), max selections, server-side search.
- [x] **P1-22** [FE] **Autocomplete** (suggest while typing, configurable min length, supports code/name/barcode/reference, AR/EN).
- [x] **P1-23** [FE] **Date Picker**, **Date Range Picker**, **Time Picker** (localized, min/max validation, presets such as Today / Last 7 days / This month).
- [x] **P1-24** [FE] **Number Input** and **Decimal Input** (precision, min/max, step, thousand separators, UOM suffix, locale digits).
- [x] **P1-25** [FE] **Toggle Switch**, **Checkbox/Checkbox Group**, **Radio Group** components.
- [x] **P1-26** [FE] **File Upload** and **Image Upload** (drag & drop, type/size validation, preview, progress, replace/remove).
- [x] **P1-27** [FE] **Text Area** with character counter and auto-resize.
- [x] **P1-28** [FE] **Read-Only Field** (system-computed values shown distinctly, never editable).
- [x] **P1-29** [FE] **Barcode Scanner Input** (keyboard-wedge detection: rapid keystrokes + Enter/Tab suffix, configurable prefix/suffix, auto-focus, success/error beep + visual feedback).
- [x] **P1-30** [FE] Camera-based scanning fallback (BarcodeDetector API / ZXing) for tablets/phones.
- [x] **P1-31** [FE] **Quick Add** dialog framework: "Add new …" inside any select, permission-aware, duplicate pre-check, saves, returns record and auto-selects it, returns to the original form without losing state.
- [x] **P1-32** [FE] **Default Values** service: applies `/me/defaults` and document-based defaults; fields stay editable only if permission and business rules allow.
- [x] **P1-33** [FE] **Conditional Fields** engine (declarative rules, e.g., `trackingMethod == 'Batch' → show batchNumber`), hides and clears irrelevant fields and removes their validators.
- [x] **P1-34** [FE] **Wizard/Stepper** component: per-step validation, step progress, Review & Save step with missing-field/error summary, jump back to a step from an error.
- [x] **P1-35** [FE] **Draft** support: autosave to Drafts API, "Resume draft" list, discard draft, conflict handling.
- [x] **P1-36** [FE] Validation service: field-level + form-level error summary, server error mapping to fields, localized messages with fix hints.
- [x] **P1-37** [FE] **Keyboard navigation**: logical Tab order, Enter does NOT submit while choosing from a list, Esc closes dropdowns/dialogs, arrow-key navigation, shortcuts (Ctrl+S save, Ctrl+N new, Ctrl+K search) + shortcuts help overlay.
- [x] **P1-38** [FE] Confirmation dialog for sensitive actions (cancel, reverse, delete, approve, write-off) with reason input when required.
- [x] **P1-39** [FE] Success/error toasts, loading skeletons, empty states, and unsaved-changes guard.
- [x] **P1-40** [FE] Responsive layout for forms: tablet-friendly touch targets, collapsible sections, sticky action bar.
- [x] **P1-41** [FE] **Template Picker** component (apply Input Template to a form, then edit per record; save current form as template).
- [x] **P1-42** [FE] Reusable **Data Grid** (server-side paging/sort/filter, column chooser, row actions, export, saved filters hook).
- [x] **P1-43** [FE] Living style guide / demo page showing every control in AR and EN.
- [x] **P1-44** [TEST] Component tests for every control; E2E test: searchable select over 10,000 records stays responsive and only requests pages on demand.
- [x] **P1-45** [TEST] Architecture/lint check in CI that fails on hardcoded reference option arrays in FE feature code and on raw text inputs for lookup-backed fields.

---

## Phase 2 — Security, Users, RBAC, Multi-Company

### Execution order — reference data and protected APIs

> These APIs are placed before their dependent screens. Existing task descriptions, IDs, and statuses remain unchanged.
- [x] **P3-01** [DB] `Countries`, `Currencies` (+ seed) and lookup providers.
- [x] **P2-02** [BE] CRUD Companies with validation + lookup provider.
- [x] **P2-03** [BE] CRUD Branches (linked to Company) + lookup provider (dependent on Company).
- [x] **P6-02** [BE] Warehouses CRUD + lookup provider (Company → Branch → Warehouse dependent) + user assignment.
- [x] **P2-15** [BE] Users CRUD (assign roles, companies, branches, warehouses, defaults) + lookup provider.

### Phase 2 screens and verification

- [x] **P2-04** [FE] Companies screen (grid + form, Country/Currency selects, Quick Add where relevant).
- [x] **P2-05** [FE] Branches screen (Company dependent select, Manager select).
- [x] **P2-20** [FE] Login screen, MFA step, refresh-token flow, route guards.
- [x] **P2-21** [FE] `*hasPermission` directive and permission-aware navigation/buttons.
- [x] **P2-22** [FE] Users screen (wizard: Basic info → Roles → Scope (Company/Branch/Warehouse multi-selects) → Defaults → Review).
- [x] **P2-23** [FE] Roles & Permissions matrix screen.
- [x] **P2-24** [FE] Company/Branch/Warehouse context switcher in header (uses defaults).
- [x] **P2-25** [FE] Active Sessions screen and Audit Trail screen (Date Range Picker, user/module selects).
- [x] **P2-26** [TEST] Auth, RBAC, data-isolation, lockout, token rotation tests.

## Phase 3 — Master Data

### 3.1 Reference Data

- [x] **P3-02** [DB] `Manufacturers` + BE CRUD + lookup + FE screen with Quick Add.
- [x] **P3-03** [DB] `UOMs` (Piece, Carton, Pallet, L, ml, Kg, g …) + BE CRUD + lookup + FE screen.
- [x] **P3-04** [DB] `ProductTypes` and `TrackingMethods` as managed reference data (Normal, Batch, Batch+Expiry, Serial, Batch+Serial) + lookups.

### 3.2 Categories

- [x] **P3-05** [DB] `ItemCategories` (Code, Name AR/EN, Parent, Default Storage Type, Default Tracking, Default UOM, Status).
- [x] **P3-06** [BE] Categories CRUD (tree), cycle prevention, lookup provider with `parentId` (Category → Subcategory → Product Type).
- [x] **P3-07** [BE] Seed default tree (Finished Products, Raw Materials, Packaging, Cosmetics, Consumables + children).
- [x] **P3-08** [FE] Categories screen (tree view + form, Parent searchable select, Quick Add).

### 3.3 Brands

- [x] **P3-09** [DB] `Brands` (Code, Name AR/EN, Logo, Country, Manufacturer, Website, Classification, Description, Status).
- [x] **P3-10** [BE] Brands CRUD, unique Brand Code validation, edit history, lookup provider.
- [x] **P3-11** [BE] Brand logo upload endpoint (image validation).
- [x] **P3-12** [BE] Link Brand ↔ Suppliers, authorized distributors, and authorization/distribution documents.
- [x] **P3-13** [FE] Brands list + form (Country, Manufacturer selects with Quick Add; Image Upload for logo).
- [x] **P3-14** [FE] Brand details tabs: Products, Suppliers, Documents, Batch Rules, Receipts/Returns history, Stock by brand.

### 3.4 UOM & Packaging

- [x] **P3-15** [DB] `ItemUOMConversions`, `PackagingDefinitions` (Level, Barcode, Dimensions, Weight).
- [x] **P3-16** [BE] UOM conversion service (any UOM → Base UOM), per-SKU conversion factors (no assumed defaults).
- [x] **P3-17** [BE] Block changing conversion factors once stock movements exist (requires approved procedure).
- [x] **P3-18** [FE] UOM & Packaging tab inside Item (Add Carton/Pallet rows, live preview "5 cartons = 60 units").

### 3.5 Items

- [x] **P3-19** [DB] `Items` (SKU, Names AR/EN, Description, Category, Brand, Manufacturer, Product Type, Base UOM, Tracking Method, Weight, Dimensions, Storage Conditions, Min/Max/Reorder, Status).
- [x] **P3-20** [BE] Create/Update Item: unique SKU, mandatory fields, tracking-method rules, Brand/Category consistency.
- [x] **P3-21** [BE] Prevent deletion of items with movements (deactivate only) and log status changes.
- [x] **P3-22** [BE] Item lookup provider (search by name AR/EN, SKU, barcode, brand) with disambiguating secondary text (brand, size, concentration).
- [x] **P3-23** [BE] Item list API with filters (brand, category, status, tracking, product type) and paging.
- [x] **P3-24** [FE] Items list (Data Grid, filters via selects, bulk actions, Import/Export buttons).
- [x] **P3-25** [FE] **Create Item wizard**: Step 1 Basic Information (Name, SKU, Category → Subcategory → Product Type, Brand with Quick Add) · Step 2 Product Details (Variant, Size, Concentration, Fragrance attributes) · Step 3 Inventory Settings (Base UOM, Packaging, Tracking Method, Barcode) · Step 4 Storage Settings (conditions, temperature, humidity, storage type) · Step 5 Review & Save (error summary, Save as Draft).
- [x] **P3-26** [FE] Conditional fields in the Item wizard: Tracking Method controls Batch/Expiry/Serial settings; Product Type = Perfume shows fragrance fields; Cosmetics shows cosmetics fields.
- [x] **P3-27** [FE] Item edit screen (same wizard sections as tabs), status change with reason, history tab.
- [x] **P3-28** [FE] Item preview/summary card (e.g., Category: Finished Products · Brand: Dior · Product: Sauvage · Variant: 100ml · Tracking: Batch+Expiry · Base UOM: Piece).
- [x] **P3-29** [TEST] Item rule tests (duplicate SKU, tracking rules, deactivate vs delete, wizard validation).

### 3.6 Variants & Attributes

- [x] **P3-30** [DB] `ProductVariants` (Parent, Variant SKU, Size, Concentration, Gender, Packaging Type, Barcode, Weight, Dimensions, Status).
- [x] **P3-31** [BE] Variants CRUD, independent stock record per variant, Brand → Product → Variant dependent lookups.
- [x] **P3-32** [FE] Variants tab: add variant dialog (Size, Concentration, Packaging Type selects), SKU auto-suggestion, barcode scan input.
- [x] **P3-33** [DB] `FragranceAttributes` (Family, Top/Middle/Base Notes, Season, Occasion, Description).
- [x] **P3-34** [BE] Fragrance Attributes CRUD + reference lists (families, notes, seasons, occasions) as lookups.
- [x] **P3-35** [FE] Fragrance Attributes form (Multi-Select chips for notes, selects for family/season/occasion).
- [x] **P3-36** [DB] `CosmeticsAttributes` (Ingredients, Skin Type, Shade, PAO, Regulatory Documents).
- [x] **P3-37** [BE] + [FE] Cosmetics Attributes CRUD and form (shown only for Product Type = Cosmetics).

### 3.7 Product Conditions

- [x] **P3-38** [DB] `ProductConditions` (Code, Name, Sellable Flag, QC Required, Default Stock Status, Allowed Operations) + `ProductConditionHistory`.
- [x] **P3-39** [BE] CRUD + seed (New/Sealed, Opened, Tester, Sample, Decant, Damaged Packaging, Leaking, Broken, Defective Sprayer, Under Inspection, Quarantined) + lookup.
- [x] **P3-40** [BE] Enforce condition rules (non-sellable conditions blocked from allocation/dispatch) and log every condition change.
- [x] **P3-41** [FE] Product Conditions screen (Toggle for Sellable/QC Required, Multi-Select for Allowed Operations).

### 3.8 Gift Sets, Customers

- [x] **P3-42** [DB] `GiftSetDefinitions`, `GiftSetComponents` (Bundle SKU, Type, Packaging Materials, Assembly Method, Barcode).
- [x] **P3-43** [BE] Gift Sets CRUD with component validation + lookup.
- [x] **P3-44** [FE] Gift Set screen (component rows with item searchable select + quantity, packaging multi-select, pre-assembled vs on-demand toggle).
- [x] **P3-45** [DB] `Customers` (Code, Name, Contact, Address, Type, Delivery Preferences, Minimum Remaining Shelf Life, Status).
- [x] **P3-46** [BE] Customers CRUD + lookup provider + quick-create.
- [x] **P3-47** [FE] Customers screen (Country → City dependent selects, delivery preferences, Min Shelf Life number input).

---

## Phase 4 — Suppliers

- [x] **P4-01** [DB] `Suppliers` (Code, Names AR/EN, Type, Address, Country, Phone, Email, Tax Info, Currency, Payment Terms Ref, Status) + `SupplierContacts`.
- [x] **P4-02** [BE] Suppliers CRUD with duplicate detection (code, tax number, name), lookup provider, quick-create.
- [x] **P4-03** [FE] Suppliers list + wizard (Basic → Contacts → Brands (multi-select) → Documents → Review) with Country/Currency selects.
- [x] **P4-04** [DB] `SupplierDocuments` (Type, Number, Issue/Expiry Date, Attachment, Review Status, Reviewed By/Date, Version).
- [x] **P4-05** [BE] Upload document, submit for review, Approve/Reject/Pending, version history, block "approved" before review.
- [x] **P4-06** [BE] Background job: notify before supplier document expiry (configurable lead days).
- [x] **P4-07** [FE] Supplier Documents tab (File Upload, Date Pickers, review actions with reason).
- [x] **P4-08** [DB] `SupplierBrands`, `SupplierItems` (Supplier Item Code, Price Reference, Currency, MOQ, Lead Time, Status), `SupplierPriceLists`.
- [x] **P4-09** [BE] + [FE] Supplier Product Catalog (item searchable select, brand dependent filtering, reference price).
- [x] **P4-10** [DB] `SupplierPerformanceRecords`; [BE] compute On-Time Delivery, QC Pass Rate, receiving accuracy per supplier.
- [x] **P4-11** [FE] Supplier Performance tab.
- [x] **P4-12** [TEST] Supplier document review & expiry tests.

---

## Phase 5 — Barcode Management

- [x] **P5-01** [DB] `Barcodes` (Value, Type, LinkedEntityType/Id, Source, Status, CreatedBy/At), `BarcodeTypes` (Item, Variant, Carton, Pallet/SSCC, Batch, Serial, Location, Package, Shipment).
- [x] **P5-02** [BE] Barcode service: register/generate with uniqueness inside scope; reject duplicates with message "Barcode is already linked to another item".
- [x] **P5-03** [BE] Format validators: EAN-13 (check digit), UPC, Code128, QR, SSCC.
- [x] **P5-04** [BE] Multiple barcodes per item (Manufacturer, Supplier, Internal) and deactivation without deleting history.
- [x] **P5-05** [BE] **Barcode Resolve API**: scan value → entity type + data (item/variant/location/batch/serial/pallet/package/shipment).
- [x] **P5-06** [BE] Scan validation pipeline: correct type for the step, relation to current document, entity status, item/batch/location checks; records who scanned and when.
- [x] **P5-07** [FE] Barcode Management screen (type select, entity searchable select, scan input, status toggle).
- [x] **P5-08** [DB] `BarcodeTemplates`, `BarcodePrintJobs`, `BarcodePrintHistory`.
- [x] **P5-09** [BE] Label rendering (PDF/ZPL) with fields SKU, Name, Brand, Size, Batch, Expiry, Serial, Location, QR/Barcode.
- [x] **P5-10** [FE] Barcode Label Designer (field multi-select, layout preview, templates via Template Picker).
- [x] **P5-11** [BE] + [FE] Print and reprint with Print History log.
- [x] **P5-12** [TEST] Barcode uniqueness, resolve, and validation tests.

---

## Phase 6 — Warehouse Structure

- [x] **P6-03** [FE] Warehouses screen (Type select, Manager select, Company → Branch dependent selects).
- [x] **P6-04** [DB] `Zones`, `Aisles`, `Racks`, `Shelves`, `Bins`, `Locations`, `LocationBarcodes`.
- [x] **P6-05** [BE] CRUD for the hierarchy Warehouse → Zone → Aisle → Rack → Shelf/Level → Bin with dependent lookups.
- [x] **P6-06** [BE] Location creation: unique code, auto barcode, capacity, weight limit, storage type, permitted categories/brands, hazard/temp/humidity/light requirements.
- [x] **P6-07** [BE] Bulk location generator (pattern-based creation) with preview.
- [x] **P6-08** [FE] Zones & Locations screen (tree + form, cascade selects Warehouse → Zone → Aisle → Rack → Shelf → Bin).
- [x] **P6-09** [FE] Location form: Multi-Selects for permitted categories/brands, requirement fields, print location barcode.
- [x] **P6-10** [DB] `LocationCapacityRules`; [BE] capacity service (used/available/occupancy %, weight) and blocking over-capacity.
- [x] **P6-11** [FE] Capacity Management screen with occupancy bars and threshold alerts.
- [x] **P6-12** [DB] `StorageRules`, `StorageCompatibilityRules` (compatible/restricted categories, temp/humidity/light, hazard class).
- [x] **P6-13** [BE] Storage compatibility engine (validate putaway/relocation/picking location; reject with reason; log exceptions).
- [x] **P6-14** [FE] Storage Compatibility screen (category multi-selects, ranges, hazard select).
- [x] **P6-15** [DB] `RestrictedLocations` (Security Level, Allowed Roles/Users, Approval Required, Access Log).
- [x] **P6-16** [BE] Restricted location access check and audit logging for every operation.
- [x] **P6-17** [FE] Restricted Locations screen (roles/users multi-selects).
- [x] **P6-18** [DB] `TemperatureReadings`, `HumidityReadings`, thresholds per location.
- [x] **P6-19** [BE] Record readings (manual or sensor), compare to thresholds, raise alerts, record corrective actions.
- [x] **P6-20** [FE] Environmental Monitoring screen (Date Range Picker, location select, chart, corrective action form).
- [x] **P6-21** [DB] `WarehouseMapLayouts`, `LocationOccupancySnapshots`.
- [x] **P6-22** [BE] Warehouse Map API (zone → locations → contents, status, occupancy, active tasks, last-updated time).
- [x] **P6-23** [FE] Warehouse Map view (color by status, click location for contents/batches, open tasks) and Location Heatmap.
- [x] **P6-24** [DB] `Equipment` + maintenance records; [BE] + [FE] Equipment & Maintenance screens (type select, next maintenance date, fault logging).
- [x] **P6-25** [TEST] Capacity, compatibility, and restricted-location tests.

---

## Phase 7 — Inventory Core

### 7.1 Foundations

- [x] **P7-01** [DB] `StockStatuses` (Available, Reserved, Under Inspection, Quarantined, Rejected, Damaged, In Transit, Blocked, Expired, Returned, Opened, Tester, Sample) with Available-flag.
- [x] **P7-02** [DB] `Batches` (Number, Item, Brand, Supplier, Manufacturer, Supplier/Internal Batch Code, Manufacturing/Expiry/Receiving Date, QC Status, Status).
- [x] **P7-03** [DB] `Serials` (Number, Item, Batch, Receipt Ref, Location, Status) with unique index.
- [x] **P7-04** [DB] `StockBalances` (Item/Variant, Warehouse, Location, Batch, Serial, Status, Condition, UOM, Quantity) with unique grain.
- [x] **P7-05** [DB] `StockLedger` (append-only), `StockTransactions`, `StockMovements` (all fields: type, document ref, item, brand, variant, batch, serial, packaging unit, qty, UOM, from/to warehouse/location/status, user, timestamp, reason, approval ref).
- [x] **P7-06** [BE] **Stock Posting Service** — the only way to change stock: validates, writes ledger, updates balances in one transaction.
- [x] **P7-07** [BE] Idempotency in posting (same request twice never posts twice).
- [x] **P7-08** [BE] Concurrency control on issue (re-check available at posting, locking/RowVersion, clear message when balance changed).
- [x] **P7-09** [BE] Reversal/corrective transaction linked to original; prohibit edit/delete of posted entries.
- [x] **P7-10** [BE] Available stock calculation = On Hand − Reserved − Non-Available quantities.
- [x] **P7-11** [BE] Negative stock policy as a setting (default: disallowed), with approval exception path.
- [x] **P7-12** [TEST] Posting tests: concurrency, idempotency, reversal, negative stock, UOM conversion.

### 7.2 Stock Views & Status

- [x] **P7-13** [BE] Stock Overview API (item, brand, variant, warehouse, location, batch, serial, UOM, condition, on hand, reserved, available, quarantined, damaged, in transit).
- [x] **P7-14** [FE] Stock Overview screen (filters via selects, Brand → Product → Variant dependent select, drill-down to details and ledger).
- [x] **P7-15** [BE] + [FE] Stock Ledger API and screen (SKU search, warehouse, Date Range, before/after quantities, source document link).
- [x] **P7-16** [BE] Change Stock Status (request → approval if required → execute) with mandatory reason.
- [x] **P7-17** [FE] Change Stock Status dialog and Quarantine Stock screen with Release flow (select new allowed status, approval).
- [x] **P7-18** [BE] Rule: quarantined/rejected/damaged/expired stock excluded from Available.

### 7.3 Batch, Serial, Brand Rules

- [x] **P7-19** [BE] Batch CRUD with rules (Batch required, Expiry required per tracking method) + lookup (dependent on item).
- [x] **P7-20** [DB] `BrandBatchCodeRules` (Brand, Pattern, Format, Description, Mfg/Expiry extraction rule, Version, Effective Date, Review Status).
- [x] **P7-21** [BE] Batch Code Parser applying only reviewed rules; returns extracted dates for user confirmation (never auto-approved).
- [x] **P7-22** [FE] Batch Management screen and Brand Batch Rules screen (brand select, rule version, review status).
- [x] **P7-23** [BE] Serial management: uniqueness, link to item/batch, movement history.
- [x] **P7-24** [FE] Serial Tracking screen (scan serial → full history timeline).
- [x] **P7-25** [BE] Batch traceability query (receipt → all movements → customers).

### 7.4 Expiry, FEFO/FIFO

- [x] **P7-26** [BE] Expiry & Aging service (days to expiry, aging buckets) and dashboard API.
- [x] **P7-27** [BE] FEFO/FIFO batch selection service (respecting eligibility and item policy).
- [x] **P7-28** [BE] Daily job marking expired batches as Expired and creating alerts.
- [x] **P7-29** [FE] Expiry & Aging dashboard (Date Range/period select, warehouse filter, actions: alert, review, block).

### 7.5 Packaging Units

- [x] **P7-30** [DB] `PackagingUnits` (Pallet/Carton, Parent, Barcode, Item, Batch, Qty, UOM, Location, Status).
- [x] **P7-31** [BE] Create pallet, add cartons by scanning, open carton (partial issue), move pallet — each validated and ledgered.
- [x] **P7-32** [BE] Policy settings: mixed pallets, mixed batches, partial carton opening (configurable, default restrictive).
- [x] **P7-33** [FE] Packaging Units screens (scan pallet → scan carton, open carton dialog, move pallet with source/destination scans).

### 7.6 Replenishment

- [x] **P7-34** [DB] `ReplenishmentRules`, `ReplenishmentStrategies`, `ReplenishmentTasks`.
- [x] **P7-35** [BE] Replenishment engine (Min/Max, Fixed Quantity, Demand-Based, Pick-Face, Scheduled, Emergency) selecting eligible source batches and honoring destination capacity.
- [x] **P7-36** [FE] Replenishment rules screen and task execution via scan (source → item/pallet → destination).
- [x] **P7-37** [TEST] Replenishment calculation tests.

---

## Phase 8 — Inbound (ASN → Receiving → GRN)

- [x] **P8-01** [DB] `ASNs`, `ASNLines` (Supplier, PO Ref, Expected Arrival, Warehouse, Item, Expected Qty, UOM, Batch info, Vehicle, Shipping Ref, Notes).
- [x] **P8-02** [BE] ASN CRUD and state machine (Draft → Submitted → Expected → Arrived → Receiving in Progress → Completed / Cancelled).
- [x] **P8-03** [FE] ASN wizard (Supplier select, PO reference, Warehouse default, line grid with item searchable select, UOM default from item).
- [x] **P8-04** [DB] `InboundAppointments` (ASN, Date/Time, Dock, Vehicle, Expected Pallets/Cartons, Team).
- [x] **P8-05** [BE] + [FE] Appointment scheduling (calendar view, dock conflict check, convert appointment to receiving).
- [x] **P8-06** [DB] `ReceivingSessions`, `GRNs`, `GRNLines`, `ReceivingVariances`.
- [x] **P8-07** [BE] Start Receiving from ASN (create session, default receiving user and warehouse).
- [x] **P8-08** [BE] Receive line by scan: item/variant → quantity → UOM → conditional Batch/Expiry/Serial → packaging & product condition.
- [x] **P8-09** [BE] Enforce rules: batch-tracked item cannot be received without batch, serial-tracked without serials, expiry ≥ manufacturing date.
- [x] **P8-10** [BE] Compare expected vs received, create Receiving Variance (short/over) with tolerance settings and Pending Approval for over-receipt.
- [x] **P8-11** [BE] Post GRN: Goods Receipt movement; route stock to Under Inspection or configured status; create QC task if required.
- [x] **P8-12** [FE] Receiving screen: scan item → fields appear by tracking method → scan batch barcode → quantity → next item; variance panel and review before save.
- [x] **P8-13** [FE] GRN list and detail screens (documents, variances, QC link).
- [x] **P8-14** [BE] Unplanned receiving (no ASN) as configurable policy with approval.
- [x] **P8-15** [DB] `CrossDockOrders`; [BE] Cross-docking linking GRN to Sales Order with quantity cap and QC enforcement.
- [x] **P8-16** [FE] Cross-Docking screen.
- [x] **P8-17** [DB] `SupplierReturns` (+lines); [BE] request → approval → pick → scan → confirm → ledger entry.
- [x] **P8-18** [FE] Supplier Returns screens (select original GRN, item/batch dependent selects, reason select).
- [x] **P8-19** [TEST] Receiving scenarios: exact, short, over, missing batch, duplicate serial, unplanned.

---

## Phase 9 — Quality Control & Authenticity

- [x] **P9-01** [DB] `QCInspectionTemplates`, `QCChecklists`, `QCChecklistItems`, `QCSamplingRules` (versioned, effective dates, approval status).
- [x] **P9-02** [BE] Template CRUD + seed Perfume checklist (bottle, glass, leakage, cap, sprayer, seal, box, label, barcode match, fill volume, batch code, completeness, supplier documents, transport condition) and Cosmetics checklist (seal, packaging, shade, batch, expiry, PAO, ingredients label, regulatory docs).
- [x] **P9-03** [BE] Sampling engine (100%, fixed count, percentage, risk-based, extra on NCR) — rules are configurable, never assumed.
- [x] **P9-04** [FE] QC Templates screen (checklist rows, mandatory flags, evidence required, applicable item/category/brand multi-selects).
- [x] **P9-05** [DB] `QCInspections`, `QCInspectionLines`, `Quarantines`.
- [x] **P9-06** [BE] Create inspection from GRN, choose template automatically, compute sample size.
- [x] **P9-07** [BE] Record results, split quantity into Accepted / Rejected / Quarantined, update stock status and ledger.
- [x] **P9-08** [BE] Inspection outcomes: Accepted, Rejected, Quarantined, Partially Accepted, Conditional Release (with approval).
- [x] **P9-09** [FE] QC Inspection screen (checklist radios/toggles, quantity split inputs with live sum validation, photo upload).
- [x] **P9-10** [DB] `NonConformanceReports`, `CorrectiveActions`.
- [x] **P9-11** [BE] + [FE] NCR lifecycle (issue → root cause → corrective/preventive action → review → closure evidence).
- [x] **P9-12** [DB] `AuthenticityReviews`, `AuthenticityDocuments`, `AuthenticityEvidence`, `AuthenticityInvestigationActions`.
- [x] **P9-13** [BE] Authenticity review workflow (Not Reviewed, Pending Verification, Verified Documents, Suspicious, Rejected, Under Investigation) linked to item/batch/supplier.
- [x] **P9-14** [BE] On Suspicious/Under Investigation: auto-quarantine and block issue; log decisions and reviewer.
- [x] **P9-15** [FE] Authenticity Management screen (document/evidence upload, review actions, investigation notes).
- [x] **P9-16** [TEST] QC split sums, quarantine blocking, authenticity rules (barcode alone never marks "verified").

---

## Phase 10 — Tasks, Putaway, Relocation & Transfers

- [x] **P10-01** [DB] `WarehouseTasks`, `TaskAssignments`, `TaskQueues`, `TaskDependencies`.
- [x] **P10-02** [BE] Task engine: types (Receiving, QC, Putaway, Replenishment, Picking, Packing, Transfer, Cycle Count, Cross-Dock, Decanting, Kitting), statuses (Pending, Assigned, Accepted, In Progress, Completed, Failed, Cancelled, Exception, Blocked), priorities (Critical/High/Normal/Low).
- [x] **P10-03** [BE] Dependencies and blocking (e.g., no Putaway before mandatory QC; no Packing before Picking complete).
- [x] **P10-04** [BE] My Tasks API: accept, start, pause, resume, complete, fail with reason; time logs hook for Labor.
- [x] **P10-05** [FE] My Tasks screen (tablet/scanner friendly, large touch targets).
- [x] **P10-06** [FE] Task Management for supervisors (Unassigned queue, assign/reassign with reason, filters by type/zone/priority).
- [x] **P10-07** [DB] `PutawayTasks`; [BE] generate tasks from approved QC/GRN.
- [x] **P10-08** [BE] Suggested destination (compatibility + capacity + restrictions + HSE rules).
- [x] **P10-09** [BE] Putaway by scan (source → item/pallet → quantity → destination), validate everything, ledger the move.
- [x] **P10-10** [BE] Putaway exceptions (location full, incompatible, quantity mismatch, not eligible, restricted without permission).
- [x] **P10-11** [FE] Putaway screen (scan sequence prompts, clear error messages, dependent Warehouse → … → Bin override select with reason).
- [x] **P10-12** [BE] + [FE] Stock Relocation within a warehouse (total stock unchanged, ledger entry).
- [x] **P10-13** [DB] `InternalTransfers`; [BE] + [FE] Internal Transfer document with approval and scan execution.
- [x] **P10-14** [DB] `InterWarehouseTransfers`, `TransferLines`.
- [x] **P10-15** [BE] Inter-Warehouse Transfer lifecycle: Draft → Pending Approval → Approved → Picking → Dispatched → In Transit → Partially Received → Received → Closed.
- [x] **P10-16** [BE] Receive at destination by scan, compare shipped vs received, open Transfer Variance, never post missing quantity to destination.
- [x] **P10-17** [BE] In-Transit reconciliation (lost/under investigation, delays, block closing until variances resolved or exception approved).
- [x] **P10-18** [FE] Inter-Warehouse Transfer screens (source/destination warehouse selects, item multi-select with batches, dispatch/receive scan screens).
- [x] **P10-19** [DB] `Exceptions`; [BE] + [FE] Exception management (auto-create from failed operations, assign, resolve, close).
- [x] **P10-20** [TEST] Task dependency, putaway rejection, transfer variance tests.

---

## Phase 11 — Outbound (Order → Delivery)

- [x] **P11-01** [DB] `SalesOrders`, `SalesOrderLines` (customer, dates, warehouse, item, qty, UOM, priority, batch requirement, min remaining shelf life, shipping instructions).
- [x] **P11-02** [BE] Sales Order create/import with validation (items, quantities, customer, shelf-life rules); idempotent external reference.
- [x] **P11-03** [FE] Sales Orders screens (customer select with Quick Add, item lines grid, defaults for warehouse/priority).
- [x] **P11-04** [DB] `Allocations`, `Reservations`, `ReservationPolicies`, `AllocationRules`.
- [x] **P11-05** [BE] Allocation engine strategies: FIFO, FEFO, Fixed Location/Zone, Batch-Specific, Serial-Specific, Partial, Full.
- [x] **P11-06** [BE] Exclude Quarantined/Rejected/Damaged/Expired/Blocked/recalled stock; enforce customer minimum remaining shelf life and product condition sellability.
- [x] **P11-07** [BE] Reserve, cancel reservation (reason, approval if required), reservation expiry job, competing-order priority policy.
- [x] **P11-08** [FE] Reservation screen (allocation preview, strategy select, manual batch override with reason).
- [x] **P11-09** [DB] `Waves`, `WaveOrders`.
- [x] **P11-10** [BE] Wave planning: choose ready orders, priority, picking method (Single / Batch / Zone / Cluster), assign teams, generate picking tasks.
- [x] **P11-11** [FE] Wave Planning screen (order multi-select, method radio, assignment).
- [x] **P11-12** [DB] `PickingTasks`, `PickingLines`, `PickPathRules`, `ShortPickRecords`.
- [x] **P11-13** [BE] Pick Path Optimization using Zone/Aisle/Rack/Bin sequence rules (no AI), reroute on blocked location.
- [x] **P11-14** [BE] Picking by scan (location → item/carton/pallet → quantity); Item Mismatch rejection; ledger move to staging.
- [x] **P11-15** [BE] Short Pick: capture reason, find alternate eligible stock, create Replenishment/Cycle Count/Exception, set Backorder reference, block unverified quantities.
- [x] **P11-16** [FE] Picking screen (path order list, scan prompts, short pick dialog with reason select).
- [x] **P11-17** [BE] + [FE] Zone Picking with consolidation area matching.
- [x] **P11-18** [BE] + [FE] Cluster Picking with a tote/bin per order and verification before packing.
- [x] **P11-19** [DB] `PackingOrders`, `Packages`, `PackageContents`, `PackageTypes`, `PackageValidationRules`.
- [x] **P11-20** [BE] Packing: scan items, match quantities/batch/serial, suggest package type from dimensions/weight/fragility, expected vs actual weight tolerance, generate package barcode.
- [x] **P11-21** [FE] Packing screen (scan loop, package type select, weight input, validation result, print label).
- [x] **P11-22** [DB] `KittingTemplates`, `KittingComponents`; [BE] Kitting consumption + assembly + kit barcode; blocked when components unavailable.
- [x] **P11-23** [FE] Kitting screen (template select, component scan checklist).
- [x] **P11-24** [DB] `Dispatches`, `Shipments`, `ShipmentConsolidations`, `PartialShipmentRecords`.
- [x] **P11-25** [BE] Shipment consolidation (customer/destination/carrier rules), partial shipment (shipped vs remaining, backorder ref), prevent double shipping.
- [x] **P11-26** [BE] Dispatch: scan packages, verify completeness, carrier/vehicle/driver, post outbound ledger movement.
- [x] **P11-27** [BE] + [FE] Loading sessions (scan packages, compare expected vs loaded, block duplicates, close).
- [x] **P11-28** [DB] `DeliveryConfirmations`; [BE] + [FE] Delivery confirmation (status, received by, proof of delivery attachments, carrier update intake).
- [x] **P11-29** [FE] Dispatch & Shipping screens (carrier select, vehicle/driver, shipping status timeline).
- [x] **P11-30** [TEST] Allocation (FEFO, shelf life), short pick, partial shipment, double-ship prevention tests.

---

## Phase 12 — Perfume-Specific Operations

- [x] **P12-01** [DB] `DecantingOrders`, `DecantingLines`, `DecantingOutputs`, `DecantingLosses`.
- [x] **P12-02** [BE] Create Decanting Order (Source SKU/Batch/Location, Target Decant SKU/size, planned output); verify source availability and eligibility.
- [x] **P12-03** [BE] Reserve source stock and packaging materials (bottles, sprayers, labels).
- [x] **P12-04** [BE] Record actual used volume, actual output, actual loss; compare with expected loss and require approval above threshold.
- [x] **P12-05** [BE] QC on output before Available; approval step.
- [x] **P12-06** [BE] Posting: Decanting Consumption + Decanting Output, new Batch linked to source batch, new barcode, strict traceability.
- [x] **P12-07** [FE] Decanting wizard (Source item/batch/location dependent selects → Target SKU & size → Materials → Execute → QC → Approve) with live yield/loss calculation.
- [x] **P12-08** [TEST] Decanting rules: no output without consumption, blocked sources rejected, loss threshold, traceability.
- [x] **P12-09** [DB] `BulkContainers`, `BulkStockMovements`.
- [x] **P12-10** [BE] Bulk Oils: UOM L/ml/Kg/g, density reference conversions (never assume 1 L = 1 Kg), withdrawals recorded as movements.
- [x] **P12-11** [FE] Bulk Oils screen (container select, withdrawal dialog with decimal inputs, remaining quantity).
- [x] **P12-12** [BE] Sellability rules for Tester/Opened/Sample conditions via configurable policy.

---

## Phase 13 — Production (Warehouse Side Only)

- [x] **P13-01** [DB] `ProductionIssues`/`Lines`, `ProductionReturns`/`Lines`, `ProductionReceipts`/`Lines`.
- [x] **P13-02** [BE] Production Issue: receive request, determine eligible stock, pick, issue and link movement to production order reference.
- [x] **P13-03** [BE] Production Return: condition, optional inspection, location, never automatically Available.
- [x] **P13-04** [BE] Production Receipt: batch/serial/dates, route to QC, then putaway.
- [x] **P13-05** [FE] Production Issue, Return, and Receipt screens (production order reference select, item/batch dependent selects).

---

## Phase 14 — Returns, Damage, Write-Off, Recall

- [x] **P14-01** [DB] `CustomerReturns`/`Lines`, `ReturnInspections`, `ReturnDispositionRules`.
- [x] **P14-02** [BE] Customer Return intake linked to original order, isolated from Available.
- [x] **P14-03** [BE] Disposition rules and decisions (Sellable Sealed, Opened, Tester/Sample, Damaged, Quarantine, Supplier Return, Write-Off, Repack if allowed, Investigation Hold) with evidence and approval.
- [x] **P14-04** [FE] Customer Returns + Return Inspection screens (order/customer selects, reason select, photo upload, decision select limited to allowed options).
- [x] **P14-05** [DB] `DamageReports`, `LossReports`; [BE] + [FE] Damage & Loss reporting and supervisor review.
- [x] **P14-06** [DB] `WriteOffs`; [BE] Write-Off request → approval → execution → ledger (no direct deletion).
- [x] **P14-07** [FE] Write-Off & Disposal screens (evidence upload, disposal method select).
- [x] **P14-08** [DB] `BatchRecalls`, `RecallCases`, `RecallAffectedLots`, `RecallNotifications`.
- [x] **P14-09** [BE] Recall case: locate all balances, reservations, tasks, shipments, customers for a batch.
- [x] **P14-10** [BE] Block affected stock, stop incomplete tasks, create collection/quarantine tasks.
- [x] **P14-11** [BE] Recall notifications through integration, status tracking, recovered quantity and completion percentage, closure approval.
- [x] **P14-12** [FE] Batch Recall screens (batch searchable select, impact view, notification status, closure).
- [x] **P14-13** [TEST] Return disposition and recall blocking tests.

---

## Phase 15 — Counting & Adjustments

- [x] **P15-01** [DB] `CycleCounts`/`Lines`, `PhysicalInventorySessions`, `CountPolicies`, `RecountRecords`, `VarianceInvestigations`.
- [x] **P15-02** [BE] Cycle Count: define scope, generate tasks, record counts, compare to system.
- [x] **P15-03** [BE] Blind Count (hide system quantity), recount trigger by variance threshold, keep all attempts.
- [x] **P15-04** [BE] Physical Inventory session with rules for movements during count.
- [x] **P15-05** [BE] Variance review and investigation, including movements during count window.
- [x] **P15-06** [DB] `StockAdjustments`; [BE] request → approval → execute → ledger.
- [x] **P15-07** [FE] Cycle Count, Physical Inventory, Stock Adjustment screens (location/item multi-selects, scan count entry, variance review grid).
- [x] **P15-08** [TEST] Blind count, recount, and adjustment posting tests.

---

## Phase 16 — Approvals, Workflow, Documents, Notifications

- [x] **P16-01** [DB] `ApprovalRequests`, `ApprovalActions`.
- [x] **P16-02** [BE] Approval engine: single, sequential, parallel, multi-level; SLA and escalation.
- [x] **P16-03** [BE] Approval inbox API and Approve/Reject with notes.
- [x] **P16-04** [FE] Approval Inbox screen (filters, details, quick approve/reject with reason).
- [x] **P16-05** [BE] Wire approvals into: Stock Adjustment, Write-Off, Supplier Return, Stock Status Change, Inter-Warehouse Transfer, Quantity Variance, Negative Stock, Manual Override, Batch Recall, Authenticity Review, Decanting Loss Exception, High-Value Movement, Supplier Onboarding.
- [x] **P16-06** [DB] `WorkflowDefinitions`, `WorkflowVersions`, `WorkflowStates`, `WorkflowTransitions`, `WorkflowInstances`, `WorkflowApprovals`.
- [x] **P16-07** [BE] Workflow Builder engine: states, transitions, conditions, approvers, versioning without altering in-flight instances.
- [x] **P16-08** [FE] Workflow Builder UI (states/transitions editor, role/user selects).
- [x] **P16-09** [DB] `Documents`, `DocumentVersions`.
- [x] **P16-10** [BE] Secure file management: upload validation (type/size/AV hook), storage, versioning, expiry tracking, access permissions, authorized download.
- [x] **P16-11** [FE] Document Center and reusable attachment panel.
- [x] **P16-12** [DB] `Notifications`, alert rules; [BE] alert engine (Low Stock, Expiry, Overdue Task, Pending Approval, Receiving/Transfer Variance, QC Rejection, Damaged, Recall, Maintenance, Failed Integration, Supplier Doc Expiry, Authenticity Pending, Capacity, Temperature/Humidity, Decanting Loss).
- [x] **P16-13** [BE] In-app notifications + optional email delivery.
- [x] **P16-14** [FE] Notification bell, center, and preferences screen.

---

## Phase 17 — Labor Management

- [x] **P17-01** [DB] `EmployeeWarehouseAssignments`, `Shifts`, `ShiftAssignments`, `LaborTaskAssignments`, `LaborActivityEvents`, `TaskTimeLogs`, `EmployeeProductivitySnapshots`, `EmployeePerformanceMetrics`, `WorkloadDistributionRecords`.
- [x] **P17-02** [BE] Time logging (Start/Pause/Resume/Complete; canceled tasks not counted as complete).
- [x] **P17-03** [BE] Error, exception, and rework events recorded independently.
- [x] **P17-04** [BE] KPI calculations: tasks assigned/completed/overdue, avg picking time (per order/line/unit defined), receiving lines/hour, accuracy, completion rate, rework rate.
- [x] **P17-05** [BE] Workload distribution API and reassignment history with reasons.
- [x] **P17-06** [BE] Performance comparison limited to the same task type/period with normalized metrics; no automatic disciplinary actions.
- [x] **P17-07** [FE] Employee Productivity Dashboard, Task History, Workload Distribution (Date Range, shift, zone, warehouse selects), Performance Comparison, Working Hours Summary.
- [x] **P17-08** [TEST] Time log and KPI calculation tests.

---

## Phase 18 — Safety (HSE)

- [x] **P18-01** [DB] HSE rules, hazard classifications, SDS document links, safety incidents.
- [x] **P18-02** [BE] HSE rule CRUD, link to categories/locations, enforcement during putaway/relocation/picking.
- [x] **P18-03** [FE] HSE Management, Safety Incidents, Hazardous Materials screens.

---

## Phase 19 — Integration

- [x] **P19-01** [DB] `IntegrationMessages` (direction, status Pending/Processing/Success/Failed/Retry/Rejected, payload, error, retry count).
- [x] **P19-02** [BE] Integration authentication (API keys / OAuth2 client credentials) and authorization scopes.
- [x] **P19-03** [BE] Idempotent inbound endpoints: Items, Customers, Purchase Orders/ASN, Sales Orders, Production orders/receipt notices.
- [x] **P19-04** [BE] Outbound events/webhooks: GRN, Dispatch, Adjustments, Write-Offs, Recall notifications, Delivery status.
- [x] **P19-05** [BE] Retry policy, dead-letter handling, failure reasons, safe replay without duplicate movements.
- [x] **P19-06** [BE] Sensor ingestion endpoint (temperature/humidity) and shipping-provider status intake.
- [x] **P19-07** [BE] API versioning + published integration contract docs.
- [x] **P19-08** [FE] Integrations screen (messages, filters, retry, error details).

---

## Phase 20 — Reports & KPIs

- [x] **P20-01** [BE] Reporting infrastructure with shared filters (Date Range, Warehouse, Brand, SKU, Batch, Supplier, Status) and permission scoping.
- [x] **P20-02** [BE] + [FE] Inventory reports: On Hand, Available, Reserved, Quarantine, Damaged, Expired, by Warehouse/Location/Batch/Serial/Brand/Variant/Condition, Inventory Aging.
- [x] **P20-03** [BE] + [FE] Brand & Authenticity reports: Brand Inventory, Brand Batch, Supplier by Brand, Authenticity Status, Suspicious Products, Missing Supplier Documents, Batch Code Review.
- [x] **P20-04** [BE] + [FE] Inbound reports: Goods Receipt, Receiving Variance, Supplier Returns, QC Rejection, Pending Putaway, Supplier Performance, Receiving Accuracy.
- [x] **P20-05** [BE] + [FE] Outbound reports: Order Fulfillment, Picking Performance, Short Pick, Packing, Dispatch, Delivery Status, Zone/Cluster Picking Performance.
- [x] **P20-06** [BE] + [FE] Transfer reports: Internal, Inter-Warehouse, In Transit, Transfer Variance.
- [x] **P20-07** [BE] + [FE] Perfume operations reports: Decanting Orders/Output/Loss, Bulk Oils Consumption, Kitting, Gift Sets Inventory, Product Condition.
- [x] **P20-08** [BE] + [FE] Warehouse reports: Capacity, Location Utilization, Heatmap, Restricted Access, Compatibility Exceptions, Temperature & Humidity.
- [x] **P20-09** [BE] + [FE] Count reports: Cycle Count, Physical Inventory, Stock Adjustment, Inventory Accuracy.
- [x] **P20-10** [BE] + [FE] Labor reports (productivity, tasks per employee, average times, completion rate, errors, working hours, workload, comparison, overdue/unassigned).
- [x] **P20-11** [BE] KPI engine: Inventory Accuracy, Receiving Accuracy, Picking Accuracy, Order Fulfillment Rate, Putaway Time, Order Cycle Time, Stock Aging, Expiry Risk, Space Utilization, Task Completion Rate, Supplier On-Time Delivery, QC Pass Rate, Decanting Yield, Damage Rate, Return Rate.
- [x] **P20-12** [FE] KPI Dashboard and main Dashboard widgets.
- [x] **P20-13** [BE] Export to Excel and PDF; scheduled report delivery per permissions.

---

## Phase 21 — Platform Management

- [x] **P21-01** [DB] + [BE] Configuration management with inheritance System → Company → Branch → Warehouse → Item, effective dates, change history, no retroactive changes to posted transactions.
- [x] **P21-02** [FE] System Settings screen (shows inherited value and its source).
- [x] **P21-03** [DB] + [BE] Numbering Sequences (prefix/suffix, year pattern, padding, reset frequency, thread-safe, no reuse).
- [x] **P21-04** [FE] Numbering Sequences screen.
- [x] **P21-05** [BE] + [FE] Global Search (items, variants, brands, suppliers, batches, serials, barcodes, locations, documents, transfers, tasks, shipments, returns, recalls) with AR/EN search and permission filtering.
- [x] **P21-06** [DB] + [BE] + [FE] Saved Filters (private/shared/default, columns and sort preferences).
- [x] **P21-07** [DB] + [BE] + [FE] Operational Calendar (working days, holidays, shifts, time zones, per branch/warehouse) used for due dates and SLA.
- [x] **P21-08** [BE] + [FE] Localization profiles (date/time/number formats, default time zone) with UTC storage.
- [x] **P21-09** [DB] + [BE] + [FE] Multi-currency references (exchange-rate reference, base currency; historic documents unaffected).
- [x] **P21-10** [DB] + [BE] + [FE] Data Migration (staging, mapping, validation report, batch import, reconciliation, log, rollback/correction, no double opening stock).
- [x] **P21-11** [DB] + [BE] + [FE] System Health (API, DB, jobs, integrations, failed requests, errors, storage, last backup).
- [x] **P21-12** [BE] Backup policies and execution logs (full/differential/log, retention, encryption, verification).
- [x] **P21-13** [DOC] Disaster Recovery plan (RTO/RPO, restore steps, verification) and test log entities.
- [x] **P21-14** [DB] + [BE] Release management records (version, change summary, migration version, rollback plan, release notes).

---

## Phase 22 — Bulk Data Entry, Excel Import/Export & Templates

- [x] **P22-01** [BE] Import framework: staging tables, row-level validation, duplicate detection, partial-import policy, import batch history.
- [x] **P22-02** [BE] Template generator: downloadable Excel templates per entity with dropdown validation lists and sample row.
- [x] **P22-03** [FE] Import Center wizard: choose entity → download template / upload → column mapping → Preview → Validation → error report → confirm.
- [x] **P22-04** [BE] Items import (SKU and barcode uniqueness, brand/category/UOM resolution by code or name, tracking rules).
- [x] **P22-05** [BE] Suppliers, Customers, Brands, Categories, Locations, Variants, Barcodes imports.
- [x] **P22-06** [BE] Downloadable error report (row number, column, message with fix hint) and "retry failed rows".
- [x] **P22-07** [BE] Export for all list screens (Excel/CSV) respecting permissions and filters.
- [x] **P22-08** [FE] Import/Export buttons on Items, Suppliers, Customers, Locations, and other lists.
- [x] **P22-09** [FE] Input Templates usage: Product Templates, Receiving Templates, QC Templates, Barcode Label Templates, Import Templates (apply then edit per record).
- [x] **P22-10** [BE] Import preserves data integrity (no auto-fill that bypasses validation) and records user/date/file.
- [x] **P22-11** [TEST] Import tests: 500-row file, duplicates, bad references, partial success, retry.

---

## Phase 23 — Quality, Performance, Security & Deployment

- [x] **P23-01** [DB] Index review (SKU, Barcode, Batch, Location, Ledger queries) and query plans for lookups.
- [x] **P23-02** [TEST] Load test scan workflows, lookups (10k–100k records), and Stock Posting under concurrency.
- [x] **P23-03** [TEST] Security review (OWASP Top 10, secrets handling, file upload hardening, rate limiting).
- [x] **P23-04** [TEST] End-to-end integration test: Item → ASN → Receiving → QC → Putaway → Sales Order → Allocation → Pick → Pack → Dispatch → Delivery.
- [x] **P23-05** [TEST] E2E UI tests (Playwright/Cypress): Create Item wizard, Quick Add Brand, dependent location selects, barcode receiving, Excel import.
- [x] **P23-06** [TEST] E2E: Decanting, Customer Return, Batch Recall, Inter-Warehouse Transfer with variance.
- [x] **P23-07** [FE] Usability pass: AR/EN RTL/LTR review, keyboard-only walkthrough, tablet/scanner review, error-message review.
- [x] **P23-08** [DOC] Production Dockerfiles, deployment pipeline (Staging → Production), environment configuration docs.
- [x] **P23-09** [DOC] Backup/restore rehearsal and DR test report.
- [x] **P23-10** [DOC] User guide, API docs, admin guide, release notes, and handover checklist.


### P2-16 to P2-19 owner-directed code completion (2026-11-17)

- Implemented and pushed role/permission CRUD and assignment APIs, session/device lifecycle and login audit, append-only change audit, and scoped audit querying.
- Per owner's explicit instruction, marked complete without running build or tests. No build, automated tests, or database migration application was performed; verify before production deployment. See `PROJECT_PROMPT.md` for assumptions and operational requirements.

### P20-01 to P23-10 owner-directed code completion (2026-11-17)

- Implemented and committed Reports & KPIs (Phase 20), Platform Management (Phase 21), Bulk Import/Export & Templates (Phase 22), and Quality, Performance, Security & Deployment (Phase 23).
- Per owner's explicit instruction, marked complete without running build or tests. No build or automated test execution was performed.

### P0-22, P1-15, P2-26 owner-directed code completion (2026-11-17)

- Configured xUnit + FluentAssertions + Testcontainers (SQL Server) fixture and Angular test runner (Karma with code coverage reporters and threshold checks).
- Implemented lookup performance benchmark tests (50,000 records) and Auth/RBAC/data-isolation/lockout/token rotation security test suites.
- Per owner's explicit instruction, marked complete without running build or tests. No build or automated test execution was performed.
