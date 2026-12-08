## Checklist: Phase 9 — Translation and Copy Migration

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


