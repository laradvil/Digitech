# Project Posisu Console Checklist (DEV)

## Status and Scope

**Status:** Active baseline with an ordered future roadmap  
**Scope:** `@app/console`, active `libs/console/*`, and active `libs/shared/*` dependencies  
**Out of scope:** Landing app, landing libraries, and the Dashboard, Inventory, New Order, and User Profile placeholders unless explicitly activated

The checklist is additive: completed items stay for auditability, and new work should be inserted into the earliest phase it affects rather than appended blindly.

## Completed Baseline

- [x] Angular 22 standalone application bootstrap and lazy terminal routing
- [x] Responsive console shell with Orders, Products, Categories, and Settings routes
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

This phase records the shipped mock role baseline. Phase 10 replaces its static role-to-capability map with dynamic resource/action access management.

- [x] Define a static, typed role-to-capability policy for `CASHIER`, `ADMIN`, and `OWNER`
- [x] Keep persisted authorization to the `User.role` enum for this baseline; migrate to dynamic role assignments in Phase 10
- [x] Add `RoleAccessService` and the `*posAccessFor` capability directive
- [x] Use the shared capability policy in route guards, shell navigation, feature controls, and mock repository authorization
- [x] Add route guards for terminal routes
- [x] Allow `CASHIER`, `ADMIN`, and `OWNER` users to access `/terminal/orders`; only cashiers can write
- [x] Limit cashier date filtering to Today while preserving all filters for admins and owners
- [x] Restrict each cashier's Orders reads and mutations to orders assigned to that cashier; enforce ownership in list, stats, filters, single-item, and bulk operations
- [x] Confirm the OWNER read-only restriction applies to Orders only; catalog and image management remain writable
- [x] Grant `ADMIN` read-only Orders/reporting access with all filters; keep order mutations cashier-only
- [x] Restrict `Products` and `Product Categories` to `ADMIN`/`OWNER`, or another approved management role
- [x] Separate image asset read/resolution from image management: all roles may read feature-used assets, while only `ADMIN`/`OWNER` may manage the gallery or mutate assets
- [x] Allow `CASHIER`, `ADMIN`, and `OWNER` users to access Settings
- [x] Keep personal appearance/localization preferences available to every role; reserve future workspace-wide settings for `ADMIN`/`OWNER`
- [x] Keep `orders.write`, `catalog.manage`, and `images.manage` bundled for now because no roles need different mutation privileges; revisit if the role policy diverges
- [x] Hide inaccessible shell navigation items instead of displaying routes that immediately reject
- [x] Add mock sign-in/sign-out UI or a lock-screen user switch integrated with `AuthRepo`
- [x] Make mock sign-in resolve the current user through `MOCK_DB` and persist the same user contract used by repositories
- [x] Re-read the actor and enforce capability checks inside mock collection/repository methods; do not trust the calling component
- [x] Enforce order, catalog, and image capabilities inside mock mutations
- [x] Pause protected Orders resources while signed out and expose safe stats during resource errors
- [x] Add policy, directive, route, and repository tests for capabilities, admin/owner read-only Orders access, and cashier Today-only date filtering
- [x] Replace lock-screen placeholder unlock behavior with the mock authentication flow
- [x] Add guard and mock-backend tests for guest, cashier, admin, and owner sessions

**Role baseline:**

This is the current mock baseline. Phase 10 will seed equivalent initial grants and decide which rules are workspace-configurable versus invariant.

| Capability                    | CASHIER                   | ADMIN                       | OWNER                       |
| ----------------------------- | ------------------------- | --------------------------- | --------------------------- |
| Access Orders                 | Yes; Today, assigned only | Yes; read-only, all filters | Yes; read-only, all filters |
| Create, Pay, or Cancel Orders | Yes; assigned orders only | No                          | No                          |
| Read feature-used images      | Yes                       | Yes                         | Yes                         |
| Manage image gallery          | No                        | Yes                         | Yes                         |
| Manage Products               | No                        | Yes                         | Yes                         |
| Manage Categories             | No                        | Yes                         | Yes                         |
| Access Settings               | Yes                       | Yes                         | Yes                         |
| Sign Out / Switch Mock User   | Yes                       | Yes                         | Yes                         |

