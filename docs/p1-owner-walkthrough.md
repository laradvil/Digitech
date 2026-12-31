# P1 Owner Walkthrough (Mock Data)

**Goal:** Validate a full day at the shop using console mock mode only (no Firebase).  
**Phase exit (P1):** Owner watches a whole day and agrees with the flow.

## Setup

1. Start console locally:
   - `pnpm nx run @app/console:serve` (or your usual dev command)
2. Open the console app in a browser (tablet-sized window is ideal).
3. Use mock accounts (dev QA). Passwords are mock-only fixtures.

| Role | Identifier | Password | Notes |
| --- | --- | --- | --- |
| Owner (workspace 1) | `watchmankeeper` | `111111-password` | Can manage users/settings |
| Cashier (workspace 1) | `pulse-judge` | `123456-password` | Day-to-day cashier |
| Cashier (workspace 1) | `half-crab` | `222222-password` | Second staff for switch-user test |
| Owner (Harbor) | `harbor-owner` | `444444-password` | Second workspace (optional isolation smoke) |
| Cashier (Harbor) | `harbor-cashier` | `555555-password` | Optional |

Pending activation fixture (optional): `u-cashier-pending` / activation code `ACTIVATE24` (seed) — use if testing activation flow.

If mock data looks stale/corrupt: clear localStorage keys used by mock DB/session (or run `window.__resetMockDb()` in dev console if available), then reload.

## Walkthrough script (map to roadmap “A day at the shop”)

### 1) Staff account provisioning (owner)
- [x] Sign in as owner (`watchmankeeper`).
- [x] Open Users/Access management.
- [x] Create a new staff account (pending activation).
- [x] Confirm activation code is shown/handled as designed (mock flow).

### 2) Staff activation
- [x] Go to activation screen.
- [x] Activate a pending account with activation code + set password.
- [x] Confirm the activated user can sign in.

### 3) Staff sign-in
- [x] Sign in as cashier (`pulse-judge`).
- [x] Confirm landing page/navigation is role-appropriate.

### 4) Take an order (pending)
- [x] Create a new order with multiple items and a note (if supported).
- [x] Save/confirm order is created as **PENDING**.
- [x] Confirm totals look right (discount/tax as applicable; tax is hidden when zero).

### 5) Kitchen ticket (manual/print expectation)
- [-] Open/print kitchen ticket for the pending order (if available in UI).
- [-] If not available, note as gap (P4/P-later candidate).

### 6) Payment + receipt
- [x] Complete payment (cash/QRIS/card/e-wallet as available in mock).
- [x] Confirm order becomes **PAID**.
- [x] Confirm receipt shows: store name from settings, local time, correct totals.
- [x] Confirm stock decreased for purchased items.

### 7) Lock screen (step away)
- [x] Lock the screen.
- [x] Confirm open orders/widget state is visible as intended.
- [x] Confirm **no customer details** are exposed on lock screen.
- [x] Unlock as the same user with password.
- [x] Confirm unfinished cart survives lock (if a cart was in progress).

### 8) Switch user on same tablet
- [x] Lock screen again.
- [x] Switch to a different staff member (or go to sign-in as different user).
- [x] Sign in as `half-crab`.
- [x] Confirm session is replaced by the new user.
- [x] Confirm unfinished cart from previous user is cleared.

### 9) Cancel pending order
- [x] Create another pending order.
- [x] Cancel it with a reason.
- [x] Confirm status/reason are recorded and visible.

### 10) End-of-day check (mock)
- [x] Review orders list (live updates / load more).
- [x] Filter by date/status and confirm counts/totals make sense.
- [x] Do a quick “cash count vs sales” sanity check (manual).

## P1 checks to confirm

- [x] No PIN UI remains; password flow works (sign-in, activation, lock/unlock, switch user).
- [x] Mock data persists after reload (`persistDb`).
- [x] Orders list updates live and supports “Load more”.
- [x] Stock decreases on payment.
- [x] Receipt uses store name from settings and local time.
- [x] Zero tax stays hidden (but tax rate is stored on order).

## Feedback capture (fill during walkthrough)

| Step | Pass/Fail | Notes (what felt wrong/confusing) | Severity (blocker/major/minor) |
| --- | --- | --- | --- |
| 1. Provision staff |  |  |  |
| 2. Activation |  |  |  |
| 3. Sign-in |  |  |  |
| 4. Create pending order |  |  |  |
| 5. Kitchen ticket |  |  |  |
| 6. Payment + receipt |  |  |  |
| 7. Lock/unlock + cart survives |  |  |  |
| 8. Switch user + cart cleared |  |  |  |
| 9. Cancel pending order |  |  |  |
| 10. End-of-day review |  |  |  |

## Decision questions (from roadmap)

- Do customers pay before or after eating?
- Does the kitchen need a printed ticket?
- Is there a service charge, and is tax inside menu prices or added?
- Who may refund a sale?
- Can the shop stop selling while the internet is down?

## After walkthrough

- Update `docs/roadmap.md` with confirmed flow/decisions.
- Create follow-up tasks for gaps (P1 fixes or P4T6/P2+ items).
- Mark P1T7 done only after developer confirms walkthrough outcome.
