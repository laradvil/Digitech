# Project Posisu Console Checklist

## Status and Scope

**Status:** Active baseline with an ordered future roadmap  
**Scope:** `@app/console`, active `libs/console/*`, and active `libs/shared/*` dependencies  
**Out of scope:** Landing app, landing libraries, and the Dashboard, Inventory, New Order, and User Profile placeholders unless explicitly activated  

The checklist is additive: completed items stay for auditability, and new work should be inserted into the earliest phase it affects rather than appended blindly.

## Completed Baseline

- [x] Angular 22 standalone application bootstrap and lazy terminal routing
- [x] Responsive console shell with Orders, Products, Categories, Settings, and Examples routes
- [x] Categorized shared styles, Tailwind v4 bridge, Angular Material M3, and runtime density/accent tokens
- [x] Loose/compact density and light/dark/system appearance preferences
- [x] Mobile-first Tailwind breakpoints and shared design-system primitives/directives
- [x] Order, product, category, and settings feature implementation
- [x] Mock repository contracts, signal stores, modular database collections, and seeded fixtures
- [x] English/Indonesian localization machinery and independent IDR/USD display currency
- [x] Mock image preset CRUD and existing product/category `imageUrl` usage
- [x] Mock authentication repository with persisted current-user state and role-bearing seed users
- [x] Console-only domain contracts and active feature page/component extraction

## Phase 5 — Mock Authentication and Role Restrictions

This phase completes authorization inside the mock backend flow before image uploads or Firebase work begins.

- [x] Define one canonical authorization matrix for `CASHIER`, `ADMIN`, and `OWNER`
- [x] Add route guards for terminal routes based on the signed-in user's role
- [x] Allow only `CASHIER` users to access `/terminal/orders`
- [x] Restrict `Products` and `Product Categories` to `ADMIN`/`OWNER`, or another approved management role
- [x] Restrict Settings to `ADMIN`/`OWNER` unless a specific setting is intentionally user-specific
- [x] Hide inaccessible shell navigation items instead of displaying routes that immediately reject
- [x] Add mock sign-in/sign-out UI or a lock-screen user switch integrated with `AuthRepo`
- [x] Make mock sign-in resolve the current user through `MOCK_DB` and persist the same user contract used by repositories
- [x] Re-read actor role and permissions inside mock collection/repository methods; do not trust the calling component
- [x] Add owner/cashier/admin checks to order creation, order status changes, product mutations, category mutations, and image mutations
- [x] Replace lock-screen placeholder unlock behavior with the mock authentication flow
- [x] Add guard and mock-backend tests for guest, cashier, admin, and owner sessions

**Role baseline:**

| Capability | CASHIER | ADMIN | OWNER |
| --- | --- | --- | --- |
| Access Orders | Yes | No, unless explicitly expanded later | No, unless explicitly expanded later |
| Manage Products | No | Yes | Yes |
| Manage Categories | No | Yes | Yes |
| Manage Settings | No | Yes | Yes |
| Sign Out / Switch Mock User | Yes | Yes | Yes |

**Exit criteria:** route and repository permissions reject unauthorized roles, cashier access is isolated to Orders, and mock authentication can be exercised without trusting UI state.

## Phase 6 — Image Upload and Image Model

- [x] Add a reusable image-upload control for browser file selection and drag/drop
- [x] Support image preview before upload
- [x] Validate file type and maximum file size in both UI and mock repository boundaries
- [x] Add crop controls with aspect-ratio presets for product and category images
- [x] Add resize controls and produce a normalized output size
- [x] Add zoom, pan, and reset behavior for crop preview
- [ ] Add cancel/retry/upload-progress states and semantic notification feedback (cancel, retry, processing state, and notifications are implemented; upload-specific progress remains)
- [x] Simulate upload latency and failure through mock data configuration
- [x] Store uploaded mock files in local browser storage or a deterministic mock blob model
- [x] Generate crop/resize metadata consistently without losing the original selected source
- [x] Extend image mock repositories with create/upload/remove contracts behind the existing provider abstraction