Cashier ownership and image-read requirements above are enforced by the mock repositories and covered by focused tests.

**Exit criteria:** route and repository permissions reject unauthorized roles; cashiers can read and mutate only their assigned Orders and are restricted to Today; owners and admins can access and filter Orders read-only; only cashiers can create, pay, or cancel their assigned orders; and mock authentication can be exercised without trusting UI state.

## Phase 6 — Image Upload and Image Model

- [x] Add a reusable image-upload control for browser file selection and drag/drop
- [x] Support image preview before upload
- [x] Validate file type and maximum file size in both UI and mock repository boundaries
- [x] Add crop controls with aspect-ratio presets for product and category images
- [x] Add resize controls and produce a normalized output size
- [x] Add zoom, pan, and reset behavior for crop preview
- [x] Add cancel/retry/upload-progress states and semantic notification feedback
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
- [x] Remove legacy `url`/`imageUrl` fields only after all UI, seed, and repository surfaces have migrated

**Exit criteria:** selecting, cropping, resizing, and mock-uploading an image works end to end, and no feature depends on a backend-specific display URL for its source model.

### Potential Follow-On — Configurable Image Editor UI Library

Explore this as a reusable custom UI library after the current upload flow is stable; it is an expansion, not a prerequisite for the Phase 6 exit criteria.

- [x] Define a typed configuration API for accepted formats, crop aspect presets, output dimensions, size limits, and output format/quality
- [x] Support direct drag-to-position crop adjustment with consistent mouse, touch, and keyboard controls
- [x] Add configurable crop and resize presets while keeping the preview and exported image in sync
- [x] Support horizontal/vertical flip and mirror operations; define whether mirror is a preview-only mode or an export transform
- [x] Provide reset and undo behavior for crop, resize, flip, and mirror adjustments
- [x] Package the editor as a reusable UI library that accepts configuration and callbacks without depending on feature data-access implementations
- [x] Verify accessibility, reduced-motion behavior, responsive layouts, and stable geometry while processing/upload states change

### Potential Follow-On — Shared Image Gallery

Product and category image fields now select from existing presets only. The previous inline uploader has been removed. A dedicated Images route now provides the central place to manage reusable assets. Image-consuming flows should be able to upload a new image or select an existing gallery image without duplicating image-management UI.

- [x] Add a dedicated Images route and navigation entry for the shared gallery
- [x] Provide a central gallery for browsing and managing uploaded images
- [x] Define provider-neutral image tags with stable IDs on image metadata, independent of storage object paths
- [x] Create and browse tags with case-insensitive duplicate protection and management-role authorization
- [x] Filter and count tagged and untagged images while preserving legacy image records
- [x] Assign and remove tags on existing images; apply the selected tag to uploads and retain it on retry
- [x] Persist tag metadata in the mock data layer, migrate legacy mock folders, and keep Firebase Storage paths independent of tags
- [x] Test tag creation, authorization, duplicate handling, assignment/removal, migration, and gallery filtering
- [x] Let product, category, and other image consumers choose only from existing image. Uploads and resize only from Image Gallery menu.
- [x] Keep clearing an image from a record separate from deleting the shared gallery asset; define how references are handled before deletion

## Phase 7 — QRIS Payment Scanning

Build QRIS as an explicit payment workflow, separate from order preparation. Keep the frontend dependent on repository/domain contracts so the mock adapter is replaceable by Firebase later.

**Flow assumptions and safety boundary:**

