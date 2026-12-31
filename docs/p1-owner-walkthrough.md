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
- [ ] Sign in as owner (`watchmankeeper`).
- [ ] Open Users/Access management.
- [ ] Create a new staff account (pending activation).
- [ ] Confirm activation code is shown/handled as designed (mock flow).

### 2) Staff activation
- [ ] Go to activation screen.
- [ ] Activate a pending account with activation code + set password.
- [ ] Confirm the activated user can sign in.

### 3) Staff sign-in
- [ ] Sign in as cashier (`pulse-judge`).
- [ ] Confirm landing page/navigation is role-appropriate.

### 4) Take an order (pending)
- [ ] Create a new order with multiple items and a note (if supported).
- [ ] Save/confirm order is created as **PENDING**.
- [ ] Confirm totals look right (discount/tax as applicable; tax is hidden when zero).

### 5) Kitchen ticket (manual/print expectation)
- [ ] Open/print kitchen ticket for the pending order (if available in UI).
- [ ] If not available, note as gap (P4/P-later candidate).

### 6) Payment + receipt
- [ ] Complete payment (cash/QRIS/card/e-wallet as available in mock).
- [ ] Confirm order becomes **PAID**.
- [ ] Confirm receipt shows: store name from settings, local time, correct totals.
- [ ] Confirm stock decreased for purchased items.

### 7) Lock screen (step away)
- [ ] Lock the screen.
- [ ] Confirm open orders/widget state is visible as intended.
- [ ] Confirm **no customer details** are exposed on lock screen.
- [ ] Unlock as the same user with password.
- [ ] Confirm unfinished cart survives lock (if a cart was in progress).

### 8) Switch user on same tablet
- [ ] Lock screen again.
- [ ] Switch to a different staff member (or go to sign-in as different user).
- [ ] Sign in as `half-crab`.
- [ ] Confirm session is replaced by the new user.
- [ ] Confirm unfinished cart from previous user is cleared.

### 9) Cancel pending order
- [ ] Create another pending order.
- [ ] Cancel it with a reason.
- [ ] Confirm status/reason are recorded and visible.

### 10) End-of-day check (mock)
- [ ] Review orders list (live updates / load more).
- [ ] Filter by date/status and confirm counts/totals make sense.
- [ ] Do a quick “cash count vs sales” sanity check (manual).

## P1 checks to confirm

- [ ] No PIN UI remains; password flow works (sign-in, activation, lock/unlock, switch user).
- [ ] Mock data persists after reload (`persistDb`).
- [ ] Orders list updates live and supports “Load more”.
- [ ] Stock decreases on payment.
- [ ] Receipt uses store name from settings and local time.
- [ ] Zero tax stays hidden (but tax rate is stored on order).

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
