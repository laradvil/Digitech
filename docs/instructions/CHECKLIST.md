# Project Posisu Console Checklist (DEV)

## Status and Scope

**Status:** Active baseline with an ordered future roadmap  
**Scope:** `@app/console`, active `libs/console/*`, and active `libs/shared/*` dependencies  
**Out of scope:** Landing app, landing libraries, and Inventory, New Order, and User Profile placeholders. Dashboard analysis is activated for Phase 13 but is not yet a shipped route.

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
- [x] Verify mobile, tablet, desktop, compact/loose density, and reduced-motion behavior.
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
- [x] Test payment selection, payment cancellation/failure/retry, order cancellation, and successful payment without duplicate orders or payments.

### Brick 7 — Complete the pending-list payment receipt flow

- [x] Show the successful payment and receipt summary after payment launched from the pending list.
- [x] Offer receipt printing from the completed flow and handle blocked or failed print windows clearly.
- [x] Ensure retrying print does not submit payment again.
- [x] Test receipt details, print failure/retry, and order/payment state after completion.

### Brick 8 — End-to-end verification

- [x] Localize routed page, cart, validation, pending-list actions, payment, and receipt copy in English and Indonesian.
- [x] Add integration coverage from product selection and pending save, returning to the pending list, then payment and receipt.
- [x] Verify new-order creation never opens payment or cancellation and always returns to the pending list.
- [x] Verify payment and order cancellation are unavailable outside the pending/active Orders list.
- [x] Verify refresh, keyboard-only operation, focus management, screen-reader announcements, and touch targets.
- [x] Manually verify the full workflow at mobile, tablet, and desktop breakpoints.
- [x] Verify all new route controls are Angular Material controls and no raw native control substitutes remain.

**Exit criteria:** cashiers can navigate from Orders to `/terminal/orders/new`, build and save an order as pending through Material controls, and return to the pending/active list. Payment and order cancellation are initiated only from that list; failures and payment cancellation leave the order pending, and successful payment produces a printable receipt without duplicate orders or payments.

## Phase 10 — User Onboarding, Settings, and Dynamic Access

Replace the fixed role-to-capability map with provider-neutral, data-backed role/resource/action authorization. Deliver user creation and activation before expanding into the broader Access and Settings workflows. Keep implementation mock-first; production repositories and Firebase enforcement are in the later phases documented in [CHECKLIST-PROD](./CHECKLIST-PROD.md).

Priority order: **P0** settles account, credential, and authorization policy; **P1** builds schemas, contracts, trusted mock foundations, and the first user-onboarding workflow; **P2** expands administration, personal Settings, and Translation. Complete dependencies before starting each dependent subphase.

### Phase 10A — User onboarding, authorization, and security policy (P0)