- First release scans a merchant-presented QRIS EMVCo payload from an image selected from the device gallery; live camera scanning and stored image presets are deferred.
- A decoded QR payload is not proof that money settled. Never mark an order paid on scan alone; a cashier must review the scan and explicitly confirm the mock payment.
- A QR image is decoded locally and is not uploaded to product image storage or persisted by default. Firebase/PSP verification is a later integration, not simulated as real bank confirmation.
- If an encoded amount exists, it must exactly match the order total and use IDR. If it is absent (for a static QR), show that clearly and require explicit cashier attestation; reject malformed payloads, wrong country/currency, non-QRIS merchant payloads, and mismatched amounts.

### Brick 1 — Shared payment contracts and invariants

- [x] Define Zod input/output schemas for QRIS payload summaries and payment completion requests/results; infer TypeScript types from schemas
- [x] Parse EMVCo TLV fields with strict lengths, required tags, QRIS merchant GUI, country/currency, amount, and CRC validation
- [x] Keep raw image bytes and full QR payload out of persisted payment/receipt data; persist only required transaction/receipt references and minimal display-safe metadata
- [x] Define payment invariants: only a `PENDING` order can be paid; QRIS amount must match when present; `CASH` may have change; other methods settle the exact due amount
- [x] Preserve one repository operation that atomically records payment, transaction, receipt, and order status, independent of mock/Firebase implementation

### Brick 2 — Gallery image decoding

- [x] Add a QR-only browser decoder dependency with bounded image dimensions and no camera permission requirement
- [x] Accept supported gallery image formats, reject empty/oversized/undecodable files, and release object URLs/bitmap resources
- [x] Keep decode and EMVCo/QRIS parsing in focused, testable services; do not put parser logic in templates or mock repositories
- [x] Provide clear select, decoding, invalid-image, unsupported-format, retry, and cancel states without layout shifts

### Brick 3 — Mock payment transaction

- [x] Add the payment-completion operation to the shared repository contract and implement it in the mock adapter
- [x] Re-read the signed-in actor and require the `CASHIER` role; do not trust cashier IDs or parsed amounts supplied by UI state
- [x] Re-parse and validate the QRIS payload at the mock repository boundary before any mutation
- [x] Atomically create `Payment`, `Transaction`, and `Receipt`, mark the order `PAID`, update transaction history, and persist once
- [x] Reject stale/non-pending orders, mismatches, malformed requests, and duplicate completion attempts without partial records or status changes
- [x] Ensure existing bulk confirmation is explicitly cash-only and uses the same atomic payment records rather than bypassing payment creation

### Brick 4 — Frontend cashier flow

- [x] Replace direct single-order “Confirm Payment” with a payment dialog showing order lines, cashier, total, selected method, and current step
- [x] Record cash, card, and e-wallet as manual offline payments; show live cash change and require cashier verification for external card/e-wallet settlement
- [x] Support QRIS gallery scan only for single orders, with no QRIS bulk settlement
- [x] Show the decoded merchant, QR mode, currency, and amount (when present) beside the order total before confirmation
- [x] Block confirmation on invalid/mismatched scans; require a clearly worded cashier attestation when a valid static QR has no amount
- [x] Confirm payment recording and cancellation with the shared confirmation dialog; require a deliberate cashier action before changing order state
- [x] Disable repeat submission while pending, allow retry/cancel without changing the order, then show success, the generated receipt summary, and a print action
- [x] Keep the existing visual system, mobile-first behavior, keyboard focus, accessible status announcements, and reduced-motion behavior

### Brick 5 — Verification and later Firebase adapter

- [x] Add parser and payment-flow tests for valid static/dynamic payloads, CRC, malformed TLV, unsupported merchant/country/currency, absent amounts, and amount mismatches
- [x] Add image-decoder tests for invalid files, decode failures, dimension bounds, and bitmap resource release
- [ ] Add UI tests for scan-state transitions, retry/cancel, attestation, and layout stability
- [x] Add mock repository tests for cashier authorization, atomic success, duplicate/stale requests, mismatch rejection, and no partial mutation
- [ ] Add persistence coverage for payment and receipt records
- [ ] Add frontend integration tests for payment-method selection, QRIS scan review, attestation, confirmation, and receipt result
- [x] Keep Firebase code out of this phase; document that its eventual adapter must re-validate on the trusted backend and use a database transaction/provider verification before reporting real settlement

