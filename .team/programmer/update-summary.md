# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p0t4-hide-zero-tax-save-rate`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only scope; no touch/consume of excluded libs; reuse existing `OrderTotalsSchema`/`calculateOrderTotals`/`DEFAULT_TAX_RATE_PERCENT`, `TimeUtil`, and Orders-page patterns; no new abstractions; strict TypeScript with Zod schemas as source of truth (§5); Tailwind rules unchanged (no new classes/styles planned).
- Follows PROJECT.md Rules for the Programmer: reuse order respected; external/persisted shapes validated with Zod.
- Testing policy `shared`, but `reviewer.unitTests=disabled` and task `Unit tests: not required`: no new unit tests. Reviewer-owned spec files are not edited except under the recorded one-time P0T4 exception (task-board Decisions, 2026-12-31): minimal `taxRatePercent` type-alignment fields only, no behavior/expectation changes.

### Changes

- Domain (`libs/console/domain/src/lib/schemas/`): `order.ts` — added persisted `taxRatePercent: z.number().nonnegative().default(DEFAULT_TAX_RATE_PERCENT)` to `OrderSchema`, optional `taxRatePercent` input to `CreateOrderSchema`, and a `superRefine` check that `tax === round((subtotal - discount) * rate / 100)`; `receipt.ts` — same persisted field + consistency check on `ReceiptSchema`; `order-totals.ts` — `OrderTotalsSchema.taxRatePercent` tightened to `.nonnegative()` (still source of truth via `calculateOrderTotals`).
- Mock data-access: `orders.collection.ts` passes `validatedInput.taxRatePercent` into `calculateOrderTotals` and stores `totals.taxRatePercent` on created orders; `seeds/orders.ts` stores `totals.taxRatePercent`; `seeds/receipts.ts` seeded receipts carry `taxRatePercent: 11` (matches their tax amounts); `seeds/index.ts` secondary order/receipt carry rate (0 / from order); `mock-database.ts` receipts carry `order.taxRatePercent`; `seeds/transactions-history.ts` casts seeded receipt input to `Receipt` (mirrors existing `Order` cast) to satisfy output type.
- UI hide-zero-tax (`tax !== 0`): new-order totals summary row (`new-order-page.html`), confirmation summary rows (`new-order-page.ts`), order detail dialog tax row (`order-detail-dialog.html`), and printed receipt tax line (`order-payment-dialog.ts`). Non-zero tax remains visible; tax support not removed.
- Spec type-alignment under one-time P0T4 exception (task-board Decisions 2026-12-31): added `taxRatePercent: 0` to `pendingOrder` and receipt literals in `order-payment-dialog.spec.ts` only (2 added lines; no behavior/expectation changes).

### Verification

- `pnpm nx run @console/domain:typecheck` → succeeded; `@console/domain:lint` → succeeded.
- `pnpm nx run @console/data-access-mock:typecheck` → succeeded (after the `transactions-history.ts` cast; initial failure was that app-code input/output mismatch, fixed without test files); `@console/data-access-mock:lint` → succeeded.
- `pnpm nx run @console/feature-orders:typecheck` → succeeded; `@console/feature-orders:lint` → succeeded.
- `pnpm exec tsc -p apps/console/tsconfig.app.json --noEmit` → exit 0.
- `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)` (runtime/transpile only).
- Spec-inclusive typecheck (`pnpm exec tsc -p /tmp/opencode/tsconfig.p0t4-spec-check.json`, extends feature-orders tsconfig with specs included): before exception fix → TS2741 at spec lines 17/64; after adding `taxRatePercent: 0` literals → exit 0. `@console/feature-orders:typecheck` + `:lint` re-run → succeeded; oxfmt check on spec → correct format.
- `pnpm exec oxfmt` on changed TS files → correct format (`--check` passes after formatting 3 files).
- No excluded-area files changed. Orchestrator bookkeeping files were already modified at task start.

### Notes for the Reviewer

- SPEC TYPE BREAK RESOLVED under recorded one-time P0T4 exception: initial evidence was TS2741 in `order-payment-dialog.spec.ts` at line 17 (`pendingOrder: Order` missing `taxRatePercent`) and line 64 (receipt literal missing `taxRatePercent`) under spec-inclusive typecheck. Orchestrator recorded the exception in task-board Decisions (2026-12-31, applying developer "continue until P1 / don't get stuck" instruction, same pattern as P0T1 F1); Programmer applied only the two `taxRatePercent: 0` type-alignment lines. Spec-inclusive typecheck now exits 0; no expectations/behavior changed.
- Default rate behavior: new orders created through mock collection store `taxRatePercent` from totals (default 0 when input omits it); seeded orders likewise default 0; seeded receipts with tax carry 11.