- [x] Define Settings boundaries: General, UI/UX, and Widgets are personal; Access is workspace-wide and ADMIN/OWNER-only; Translation edits app catalogs and is ADMIN-only
- [x] Scope roles and user-role assignments to a workspace (workspace-scoped)
- [x] Support custom workspace roles while locking built-in `ADMIN`, `OWNER`, and `CASHIER` roles (non-editable); custom roles can be adjusted/archived later
- [x] Use a single-role-per-user assignment model (custom roles cover hybrid permission sets)
- [x] Define user-account ownership scope: non-`ADMIN` accounts (`OWNER`, `CASHIER`, custom roles) are owned by a single workspace, while `ADMIN` accounts are global (cross-workspace)
- [x] Resolve active `workspaceId` to the default seeded workspace (`ws-default`) for global `ADMIN`, support ADMIN workspace selection, and resolve single-workspace ownership for workspace users; define tenant isolation for workspace-owned records
- [x] Define the closed `(resource, action)` catalog (`orders:read`, `orders:write`, `orders:filter-any-date`, `catalog:manage`, `images:read`, `images:manage`, `settings:access`, `users:manage`, `access:manage`, `translations:manage`, `widgets:active-orders:read`, `widgets:shift-summary:read`), allow-only grants with deny-by-default precedence, capability-driven landing route order (`orders:read` → `/terminal/orders`, else `catalog:manage` → `/terminal/products`, else `settings:access` → `/terminal/settings`), and non-overridable invariants (`cashierId` ownership, Today-only cashier filter, `ADMIN`-only translations, `ADMIN`/`OWNER`-only user/access management)
- [x] Define ADMIN/OWNER user-management authority per workspace (`OWNER` cannot create or mutate global `ADMIN` accounts or grant permissions they lack), supported lifecycle actions, protected fields, `AccessAuditEvent` audit schema fields, per-workspace last-admin safeguard (at least 1 active `OWNER` per workspace), indirect self-escalation protections, and UI ownership (`Users` route vs. `Settings -> Access`)
- [x] Define explicit account states: a user without a PIN credential is `PENDING_ACTIVATION`; a successfully activated account is `ACTIVE`; suspension (`SUSPENDED`) is a separate state and must not erase the user's PIN credential
- [x] Remove public `/lock` self-sign-up (`signUp` / `createCashier`) in favor of admin-provisioned activation, and switch public `/lock` sign-in from the user-list dropdown to identifier (`handle` or `email`) + PIN input to prevent account enumeration
- [x] Require a single-use, 24-hour expiring activation code before a pending user can set a PIN; deliver once in a copy dialog to the issuing ADMIN/OWNER, store only salted hash + `expiresAt` + `usedAt`, and invalidate prior unused codes on reissue
- [x] Confirm PIN sign-in for public authentication and same-user PIN reauthentication for in-session lock; keep sign-out separate
- [x] Keep existing seeded mock users (`u-admin`, `u-owner-1`, `u-cashier-1`, `u-cashier-2`) as `ACTIVE` with known dev PIN credentials, and seed example `PENDING_ACTIVATION` and `SUSPENDED`/inactive user fixtures to verify onboarding, activation, and suspension flows
- [x] Require an exact 6-digit numeric PIN signed in via `handle` or `email`, hashed with async WebCrypto (`PBKDF2`/`SHA-256` + per-user salt), and invalidate active/locked sessions immediately on suspension, PIN reset, or membership revocation; never store raw PINs
- [x] Define brute-force protections (5 failed PIN attempts trigger a 5-minute temporary cooldown without permanent auto-suspension) and generic anti-enumeration authentication failures
- [x] Keep `inactivityTimeoutMinutes` as a personal per-user preference, and keep user-enabled lock-screen widgets (`activeOrders`, `shiftSummary`) visible during in-session locks (while hidden on the public unauthenticated `/lock` screen)
- [x] Use fixed safe guest/device defaults on `/lock` when `currentUser()` is `null`
- [x] Define widget eligibility as workspace-evaluated resource/action access (reconciling the deferred Phase 8 daily session-performance widget using local calendar `Today` paid-orders/sales/average-ticket stats scoped by `cashierId` or `orders:filter-any-date`); each user may select only eligible widgets for the active workspace, and widget preferences/data remain private to that user
- [x] Define behavior when a user loses widget access, including immediately hiding the widget and blocking access to its underlying data

**Exit:** workspace scoping, account ownership, single-role & locked built-in/custom-role rules, 24h activation code, exact 6-digit PIN, 5-attempt/5-minute cooldown, role/grant catalog, session-invalidation, guest defaults, widget eligibility, administrative-safety, and non-overridable rules are settled and documented in [CONTRACT.md](./CONTRACT.md).

### Phase 10B — User, credential, and authorization schemas (P0)

