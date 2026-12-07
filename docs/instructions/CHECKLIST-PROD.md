# Project Posisu Console Checklist (DEV)

**Status:** Active baseline with an ordered future roadmap  
**Scope:** `@app/console`, active `libs/console/*`, and active `libs/shared/*` dependencies  
**Out of scope:** Landing app, landing libraries, and the Dashboard, Inventory, New Order, and User Profile placeholders unless explicitly activated

The checklist is additive: completed items stay for auditability, and new work should be inserted into the earliest phase it affects rather than appended blindly.

## Phase 1 — Production Repository Integration

Complete all mock authentication, mock image, mock QRIS, and role-contract flows before replacing mock repositories.

- [ ] Select the production repository architecture: Firebase first, HTTP adapter, or a hybrid
- [ ] Add real authentication/session integration
- [ ] Map the Phase 10 user lifecycle and PIN sign-in/reauthentication contracts to the selected production identity provider; keep credential verification at the trusted provider/server boundary
- [ ] Define a provider-neutral production authorization contract and enforce workspace-scoped dynamic role/resource/action grants, cross-workspace isolation, and cashier order ownership at the trusted server/API boundary; never rely on route guards or hidden controls
- [ ] Define invitation/admin-controlled account provisioning; production users must not self-select or self-assign privileged roles
- [ ] Preserve the confirmed distinction between personal Settings and workspace Access, per-user widget ownership, and image read versus management access
- [ ] Implement real cancellation, retries, timeout, and typed failure mapping
- [ ] Implement server-side `AccessAuditEvent` persistence/querying and workspace Translation catalog override persistence under the same contracts as mock mode
- [ ] Align server pagination, sorting, filtering, and total counts with shared contracts
- [ ] Move persistence, fault injection, dev quick-switch helpers, and seeded demo behavior behind mock-only configuration
- [ ] Ensure production repositories satisfy mock and contract tests without component changes

**Exit criteria:** mock and production repositories satisfy the same data contracts, and production APIs enforce dynamic grants and the cashier order-assignment boundary server-side.

## Phase 2 — Firebase Integration

Firebase is intentionally the final integration milestone after the entire mock database, authentication, image, payment, and role flow is stable.

- [ ] Configure Firebase Authentication, Firestore, and Firebase Storage
- [ ] Map mock users to server-controlled Firebase identity/profile roles; prevent users from changing their own role or cashier-order assignment
- [ ] Replace open mock sign-up with approved invitation/admin provisioning for production accounts
- [ ] Implement Firebase mapping for approved PIN sign-in and same-user lock-screen reauthentication without storing raw PINs in Firestore or client-controlled data
- [ ] Implement Firestore repositories for users, orders, products, categories, payments, transactions, and receipts
- [ ] Implement Firebase Storage image upload using canonical `imagePath`
- [ ] Upload cropped/resized variants and clean up orphaned or superseded files
- [ ] Apply workspace-scoped, server-managed role assignments and resource/action grants in both UI and Firebase security rules, preventing cross-workspace reads/writes across users, orders, catalog, images, and settings
- [ ] Restrict cashier Order reads and writes to orders assigned to the authenticated cashier within the active workspace, including list queries, stats, filters, details, and bulk mutations
- [ ] Restrict role/grant administration and workspace Settings to authorized ADMIN/OWNER identities in that workspace
- [ ] Enforce per-workspace append-only `AccessAuditEvent` rules (`ADMIN`/`OWNER` read-only, server/Cloud Function writes) and `ADMIN`-only Translation catalog override rules in Firestore
- [ ] Separate Firebase Storage image reads from image management writes; enforce both with storage rules and file validation
- [ ] Add image metadata and thumbnail/original variant records
- [ ] Configure QRIS data/storage only where permitted by the selected payment provider
- [ ] Add emulator and production-environment configuration
- [ ] Verify real data persistence and image upload from the console

**Exit criteria:** the active console can authenticate, authorize, read/write the real database, enforce cashier access only to assigned orders through Firebase rules, upload images under separate read/manage rules, and complete approved mock-compatible workflows.

## Phase 3 — Receipt and Optional Feature Completion

- [ ] Integrate the console receipt UI with paid orders and transaction/receipt records
- [x] Print a receipt after successful payment completion
- [ ] Add reopen, refund/cancel, and reprint behavior where the product contract supports it
- [ ] Keep receipts locale-aware and accessible from order-detail workflows
- [ ] Decide whether Dashboard should be activated
- [ ] Decide whether Inventory should be activated
- [x] Decide whether New Order should be activated
- [ ] Decide whether User Profile should be activated
- [ ] For each activated feature, add routes, domain contracts, repository support, UI coverage, and remove it from the out-of-scope list

**Exit criteria:** receipt and explicitly approved optional features have complete routes and repository-backed workflows.