### Image model migration

- [x] Replace or supplement `url`/`imageUrl` fields with a clearer canonical `imagePath`
- [x] Define whether `imagePath` stores a relative asset path, blob key, Firebase Storage path, or provider-neutral identifier
- [x] Add image dimensions, MIME type, original name, and optional thumbnail path if needed
- [x] Keep `imagePath` provider-neutral so Firebase, HTTP, and mock implementations can satisfy the same repository contract
- [x] Define an explicit display URL resolver rather than scattering URL interpretation through components
- [x] Introduce migration/compatibility support while existing mock seeds and `imageUrl` fields are in use
- [x] Update products, categories, image presets, and image picker dialogs to consume `imagePath`
- [ ] Remove legacy `url`/`imageUrl` fields only after all UI, seed, and repository surfaces have migrated

**Exit criteria:** selecting, cropping, resizing, and mock-uploading an image works end to end, and no feature depends on a backend-specific display URL for its source model.

### Potential Follow-On — Configurable Image Editor UI Library

Explore this as a reusable custom UI library after the current upload flow is stable; it is an expansion, not a prerequisite for the Phase 6 exit criteria.

- [ ] Define a typed configuration API for accepted formats, crop aspect presets, output dimensions, size limits, and output format/quality
- [ ] Support direct drag-to-position crop adjustment with consistent mouse, touch, and keyboard controls
- [ ] Add configurable crop and resize presets while keeping the preview and exported image in sync
- [ ] Support horizontal/vertical flip and mirror operations; define whether mirror is a preview-only mode or an export transform
- [ ] Provide reset and undo behavior for crop, resize, flip, and mirror adjustments
- [ ] Package the editor as a reusable UI library that accepts configuration and callbacks without depending on feature data-access implementations
- [ ] Integrate the editor with product/category uploads and evaluate reuse in the QRIS gallery-image flow
- [ ] Verify accessibility, reduced-motion behavior, responsive layouts, and stable geometry while processing/upload states change

## Phase 7 — QRIS Payment Scanning

Plan the QRIS flow in two distinct stages: preparing an order and recording a payment.

- [ ] Confirm whether QRIS is a screenshot/gallery scan, a live camera scan, or both
- [ ] Prefer gallery/file-image selection for the first implementation; add live camera only after a stable image-input flow exists
- [ ] Provide a clear payment dialog: order total, selected method, source image, scan status, and confirmation
- [ ] Detect/parse QR payload only in a dedicated QRIS parsing service
- [ ] Use the shared image model and upload/crop utilities for scanned screenshots
- [ ] Validate QRIS payload format, merchant/account target, and amount when available
- [ ] Detect mismatches between the QRIS amount and the order total before confirmation
- [ ] Add retry, invalid-image, unsupported-format, and cancel states
- [ ] Record payment method as `QRIS`, cashier ID, amount, status, and mock transaction/receipt references
- [ ] Support reopening or reprinting the order receipt after successful mock QRIS payment
- [ ] Defer real QRIS verification/signature integration until a backend payment provider contract is selected

**Suggested flow:**

1. Cashier selects QRIS on an order.
2. Cashier chooses a QR image from the gallery or selects a stored mock image.
3. The app previews, crops to the QR area if needed, and validates the image.
4. The parser extracts the merchant/payment payload and compares it with the order total.
5. The cashier reviews and confirms.
6. The mock backend creates the QRIS payment and updates the order atomically.
7. The order detail shows success and offers receipt actions.

**Exit criteria:** cashier can complete a mock QRIS payment from an uploaded or gallery-selected image, and invalid/mismatched inputs never change order status.

## Phase 8 — Quality and Workflow Verification