- [x] Align `MockDatabase.createUser` and user input/seed contracts with the updated `UserSchema` fields (`displayName`, `email`), lifecycle status, and single-workspace vs. global `ADMIN` ownership
- [x] Add validated schemas and types for workspace identity (`Workspace`, `WorkspaceId`), account profile/status, 24h activation proof metadata, and protected 6-digit PIN credential metadata; never model a raw PIN as persisted user data
- [x] Add validated shared-domain schemas and types for workspace-scoped roles (locked built-in flags vs. custom roles), closed `(resource, action)` pairs, allow-only grants, single-role user-role assignments (`workspaceId` + `userId` + `roleId`), `AccessAuditEvent` records (`workspaceId`-tagged), and user-owned Settings/lockscreen/inactivity/widget preferences
- [x] Define migration and seed behavior from the current `UserRole` enum, static `ConsoleCapability` map (explicit mapping to `(resource, action)` pairs plus `users:manage`, `access:manage`, `translations:manage`, and widget resources), existing seeded `ACTIVE` users (with hashed dev PINs), new seeded `PENDING_ACTIVATION` (with valid 24h dev activation code) and `SUSPENDED` example users, existing seeded orders/products/categories/images (bound to `ws-default`), and existing global `localStorage` settings

**Depends on:** Phase 10A.

**Exit:** validated workspace/user/auth/access/audit shapes and a deterministic migration plan are approved before contracts or mock persistence are added.

### Phase 10C — Provider-neutral identity and access contracts (P1)

- [x] Add a provider-neutral user-management contract for creating, reading, updating, suspending/reactivating, and assigning a workspace-scoped role to users (respecting single-workspace ownership vs. global `ADMIN`)
- [x] Extend `AuthRepo` with active `workspaceId` session resolution (`ws-default` for `ADMIN`), 24h activation-code consumption, exact 6-digit PIN enrollment/verification/reset, same-user lock-screen reauthentication, 5-attempt/5-minute cooldown tracking, and active-session invalidation/re-evaluation contracts
- [x] Add provider-neutral repository contracts for workspace-scoped custom roles and allow-only resource/action grants, `AccessAuditEvent` recording/querying, and per-user Settings/widget preferences

**Depends on:** Phase 10B.

**Exit:** contracts distinguish pending activation, active and suspended users; single-workspace users vs. global `ADMIN`; active workspace context; public authentication and in-session reauthentication; audit logging; and user-owned preferences and workspace authorization.

### Phase 10D — Trusted mock user and authorization foundation (P1)

- [x] Implement mock persistence for workspaces (`ws-default`), users (including seeded `ACTIVE`, `PENDING_ACTIVATION`, and `SUSPENDED` examples), account status, hashed 24h activation codes, salted/hashed PIN credentials, locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`), custom workspace roles, allow-only resource/action grants, append-only `AccessAuditEvent` logs, and user-owned preferences
- [x] Implement async WebCrypto (`PBKDF2`/`SHA-256` with per-user salt) mock 6-digit PIN enrollment and verification, one-time 24h activation-code use/expiry, recovery, 5-attempt retry limits, and 5-minute cooldown according to policy
- [x] Replace static-only authorization checks with a shared workspace-aware dynamic evaluator consumed by `RoleAccessService`, `*posAccessFor`, route guards, navigation, stores, and repository boundaries, then remove the parallel static `ROLE_CAPABILITIES` / `hasCapability` authorization source
- [x] Enforce per-workspace ADMIN/OWNER user-management authorization, immutability of locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`), privilege-subset rules (preventing `OWNER` from creating/mutating global `ADMIN` accounts or grants above their authority), default-deny checks, actor and `workspaceId` revalidation, cross-workspace isolation, and live session invalidation/route re-evaluation on suspension, PIN reset, or grant/membership revocation; prevent self-escalation and require at least 1 active `OWNER` per workspace
- [x] Preserve cashier order assignment and image read/manage boundaries within the active workspace in the evaluator and mock repositories

**Depends on:** Phase 10C.

**Exit:** mock repositories enforce workspace isolation, built-in role immutability, account lifecycle, activation, hashed PIN verification, audit logging, and dynamic role/grant policy independently of UI state with no parallel static authorization source remaining.

### Phase 10E — Users menu and account-creation workflow (P1; first delivered admin workflow)

