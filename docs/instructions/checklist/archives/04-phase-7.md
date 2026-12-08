# Checklist: Phase 7 — QRIS Payment Scanning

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