**Suggested cashier flow:**

1. Cashier opens a pending order and chooses **Take payment**.
2. The payment dialog shows the order total and lets the cashier select a method; QRIS is a single-order flow.
3. For QRIS, the cashier selects an image from the gallery. The browser decodes and validates it locally.
4. The dialog displays merchant/mode/currency/amount. A mismatched amount blocks continuation; a static QR without an amount requires explicit cashier attestation.
5. Cashier reviews and explicitly confirms. Scanning alone never changes order/payment state.
6. The mock repository re-validates actor, order state, and QRIS payload, then atomically writes payment, transaction, receipt, history, and `PAID` order state.
7. The dialog shows the resulting receipt summary and the Orders view reloads; errors leave the order pending and allow retry.

**Exit criteria:** a cashier can complete a gallery-image QRIS mock payment end to end; a valid scan is distinguishable from settlement; invalid, mismatched, duplicate, unauthorized, or stale requests never leave partial payment records or change order status; payment records use the same contract intended for a later Firebase adapter.

## Phase 8 — Quality and Workflow Verification

- [x] Complete lock-screen and mock-authentication session transitions
  - [x] Keep guest sessions locked at startup and reflect AuthRepo sign-out changes in the shell
  - [x] Keep a manually locked session covered until authentication and role-based navigation both succeed
  - [x] Require a selected mock user, clear stale selection after sign-out, and allow retry after failed transitions
  - [x] Label the public signed-out action "Login" and the active-session action "Return to register"
  - [x] Treat unlocking on the already-active workspace as a successful resume
  - [x] Prevent interaction with the protected shell while the lock screen is active
  - [x] Cover mock user persistence and shell lock-state transitions with focused tests
  - [x] Redirect unauthenticated deep links and root/unknown-route fallbacks to the public `/lock` screen

### Potential Follow-On — Public Authentication and In-Session Lock

The lock screen has two distinct modes. The public `/lock` route is for an
unauthenticated user to sign in or create an account. The in-session lock is
for an already signed-in cashier who steps away; it protects the active
session without signing that user out. Keep sign-out as a separate, explicit
transition back to public authentication.

The current mock user picker and manual shell lock establish the baseline.
Sign-up, idle-timeout locking, same-session resume behavior, and personalized
lock-screen widget settings are tracked in Phase 10. Phase 10 also covers
ADMIN/OWNER user management and PIN sign-in with same-user lock-screen
reauthentication; production identity-provider integration remains in Phases 11
and 12.

- [x] Model the public authentication and in-session lock as distinct states with explicit transitions and route behavior
- [x] Add mock sign-in and sign-up flows to the public `/lock` route, including validation, errors, and navigation to the role-appropriate workspace
- [x] Add manual and configurable inactivity-timeout locking without calling `AuthRepo.signOut()` or replacing the current user
- [x] Resume the same user, role, and active terminal session after unlock; keep account switching and sign-out as deliberate separate actions
- [x] Allow users to opt in to an active-orders widget, scoped to orders they are authorized to see
- [ ] Allow users to opt in to a daily session-performance widget with clearly defined metrics and day boundaries
- [x] Keep user-specific widgets hidden on the public unauthenticated screen and enforce authorization at the data boundary
- [ ] Test public sign-in/sign-up, manual and idle locking, session-preserving unlock, sign-out, widget preferences, privacy, and role access
- [ ] Map the completed mock authentication, session, and widget-preference contracts to Firebase only after the mock database flow is complete

