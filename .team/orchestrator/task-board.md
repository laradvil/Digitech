# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t4-hide-zero-tax-save-rate`
- **Goal:** Persist tax rate on each order (default 0) and hide tax lines in console UI when tax is zero.
- **Scope:**
  - Console scope only (`apps/console/` + dependencies). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Domain/schemas: ensure order persists tax rate (add `taxRatePercent` to `OrderSchema` / creation inputs as needed; keep `OrderTotalsSchema` as source of truth). Keep totals math consistent (`total = subtotal - discount + tax`, tax derived from rate). Update receipt schema only if needed for consistency with stored order/receipt data; keep Zod validation strict.
  - Data-access/mock: save tax rate on created/persisted orders and receipts; update seeds/mock DB mappings so mock orders/receipts carry the rate (default 0).
  - UI (console orders): hide tax line when tax is zero/default-zero in new order summary, order detail dialog, and payment/receipt display; keep tax visible when non-zero. Do not remove tax support.
  - Verification: run scoped typecheck/lint/build checks for affected console projects; record commands/results. If a Reviewer-owned spec breaks due type changes, do not get stuck: record it clearly in summary (and do not expand scope into unrelated refactors).
- **Acceptance criteria:**
  - Orders persist a tax rate value (default 0) and tax amount; stored totals remain consistent.
  - Zero-tax lines are hidden in relevant console order/checkout/detail/payment receipt views.
  - Non-zero tax remains representable and visible.
  - No unrelated refactors outside task scope.
  - Affected console checks pass / issues recorded with evidence.
- **Unit tests:** not required
- **Out of scope:**
  - P0T5-P0T7 (bundle, functions cleanup, CI).
  - New tax settings UI or per-order tax editing (future roadmap).
  - Firebase/P1+ work.
  - Editing excluded libs or Reviewer-owned test files.

## Backlog

1. `P0T5` Shrink console initial bundle / fix budget failure.
2. `P0T6` Check `main` for `functions/src`, then safely remove `functions/lib` if appropriate.
3. `P0T7` Add/adjust CI for console-scoped lint, test, build.
4. `P1` Full day on mock data (P1T1-P1T7) after P0 complete.
5. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

## Known Flakes

| Test | Failure rate | First seen |
| --- | --- | --- |

## Decisions

| Date | Decision |
| --- | --- |
| 2026-12-31 | Developer: focus only on `apps/console/` + its dependencies. Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`; if console/deps depend on them, remove the dependency/usage. No confirmation needed; do not get stuck. |
| 2026-12-31 | Developer: P0T2 (landing lint) is skipped/N-A for console scope. |
| 2026-12-31 | `docs/roadmap-tasks.md` is a reference plan maintained by Orchestrator; active execution remains in `.team/orchestrator/task-board.md`. |
| 2026-12-31 | Developer (P0T1 F1): one-time exception granted for Programmer-created `test/console-data-access.ts` as P0T1 console-test-baseline support shim; Reviewer may proceed with review/approval (no code change required for this finding). |
| 2026-12-31 | Developer: Orchestrator may merge approved task branches into `dev/v2` locally and continue P0 tasks without waiting for per-task developer merge confirmation; stop at P1 checkpoint. Do not push unless explicitly asked. |
| 2026-12-31 | Orchestrator (applying developer "continue until P1 / don't get stuck" instruction, same pattern as P0T1 F1): one-time P0T4 exception allows minimal edit to Reviewer-owned spec `libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` to add required `taxRatePercent` fields (type-alignment only); no behavior/expectation changes. |
| 2026-12-31 | Developer (P0T4 F1): explicitly approved option 1 one-time exception for the exact minimal type-alignment edit in `libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` (`taxRatePercent: 0` literals only). Reviewer may proceed. |