- [x] Add a Users navigation item and `/terminal/users` route visible and accessible only via `users:manage` (ADMIN/OWNER in the active workspace); enforce the same restriction in route guards and user-management repositories
- [x] Let ADMIN/OWNER create workspace users as `PENDING_ACTIVATION` (with global `ADMIN` creation/mutation restricted to authorized `ADMIN` actors), assign one approved workspace role within their privilege boundary, and issue a single-use, 24-hour activation code via a one-time reveal/copy modal
- [x] Provide workspace-scoped user list/search, account-status visibility, and access/user audit history; support approved profile edits, suspend/reactivate, activation-code reissue/revocation, and PIN reset initiation flows
- [x] Allow ADMIN/OWNER to initiate PIN reset without viewing or choosing the user's PIN; follow the approved re-enrollment and active/locked session-revocation policy
- [x] Prevent account creation, workspace assignments, or edits from bypassing single-workspace ownership, privilege-subset, self-escalation, and `>= 1` active `OWNER` per-workspace safeguards

**Depends on:** Phases 10A–10D.

**Exit:** authorized workspace administrators can provision pending users and deliver one-time 24h activation codes, and no new account can authenticate before completing activation.

### Phase 10F — PIN activation, sign-in, and lock-screen experience (P1)

- [x] Remove the unauthenticated public `signUp` (`createCashier`) form and the open mock-user dropdown from `/lock`, replacing public sign-in with `handle`/`email` + exact 6-digit numeric PIN authentication under the anti-enumeration policy
- [x] Let a `PENDING_ACTIVATION` user prove account ownership with the 24h activation code and enroll a 6-digit PIN; transition to `ACTIVE` only after successful enrollment
- [x] Add public PIN sign-in with active-workspace resolution (`ws-default` for `ADMIN`, owning workspace for workspace users, rejecting `PENDING_ACTIVATION` or `SUSPENDED` users), localized validation, generic failure states, 5-attempt/5-minute cooldown feedback, and capability-driven default workspace routing (`orders:read` → `/terminal/orders`, else `catalog:manage` → `/terminal/products`, else `settings:access` → `/terminal/settings`)
- [x] Require the active user's 6-digit PIN to unlock an in-session lock; preserve that user's active workspace, role, and session state without switching accounts, while providing an explicit **"Sign out `<user>`"** escape hatch on abandoned terminals (safely handling unsaved `/terminal/orders/new` drafts)
- [x] Integrate PIN reauthentication with manual and personal inactivity locks, stop `Shell`'s inactivity timer from locking while signed out, keep user-enabled `activeOrders` and `shiftSummary` widgets visible during in-session locks (while hidden when signed out), and apply fixed safe guest defaults on `/lock` when signed out

**Depends on:** Phase 10D; activation and reset controls must use the authorized Users workflow from Phase 10E.

**Exit:** pending and suspended users cannot sign in; active users can sign in to their authorized workspace or resume only their own locked session under the approved PIN policy without exposing account existence or abandoned-session data.

### Phase 10G — Workspace Access administration UI (P2)

- [x] Gate `Settings -> Access` on `access:manage` (replacing the temporary `catalog.manage` check) for authorized ADMIN/OWNER users in the active workspace
- [x] Build the Access category to view locked built-in roles (`ADMIN`, `OWNER`, `CASHIER`) as read-only, create/edit/archive custom workspace roles, configure allow-only grants over the closed `(resource, action)` catalog within the actor's privilege boundary, and view workspace `AccessAuditEvent` history
- [x] Keep account creation, lifecycle operations, and workspace user-role assignment in the Users menu; role/grant management must use the shared workspace-aware authorization evaluator

**Depends on:** Phase 10D. The UI must not substitute for repository-level authorization or administrative safeguards.

### Phase 10H — Personal Settings and widget controls (P2)