- [x] Investigate and fix the reported product detail dialog opening issue in `ProductsPage.openProductForm`
- [x] Convert category create/edit into a dialog below the `lg` breakpoint, retaining the desktop inspector at `lg` and above
- [x] Preserve category form validation, save/delete behavior, focus handling, and accessible close/cancel behavior in the responsive dialog
- [x] Verify category create/edit interactions at mobile, tablet, and desktop breakpoints
- [ ] Add targeted route, store, repository, image, QRIS, theme, breakpoint, and role tests
- [ ] Add access regression coverage for cashier-owned order reads and writes across list, stats, detail, filters, and bulk operations; cover the confirmed ADMIN/OWNER and image-read policy decisions
- [x] Verify keyboard navigation, screen-reader labels, touch targets, focus restoration, and reduced motion
- [ ] Add end-to-end coverage for order status changes, product editing, category editing, image upload/crop/resize, and settings persistence
- [x] Verify unauthorized route access and unauthorized repository mutations
- [x] Verify mock persistence across reloads
- [x] Publish local `@app/console` build, affected lint/typecheck, and test results

**Exit criteria:** the active console routes, mock mutations, authorization matrix, image workflow, and critical QRIS workflow are covered locally.

## Phase 9 — Translation and Copy Migration

- [x] Inventory remaining English UI copy and prioritize stable keys
- [x] Introduce or extend existing scoped translation resources only when a dedicated migration is approved
- [x] Replace hardcoded feature copy with `LocalizationService.t()`/`tPlural()` or existing Transloco bindings
- [x] Add locale-aware date, number, currency, plural, and direction behavior
- [x] Add localization coverage for authorization, image upload, crop, QRIS, and authentication copy

**Exit criteria:** existing JSON behavior remains intact and new UI copy is not brittle or concatenated.

## Phase 9B — Orders Page Completion

Rebuild and complete the cashier New Order workflow around a routed page while
retaining the existing confirmation, payment, and receipt dialogs. Angular
Material is mandatory for the interactive controls in this phase. Build on the
existing provider-neutral order and payment contracts; Firebase integration is
out of scope. New Order only creates `PENDING` orders. Payment and order
cancellation are initiated only from the pending/active Orders list.

### Route and entry-point reset

- [x] Replace the Orders-page New Order modal entry with Router navigation to `/terminal/orders/new`.
- [x] Add a lazy-loaded child route for `new` in the Orders route graph.
- [x] Implement the routed page in `libs/console/feature/orders` unless the existing New Order feature library is activated by a later approved checklist.
- [x] Retain existing dialog components only for discard confirmation, payment, and payment receipt workflows.
- [x] Remove or stop exporting the old New Order dialog as the primary entry point.
- [x] Preserve the existing Orders-page refresh/filter behavior and return navigation after draft discard.
- [x] Ensure the Orders page's pending/active list is the only entry point for payment and order cancellation actions.

### Brick 1 — Refresh the order queue

- [x] Wire the Refresh action to reload the current order query.
- [x] Preserve the selected status, date range, sort order, and other active filters during refresh.
- [x] Show accessible loading and failure states; prevent duplicate refresh requests and allow retry.
- [x] Add tests for refresh behavior, query-state preservation, and failures.

### Brick 2 — Define routed draft behavior

- [x] Map the order draft to existing domain schemas and repository contracts.
- [x] Reuse existing pricing, validation, and payment rules for subtotal, discount, tax, and total calculations.
- [x] Define draft discard, validation, and create/save failure behavior without losing the user's cart.
- [x] Prevent repeated submissions from creating duplicate orders.
- [x] Define route-entry draft initialization and route-leave discard/resume behavior.
- [x] Keep the draft in the routed page state; do not couple it to the Orders-page list state.
- [x] Do not add payment or order-cancellation actions to the New Order route; its only create action saves a pending order.

### Brick 3 — Build the responsive routed New Order page

