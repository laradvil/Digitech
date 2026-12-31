# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p1t4-order-stock-receipt-fixes`
- **Goal:** Fix mock day-flow order/payment behavior: reduce stock on payment, show local-time receipts, and use workspace/store settings name on receipts.
- **Scope:**
  - Console scope only (`apps/console/`, `libs/console/**` as needed). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - In mock payment completion (`libs/console/data-access-mock/src/lib/mock-database.ts` / related), reduce product stock when payment completes (once per successful completion), using safe validation (no negative stock; handle missing product defensively). Ensure existing requestId dedupe prevents double-reduction on retry path.
  - Use store name from workspace/settings (workspace name) for generated receipts instead of hardcoded `"Warung Kendari"`; keep schema/provider-neutral behavior.
  - Ensure receipt display uses local time formatting for `issuedAt` in console receipt UI (verify/fix as needed; stored timestamp may remain ISO).
  - Update any affected mock seeds/fixtures only as needed for consistency (console scope).
  - Run affected typecheck/lint/build and existing targeted tests; record commands/results.
- **Acceptance criteria:**
  - Stock decreases on completed payment (mock mode) with no obvious double-reduction on retry.
  - Receipt shows local time.
  - Receipt/store display uses configured workspace/store name (not hardcoded).
  - Affected console checks pass with commands recorded.
  - No files under excluded libs changed.
- **Unit tests:** not required
- **Out of scope:**
  - Real Firebase/payment functions (P2/P3).
  - New spec files.
  - Inventory management UI beyond stock value correctness.
  - Editing excluded landing/popover/image-cropper-demo areas.

## Backlog

1. `P1T5` Make orders live and page them with "Load more".
2. `P1T6` Keep mock data after a reload (`persistDb`).
3. `P1T7` Walk through the day with an owner and update roadmap.
4. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
| 2026-12-31 | Developer (P0T4 F1): explicitly approved option 1 one-time exception for the exact minimal type-alignment edit in `libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` (`taxRatePercent: 0` literals only). Reviewer may proceed. |
| 2026-12-31 | P0T6 note: Programmer flagged possible follow-up to sync `functions/src` from `main` into `dev/v2` (not done; needs developer decision/scope). |
| 2026-12-31 | P1T1 scope note (Orchestrator): roadmap splits P1T1 (contract/mock) and P1T2 (screens), but active console screens compile against auth contract; P1T1 includes minimal compile-safe consumer/i18n updates so no PIN contract remains in active console auth flow, while P1T2 handles remaining UX polish. |
| 2026-12-31 | Developer (P1T1 F1 / standing rule): if an existing spec file needs adjustment to stay correct with a task change, no developer confirmation is needed to adjust it; Programmer/Reviewer may make the minimal necessary change. **Never introduce any new spec files.** (Applied to P1T1 F1: one-time exception for exact 3-literal rename in `libs/console/feature/users/src/lib/users.page.spec.ts` recorded/approved.) |