- [x] Split Settings into General, UI/UX, Widgets, Access, and Translation categories with responsive, keyboard-accessible navigation
- [x] Keep language and currency selection personal, available to every role, and under General
- [x] Persist General, UI/UX, and lockscreen preferences per user (appearance, density, accent, language, currency, route-transition, smooth-scroll, personal `inactivityTimeoutMinutes`, and `LockScreenService` toggles), hydrating on sign-in and reverting to fixed safe guest/device defaults on sign-out without cross-user leakage
- [x] Let users configure only their own eligible lock-screen widgets for the active workspace (including the deferred daily session-performance widget with local `Today` stats); enforce workspace-scoped widget grants and workspace-scoped widget data at both the UI and data-access boundary while keeping authorized widgets visible during in-session lock and immediately hiding/blocking data on grant revocation

**Depends on:** Phase 10C for personal preference contracts; widget configuration also depends on Phase 10D's evaluator and grant enforcement.

### Phase 10I — Translation catalog policy and contracts (P2)

- [x] Define workspace-scoped editable catalog scope, supported locales, runtime override/merge behavior over bundled `/i18n/*.json` files, interpolation placeholder (`{{...}}`) validation, edit/publish and reset-to-default behavior, and required change history; keep management ADMIN-only
- [x] Add validated schemas and types for workspace-scoped translation catalog overrides, metadata, and change history
- [x] Add a provider-neutral repository contract for reading/updating/resetting active-workspace catalogs and enforcing `translations:manage` (ADMIN-only) access

**Depends on:** Phase 10A's authorization policy. Catalog work follows the initial user-onboarding workflow.

### Phase 10J — Mock Translation persistence and editor (P2)

- [x] Split bundled copy into `common`, `orders`, `products`, `categories`, `gallery`, `users`, `settings`, `access-admin`, and `shell` feature-area catalogs; migrate existing translation keys and localize the Users page's currently hard-coded copy
- [x] Implement mock workspace-scoped translation catalog override persistence with placeholder/schema validation, `TranslocoLoader` deep-merge over bundled JSON defaults, reset-to-default support, and ADMIN actor revalidation
- [x] Gate `Settings -> Translation` on `translations:manage` (replacing hardcoded `role === 'ADMIN'`) and build the ADMIN-only editor for the active workspace's catalogs while enforcing authorization at the trusted data boundary

**Depends on:** Phase 10I. Mock-mode catalog management is implemented; production persistence remains deferred.

### Pre-Phase 10K — Workspace Menu and management (P2)

- [x] Add a **Workspaces** menu and management page available to global `ADMIN` accounts, with a workspace directory and create/update operations
- [x] Create a new workspace together with its initial `PENDING_ACTIVATION` `OWNER` invitation; persist both as one setup operation and keep the workspace in setup-pending state until the OWNER activates
- [x] Reveal a single-use, 24-hour activation code for the initial OWNER and let an ADMIN reissue it if it expires; mark the workspace ready after OWNER activation while preserving the active-OWNER invariant for ready workspaces
- [x] Let global `ADMIN` select the active workspace; re-evaluate permissions and refresh workspace-scoped data when the selection changes, without leaking state across workspaces
- [x] Provide a second workspace and representative workspace-owned users, roles, grants, orders, and translation overrides so isolation can be exercised in local verification

**Purpose:** Establish multi-workspace admin operation and test fixtures before Phase 10K's cross-workspace regression checks. Workspace owners remain limited to their own workspace.

### Phase 10K — Regression and exit validation (P2)

- [ ] Verify cross-workspace denial for Users, Roles/Grants/Assignments, Products, Categories, Images/ImageTags, Transactions/TransactionHistories, Orders, POS Icons, catalogs, and translations; verify global `ADMIN` access only through the selected workspace and workspace-owned users restricted to their assigned workspace.
- [ ] Verify built-in role immutability (`ADMIN`, `OWNER`, `CASHIER`) vs. custom role CRUD, single-role assignment, ADMIN/OWNER user-management authorization, privilege-subset boundaries, activation-code expiry/reuse/one-time reveal, pending/active/suspended transitions, session invalidation, last-OWNER and self-escalation safeguards, and audit logging.
- [ ] Verify exact 6-digit PIN enrollment/recovery, 5-attempt/5-minute cooldown, generic `handle`/`email` authentication failures, capability-driven routing, same-user session unlock, abandoned-lock sign-out and draft handling, widget visibility/revocation, safe guest defaults, and per-user preference isolation including inactivity timeout.
- [ ] Verify cashier order ownership and Today filtering, image access/management boundaries, category navigation, translation authorization/validation/reset, workspace-scoped catalogs, and smooth-scroll behavior.