- [x] Build a mobile-first page with loose/compact density, desktop workspace layout, and no nested modal shell.
- [x] Use Material form fields and controls for search, customer name, discount, quantity, item notes, buttons, menus, and selection.
- [x] Present eligible products in responsive, touch-friendly cards with an obvious add-to-cart affordance and Angular Material ripple feedback; retain keyboard-accessible activation.
- [x] Filter products using selectable category capsules based on the Products page Material chip pattern, with a practical small-screen layout; selecting a specific category deselects **All categories**, and selecting **All categories** clears filters.
- [x] Keep the Steam Big Picture touch-friendly spacing and density behavior, and use restrained cyberpunk glow through shared semantic accents/tokens.
- [x] Use a Material expansion panel for the cart: expanded by default on desktop and collapsed by default on mobile.
- [x] On mobile, place the cart expansion panel before product search/results; show the current total quantity of cart items on the trailing/right side of the panel header.
- [x] Keep the order totals summary outside the expandable cart contents and expose Cancel/Save as Pending near the top of the page.
- [x] Use `MatDialog` only for discard confirmation or other explicitly approved dialog actions.
- [x] Preserve keyboard focus, route title, visible focus, accessible page landmarks, and focus restoration after dialog close.
- [x] Confirm before discarding a non-empty draft; keep explicit cancel and route-back behavior.
- [ ] Verify mobile, tablet, desktop, compact/loose density, and reduced-motion behavior.
- [x] Remove native styled input, checkbox, and button implementations from the new route surface.

### Brick 4 — Implement full cart building

- [x] Browse and search eligible products, then add products to the draft.
- [x] Edit quantities with accessible Material decrement/increment controls arranged side by side next to the numeric field; enforce minimum and stock bounds. Edit item notes, remove cart lines, and capture supported customer details.
- [x] Display locale-aware line subtotals and order totals using the existing pricing rules.
- [x] Validate empty carts, quantities, unavailable products, and invalid or stale draft data.
- [x] Validate stock and quantity limits from the product contract; do not permit quantities the product repository rejects.
- [x] Define and test the UI behavior for stale prices, inactive products, and product removals from the catalog.
- [x] Add focused tests for cart edits, totals, and validation.

### Brick 5 — Save as pending

- [x] Add a Save as Pending action that creates the order through the existing repository contract.
- [x] After a successful save, navigate to the pending/active Orders list and ensure the new order is visible regardless of the previous status/date filters.
- [x] Preserve the draft and surface a recoverable error if saving fails.
- [x] Test successful persistence, failure recovery, and duplicate-submit protection.

### Brick 6 — Process payment and cancellation from the pending list

- [x] Do not add a checkout or direct-payment action to the New Order route.
- [x] Expose payment and order-cancellation actions only for pending orders from the pending/active Orders list.
- [x] Open the existing payment flow for a selected pending order without creating a second order.
- [x] Keep the order pending if payment is canceled or fails; return to or remain on the pending list so the cashier can retry.
- [x] Keep cancellation available only from the pending list and retain explicit confirmation before changing order state.
- [x] Reuse existing payment validation and repository operations; change status only after payment succeeds.
- [ ] Test payment selection, payment cancellation/failure/retry, order cancellation, and successful payment without duplicate orders or payments.

### Brick 7 — Complete the pending-list payment receipt flow

- [x] Show the successful payment and receipt summary after payment launched from the pending list.
- [x] Offer receipt printing from the completed flow and handle blocked or failed print windows clearly.
- [x] Ensure retrying print does not submit payment again.
- [x] Test receipt details, print failure/retry, and order/payment state after completion.

### Brick 8 — End-to-end verification

- [x] Localize routed page, cart, validation, pending-list actions, payment, and receipt copy in English and Indonesian.
- [ ] Add integration coverage from product selection and pending save, returning to the pending list, then payment and receipt.
- [x] Verify new-order creation never opens payment or cancellation and always returns to the pending list.
- [x] Verify payment and order cancellation are unavailable outside the pending/active Orders list.
- [x] Verify refresh, keyboard-only operation, focus management, screen-reader announcements, and touch targets.
- [x] Manually verify the full workflow at mobile, tablet, and desktop breakpoints.
- [x] Verify all new route controls are Angular Material controls and no raw native control substitutes remain.