- [ ] Complete lock-screen and mock-authentication session transitions
- [ ] Investigate and fix the reported product detail dialog opening issue in `ProductsPage.openProductForm`
- [ ] Convert category create/edit into a dialog below the `lg` breakpoint, retaining the desktop inspector at `lg` and above
- [ ] Preserve category form validation, save/delete behavior, focus handling, and accessible close/cancel behavior in the responsive dialog
- [ ] Verify category create/edit interactions at mobile, tablet, and desktop breakpoints
- [ ] Add targeted route, store, repository, image, QRIS, theme, breakpoint, and role tests
- [ ] Verify keyboard navigation, screen-reader labels, touch targets, focus restoration, and reduced motion
- [ ] Add end-to-end coverage for order status changes, product editing, category editing, image upload/crop/resize, and settings persistence
- [ ] Verify unauthorized route access and unauthorized repository mutations
- [ ] Verify mock persistence across reloads
- [ ] Publish local `@app/console` build, affected lint/typecheck, and test results

**Exit criteria:** the active console routes, mock mutations, authorization matrix, image workflow, and critical QRIS workflow are covered locally.

## Phase 9 — Translation and Copy Migration

- [ ] Inventory remaining English UI copy and prioritize stable keys
- [ ] Introduce or extend existing scoped translation resources only when a dedicated migration is approved
- [ ] Replace hardcoded feature copy with `LocalizationService.t()`/`tPlural()` or existing Transloco bindings
- [ ] Add locale-aware date, number, currency, plural, and direction behavior
- [ ] Add localization coverage for authorization, image upload, crop, QRIS, and authentication copy

**Exit criteria:** existing JSON behavior remains intact and new UI copy is not brittle or concatenated.

## Phase 10 — Production Repository Integration

Complete all mock authentication, mock image, mock QRIS, and role-contract flows before replacing mock repositories.

- [ ] Select the production repository architecture: Firebase first, HTTP adapter, or a hybrid
- [ ] Add real authentication/session integration
- [ ] Implement real cancellation, retries, timeout, and typed failure mapping
- [ ] Align server pagination, sorting, filtering, and total counts with shared contracts
- [ ] Move persistence, fault injection, and seeded demo behavior behind mock-only configuration
- [ ] Ensure production repositories satisfy mock and contract tests without component changes

**Exit criteria:** mock and production repositories satisfy the same authorization and data contracts.

## Phase 11 — Firebase Integration

Firebase is intentionally the final integration milestone after the entire mock database, authentication, image, payment, and role flow is stable.

- [ ] Configure Firebase Authentication, Firestore, and Firebase Storage
- [ ] Map mock sign-in users and roles to Firebase auth claims/profile documents
- [ ] Implement Firestore repositories for users, orders, products, categories, payments, transactions, and receipts
- [ ] Implement Firebase Storage image upload using canonical `imagePath`
- [ ] Upload cropped/resized variants and clean up orphaned or superseded files
- [ ] Apply owner/cashier/admin authorization rules in both UI and Firebase security rules
- [ ] Restrict Firestore cashier access to permitted Orders operations
- [ ] Restrict management writes to authorized admin/owner identities
- [ ] Add storage access rules and image file validation
- [ ] Add image metadata and thumbnail/original variant records
- [ ] Configure QRIS data/storage only where permitted by the selected payment provider
- [ ] Add emulator and production-environment configuration
- [ ] Verify real data persistence and image upload from the console

**Exit criteria:** the active console can authenticate, authorize, read/write the real database, upload images, and complete approved mock-compatible workflows through Firebase.

## Phase 12 — Receipt and Optional Feature Completion

- [ ] Integrate the console receipt UI with paid orders and transaction/receipt records
- [ ] Add print, reopen, refund/cancel, and reprint behavior where the product contract supports it
- [ ] Keep receipts locale-aware and accessible from order-detail workflows
- [ ] Decide whether Dashboard should be activated
- [ ] Decide whether Inventory should be activated
- [ ] Decide whether New Order should be activated
- [ ] Decide whether User Profile should be activated
- [ ] For each activated feature, add routes, domain contracts, repository support, UI coverage, and remove it from the out-of-scope list

**Exit criteria:** receipt and explicitly approved optional features have complete routes and repository-backed workflows.
