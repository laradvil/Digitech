# Posisu Roadmap

Build an online-only POS for one shared tablet per store. Get a full day working on mock data first, then move it to Firebase.

| Phase | Goal | Done when |
| --- | --- | --- |
| P0 | Clean start | Tests, lint and build pass |
| P1 | A full day on mock data | An owner watches a whole day and agrees with the flow |
| P2 | Real accounts | Two test stores cannot see each other's data |
| P3 | First real sale | A sale is saved exactly once, even after a retry |
| P4 | Ready for one store | A full day closes with matching cash |
| P5 | Pilot | Two weeks with no lost or doubled sale |

## Decisions

- Food and beverage, assumed in Indonesia. One store per workspace.
- One tablet, usually the owner's, shared by staff. Owners choose the hardware.
- Each staff member signs in with email and password. There is no PIN.
- Online only for now. No internet means no sales; a phone hotspot is the backup.
- Tax defaults to 0 and stays hidden. It can be set per order later.

## A day at the shop

This is a draft of the flow. P1 tests it with an owner.

1. The owner creates staff accounts. Each person activates with a code and sets a password.
2. A staff member signs in on the tablet.
3. They take an order with items and notes. It is saved as pending.
4. The kitchen gets a printed ticket.
5. The customer pays by cash, QRIS, card or e-wallet and gets a receipt.
6. Stepping away locks the screen, which still shows open orders.
7. Another staff member taps their name and types their password.
8. A pending order can be canceled with a reason.
9. At closing, the cash is counted against the day's sales.

## Lock and switch user

- The lock screen lists the staff who have signed in on this tablet.
- The same person unlocks with a password. Another person signs in, which replaces the session.
- An unfinished cart survives a lock and is cleared when someone else signs in.
- Turn off password saving in the tablet's browser.
- Lock screen widgets show no customer details.

## Code rules

- Screens use only repository interfaces, with mock or Firebase behind them.
- Move one repository at a time to Firebase, in `libs/console/data-access-firebase`.
- Functions live in `apps/functions` and reuse the money rules in `console/domain`.
- The tablet creates IDs. Lists that change are live streams.
- Store data under `workspaces/{workspaceId}/`. Security Rules are the boundary, not route guards.
- Only a Function writes payments and receipts.

## P0 · Clean start

- [x] P0T1 Make tests pass: old aliases in `vitest.config.mts`, popover spec (console scope; excluded landing/popover libs not touched)
- [x] P0T2 Fix the lint error in `landing/ui/visual-stage` (skipped/N-A: out of console scope by developer decision)
- [x] P0T3 Fix the timestamp defaults in `product.ts`
- [x] P0T4 Hide the zero tax line and save the tax rate on each order
- [x] P0T5 Shrink the first load: 1.39 MB now, and the build fails at 1.5 MB
- [x] P0T6 Check `main` for `functions/src`, then remove `functions/lib`
- [x] P0T7 Run lint, tests and build in CI

## P1 · A full day on mock data

- [x] P1T1 Replace PIN with password in schemas, `AuthRepo` and mock
- [x] P1T2 Update the sign-in, activation and lock screens
- [x] P1T3 Add switch user to the lock screen
- [x] P1T4 Reduce stock on payment, use local time on receipts, take the store name from settings
- [x] P1T5 Make orders live and page them with "Load more"
- [x] P1T6 Keep mock data after a reload (`persistDb`)
- [x] P1T7 Walk through the day with an owner and update this roadmap

Owner walkthrough (mock, 2026-12-31): passed. Gap noted: kitchen ticket/print flow not available in UI yet (tracked under P4T1).

## P2 · Real accounts

- [ ] P2T1 Add `firebase.json`, emulators, dev and production projects, Firestore in `asia-southeast2`
- [ ] P2T2 Move to the Blaze plan, needed to deploy Functions, and set a budget alert
- [ ] P2T3 Write new Functions: create workspace, create staff, activate, suspend
- [ ] P2T4 Write Security Rules with tests, using workspace and permissions from custom claims
- [ ] P2T5 Build the Firebase `AuthRepo`: sign-in, lock, switch user
- [ ] P2T6 Register providers in production and choose mock or Firebase per repository

## P3 · First real sale

- [ ] P3T1 Move categories and products to Firebase
- [ ] P3T2 Move orders to Firebase with live updates
- [ ] P3T3 `completePayment` Function: check totals, number the receipt, reduce stock, never charge twice
- [ ] P3T4 Show when the internet is down and make retrying safe

## P4 · Ready for one store

- [ ] P4T1 Print receipts and kitchen tickets through the browser
- [ ] P4T2 Refund a paid order with owner approval
- [ ] P4T3 Open and close a shift with a cash count
- [ ] P4T4 Add a sold-out switch to products
- [ ] P4T5 Move users, roles, settings, images and reports to Firebase
- [ ] P4T6 Add what the walk-through showed, such as modifiers, tables or service charge

## P5 · Pilot

- [ ] P5T1 Add error monitoring, backups and a tested restore
- [ ] P5T2 Add App Check and do a privacy review
- [ ] P5T3 Run one store for two weeks

## Later, not scheduled

- Offline selling
- Self-service signup and billing
- A kitchen screen on a second device
- Direct printer support
- A second sign-in step for admins

## Questions for the first owner

- Do customers pay before or after eating?
- Does the kitchen need a printed ticket?
- Is there a service charge, and is tax inside menu prices or added?
- Who may refund a sale?
- Can the shop stop selling while the internet is down?