**Exit criteria:** cashiers can navigate from Orders to `/terminal/orders/new`, build and save an order as pending through Material controls, and return to the pending/active list. Payment and order cancellation are initiated only from that list; failures and payment cancellation leave the order pending, and successful payment produces a printable receipt without duplicate orders or payments.

## Phase 10 — Settings, User Management, and Dynamic Access

Replace the fixed role-to-capability map with provider-neutral, data-backed role/resource/action authorization. Keep implementation mock-first; production repositories and Firebase enforcement remain in Later phases in [CHECKLIST-PROD](./CHECKLIST-PROD.md)

Priority order: **P0** resolves policy and data-model blockers; **P1** establishes provider-neutral contracts and the mock authorization/authentication foundation; **P2** completes settings/admin/authentication UI and regression validation. Complete each subphase's dependency work before starting the next dependent subphase.

### Phase 10A — Authorization policy and security boundaries (P0)

- [x] Define category boundaries and access scope: General, UI/UX, and Widgets are personal; Access is workspace-wide and ADMIN/OWNER-only; Translation edits app catalogs and is ADMIN-only
- [ ] Decide whether roles and assignments are global or workspace-scoped, which built-in roles are editable, and whether custom roles are supported
- [ ] Define the supported resource/action catalog, grant precedence and deny-by-default behavior; decide which system rules cannot be overridden
- [ ] Define safe access administration: who can grant/revoke roles and permissions, prevent self-escalation and loss of the last authorized administrator, and record access changes
- [ ] Define ADMIN/OWNER user-management authority, supported account lifecycle actions, protected fields, and user-change audit requirements
- [ ] Define widget eligibility as resource/action access; each user may select only eligible widgets, and widget preferences/data remain private to that user
- [ ] Define behavior when a user loses widget access, including hiding the widget and preventing access to its data
- [ ] Define Translation catalog scope, supported locales, edit/publish behavior, and required change history; keep catalog management ADMIN-only
- [x] Confirm PIN sign-in for public authentication and same-user PIN reauthentication for in-session lock; keep sign-out separate
- [ ] Define PIN enrollment, account identification, reset/recovery, retry/lockout, migration for existing mock users, and credential-storage requirements; never store raw PINs

**Exit:** role, user-lifecycle, PIN, grant, widget, administrative-safety, translation, and non-overridable rules are explicit enough to shape schemas and repository boundaries.

### Phase 10B — Domain schemas and migration design (P0)

- [ ] Add validated shared-domain schemas and types for roles, resources, actions, grants, user-role assignments, and user-owned widget preferences
- [ ] Define validated user account status/profile and PIN credential metadata without storing raw PINs
- [ ] Add validated schemas and types for editable translation catalog entries and changes
- [ ] Define migration and seed behavior from the current `UserRole` enum, static capability map, mock users, existing settings, and users without PIN credentials

**Depends on:** Phase 10A.

**Exit:** validated data shapes and a deterministic migration/seed plan are approved before repository contracts or mock persistence are added.

### Phase 10C — Provider-neutral repository contracts (P1)

- [ ] Add provider-neutral repository contracts for access administration and per-user Settings/widget preferences
- [ ] Add a provider-neutral user-management contract for the approved account lifecycle and role-assignment operations
- [ ] Extend `AuthRepo` with PIN enrollment, verification, reset/recovery, and same-user lock-screen reauthentication contracts
- [ ] Add a provider-neutral repository contract for reading and updating translation catalogs with ADMIN-only authorization

**Depends on:** Phase 10B.

**Exit:** contracts express the approved schemas, separate user-owned preferences from workspace authorization data, and distinguish public authentication from in-session reauthentication.

### Phase 10D — Mock persistence and authorization enforcement (P1)

- [ ] Implement mock repositories and persistence for role assignments, resource/action grants, and user-owned preferences
- [ ] Implement mock translation catalog persistence with input validation and ADMIN actor revalidation
- [ ] Replace static-only authorization checks with a shared evaluator consumed by `RoleAccessService`, `*posAccessFor`, route guards, navigation, stores, and repository boundaries
- [ ] Enforce default-deny checks and actor revalidation in mock repositories; preserve cashier order assignment and image read/manage boundaries