**Depends on:** run focused tests with each subphase; complete this regression pass after Phases 10D–10J, Pre-Phase 10K, and Phase 11 workspace-isolation remediation.

**Phase 10 exit criteria:** the mock console enforces workspace isolation, user lifecycle, activation, hashed PIN authentication, audit logging, and dynamic grants at trusted repository boundaries without parallel static policies; ADMIN/OWNER can create and manage workspace users through the Users menu; pending users activate only with valid proof and PIN enrollment; users can sign in and unlock only their own session; ADMIN/OWNER can manage workspace roles/grants; ADMIN can manage active-workspace translation overrides; every user can configure only their own permitted widgets and personal preferences; and current order-ownership and image-access rules remain enforced.

## Phase 11 — Workspace-Owned Data Isolation Remediation (P0)

Code review found that product and category records carry `workspaceId`, but
several mock collection reads and mutations do not enforce it. Close this
contract gap before adding more workspace-scoped reports or analytics.

- [ ] Require and validate `workspaceId` on persisted tenant records: Products, Categories, workspace Users, Roles, Grants, UserRoleAssignments, Images, ImageTags, Transactions, TransactionHistories, Orders, and POS Icons. Keep global ADMIN identities global and bind legacy default-workspace data to `ws-default`.
- [ ] Scope all collection list, lookup/by-ID, stats, orderable-product/category, duplicate-name, and relationship checks to the actor's active workspace. Scope every create/update/patch/delete target likewise; global ADMIN data operations must use the selected workspace.
- [ ] Reject cross-workspace references, including Product → Category, Image → ImageTag, Order → Product, Transaction/TransactionHistory → Order/Payment, and User → Role/Grant assignment.
- [ ] Add Harbor fixtures for every applicable entity family and verify both allowed same-workspace operations and denied cross-workspace reads/writes at repository boundaries.

**Depends on:** Phase 10A–10D contracts and workspace fixtures. Complete this
remediation before Phase 12 or Phase 13; Phase 10K remains the developer-owned
cross-workspace regression and exit pass.

**Exit criteria:** every listed tenant entity and reference is isolated by
`workspaceId` at schema, seed/migration, query, and mutation boundaries; global
ADMIN access follows only the selected active workspace.

## Phase 12 — Transaction History and Reports (P1)

Add a workspace-scoped reporting page with a paginated transaction history.
Make its access rules and aggregation boundaries provider-neutral and enforce
them in the trusted data layer as well as the UI.

- [ ] Define the report/history row contract over Orders, Payments, Transactions, and TransactionHistories so paid records are not double-counted and canceled orders remain identifiable; define report totals and clearly separate paid revenue from canceled amounts.
- [ ] Add a closed `reports:read` permission (or an explicitly approved equivalent) and seed the built-in grant policy: CASHIER sees only their own cashier-assigned records; OWNER sees the full active workspace, including all cashiers; global ADMIN sees only the selected active workspace. Revalidate actor, workspace, and cashier scope at repository boundaries.
- [ ] Add a dedicated `/terminal/reports` route/navigation destination for transaction history and report summaries; keep payment and cancellation mutation flows on the Orders page.
- [ ] Provide date filters for a selected date, Today, This week, This month, and Last 12 months, using consistent local-calendar boundaries and time zone. OWNER and global ADMIN can use all ranges; CASHIER remains limited to Today and their own records under the existing policy.
- [ ] Filter history by `CANCELED` and `PAID` (display the paid/completed state as **Completed / Paid**); exclude pending orders from the completed/canceled history unless an explicit later requirement adds them.
- [ ] Add pagination with a default page size of 10 and exactly 10, 25, 50, and 100 as choices; preserve correct totals and reset/clamp the page when filters change.
- [ ] Show loading, empty, error, and populated states with responsive, accessible, localized console patterns.
- [ ] Verify date boundaries, status filtering, totals, pagination, workspace isolation, Owner/Cashier/Admin visibility, and denied cross-cashier access at repository and route boundaries.

