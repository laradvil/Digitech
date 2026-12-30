# Review Checklist

> Written by the Reviewer.

**Branch:** `p0t4-hide-zero-tax-save-rate`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of full diff (domain schemas, mock collection/seeds/db, orders UI templates/TS, spec diff). No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer. Programmer-reported (not rerun): `@console/domain` typecheck+lint passed; `@console/data-access-mock` typecheck+lint passed; `@console/feature-orders` typecheck+lint passed; `pnpm exec tsc -p apps/console/tsconfig.app.json --noEmit` exit 0; vitest `2 files / 4 tests passed`; spec-inclusive tsc exit 0; oxfmt passed.
- [x] Contract Compliance note present and matches the changes (includes recorded spec exception note).
- [x] Acceptance criteria met: `taxRatePercent` persisted/default 0 on orders/receipts with consistent totals math (`superRefine` + `calculateOrderTotals`); zero-tax lines hidden in new-order summary/confirmation, order detail, printed receipt; non-zero tax remains representable/visible; no unrelated refactors.
- [x] Project Contract and project rules followed (F1 resolved by explicit developer decision; console-scope, reuse, strict TS/Zod, no excluded libs touched).
- [x] No secrets in the diff (static inspection).

## Findings

- [x] **F1 (resolved, developer exception):** Programmer edited Reviewer-owned spec `libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` (2 lines adding `taxRatePercent: 0`, type-alignment only). Developer explicitly approved OPTION 1 one-time exception for this exact minimal edit (recorded `.team/orchestrator/task-board.md`, 2026-12-31, "Developer (P0T4 F1)"). No other blockers.

## Suggestions

- Domain/mocks/UI code changes looked consistent on static review (rate persisted/defaulted, consistency checks, zero-tax UI guards). No action required.