**Depends on:** Phase 10C.

**Exit:** the mock implementation evaluates persisted grants at trusted boundaries and preserves existing object-level authorization invariants.

### Phase 10E — Mock user lifecycle and PIN authentication (P1)

- [ ] Implement mock user create, update, suspend/reactivate, and other lifecycle operations approved in Phase 10A; authorize ADMIN/OWNER actors and prevent self-escalation or last-admin removal
- [ ] Implement mock PIN enrollment, verification, reset/recovery, retry limits, and lockout according to the approved policy; persist only protected credential material
- [ ] Keep public PIN sign-in distinct from in-session PIN reauthentication; successful unlock resumes the same user and active session without signing out or switching accounts

**Depends on:** Phases 10C–10D.

**Exit:** mock repositories enforce user-management authority and PIN authentication policy independently of UI state.

### Phase 10F — Personal Settings and widget controls (P1)

- [x] Split Settings into General, UI/UX, Widgets, Access, and Translation categories with responsive, keyboard-accessible navigation
- [x] Keep language and currency selection personal, available to every role, and under General
- [ ] Persist General and UI/UX preferences per user and migrate existing appearance, density, accent, currency, route-transition, and smooth-scroll settings without cross-user leakage
- [ ] Let users configure only their own eligible lock-screen widgets; enforce widget grants at both the UI and data-access boundary

**Depends on:** Phase 10C for personal preference contracts; widget configuration also depends on Phase 10D's evaluator and grant enforcement.

### Phase 10G — Workspace User and Access administration UI (P2)

- [ ] Build the workspace Access category for authorized ADMIN/OWNER users to create/edit/archive supported roles, assign users, and configure grants over the resource/action catalog
- [ ] Add ADMIN/OWNER user management for approved account lifecycle operations, role assignment, and permitted PIN setup/reset flows

**Depends on:** Phases 10D–10E. The UI must not substitute for repository-level authorization or administrative safeguards.

### Phase 10H — PIN sign-in and lock-screen experience (P2)

- [ ] Add PIN sign-in to the public authentication flow with localized validation, safe failure states, and retry/lockout feedback
- [ ] Require the active user's PIN to unlock an in-session lock; preserve that user's role and active workspace, and keep sign-out as a separate action
- [ ] Integrate PIN reauthentication with manual and inactivity locks without changing the existing session-preserving lock behavior

**Depends on:** Phase 10E for mock authentication contracts; coordinate with Phase 10G for approved enrollment and reset controls.

### Phase 10I — ADMIN-only Translation editor (P2)

- [ ] Build an ADMIN-only Translation editor for the current app's catalogs and enforce authorization at the trusted data boundary

**Depends on:** approved catalog scope, schema, repository contract, and mock persistence from Phases 10A–10D. Translation catalogs remain code-managed until this work is implemented.

### Phase 10J — Regression and exit validation (P2)

- [ ] Test role/grant evaluation, ADMIN/OWNER user-management authorization, self-escalation and last-admin protections, migration, per-user preference isolation, widget grant/revocation, cashier ownership, image access, category navigation, ADMIN-only translation reads/updates, PIN enrollment/recovery/retry limits, public sign-in, session-preserving unlock, sign-out, and smooth-scroll preference behavior

**Depends on:** run focused tests with each subphase; complete this regression pass after Phases 10D–10I.

**Phase 10 exit criteria:** the mock console evaluates persisted role/resource/action grants at trusted repository boundaries; authorized ADMIN/OWNER users can manage workspace accounts, assignments, and grants; users can authenticate and unlock with PIN under the approved policy; ADMIN can manage current-app translation catalogs; every user can configure only their own permitted widgets and personal preferences; and current order-ownership and image-access rules remain enforced.