**Depends on:** Phase 11 workspace isolation and the existing Phase 10 authorization foundation.

**Exit criteria:** authorized users see correct paginated, date-filtered completed and canceled history and trustworthy report totals for only their permitted workspace/cashier scope.

## Phase 13 — Role-Aware Dashboard Analysis (P2)

Activate `libs/console/feature/dashboard` as an analytics destination. Use the
same workspace-scoped report definitions as Phase 12 so the dashboard and
transaction reports agree.

- [ ] Define the dashboard metrics, date-window behavior, local-calendar boundaries, and currency treatment before building charts or summary cards.
- [ ] Add a `/terminal/dashboard` route and capability-filtered navigation, revalidating dashboard access and data scope in the repository/provider boundary.
- [ ] CASHIER analytics must be limited to the signed-in cashier's own orders and performance. OWNER analytics must cover the entire active workspace and include comparable per-cashier performance. Global ADMIN analytics must follow the selected active workspace. Custom roles follow explicit grants and cannot bypass these data scopes.
- [ ] Reuse Phase 12 report aggregations and date windows; show workspace totals and cashier comparisons only to authorized workspace-wide viewers.
- [ ] Build a responsive, accessible, localized dashboard using shared console components, design tokens, and the required Steam Big Picture/cyberpunk visual system.
- [ ] Verify cashier isolation, Owner workspace-wide and per-cashier analytics, ADMIN active-workspace switching, custom-role denial, date-window consistency, and empty/loading/error states.

**Depends on:** Phase 11 workspace isolation and Phase 12 report definitions and aggregation contracts.

**Exit criteria:** Cashiers see only their own analytics; Owners see whole-workspace performance including each cashier; global ADMIN sees the selected workspace; all totals match the corresponding Phase 12 reports.

## Phase 14 — Optional UX, Documentation, and Extended Hardening (P3)

Lower-priority development ergonomics and polish for the shipped Phase 10 and
new reporting/dashboard workflows. These tasks follow the P0 isolation repair,
P1 reports, and P2 dashboard work unless explicitly reprioritized.

- [ ] Sync [PRODUCT.md](./PRODUCT.md) with active routes (`/terminal/orders/new`, `/terminal/image-gallery`, `/terminal/users`, `/terminal/workspaces`), instruction and guide links, workspace-scoped dynamic authorization architecture, and the five Settings categories (updated; awaiting local verification)
- [x] Add multi-workspace selection and workspace management UI — delivered on `/terminal/workspaces` under Pre-Phase 10K
- [ ] Add an explicitly dev/config-gated quick-switch or seeded-PIN helper on `/lock` for local QA ergonomics without weakening non-dev/production authentication (implemented with a production config replacement; awaiting local build, lint, and test results)
- [ ] Verify the existing New Order **Keep draft / Discard draft** confirmation covers sign-out from an abandoned lock screen; it is already reached through the route leave guard, while durable per-user recovery remains an option if the prompt is insufficient (Phase 10K local verification remains open)
- [ ] Enhance `Settings -> Access` with audit log filtering, JSON/CSV audit export, role cloning, and a pre-save grant-diff preview for destructive permission changes
- [ ] Enhance `Users` onboarding with bulk user provisioning/import and QR-code activation-link rendering for cashier handhelds/tablets
- [ ] Enhance `Settings -> Translation` with side-by-side `en`/`id` diffing, missing-key coverage checks, and JSON override import/export
- [ ] Consolidate and close any remaining unchecked verification items from Phases 7, 8, and 9B in the shared E2E console suite

**Exit criteria:** documentation reflects shipped behavior, dev-only helpers
are isolated from production paths, and selected workspace/audit/translation/E2E
polish items are resolved.
