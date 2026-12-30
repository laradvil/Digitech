# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `none` (P0 complete; P1 checkpoint)
- **Goal:** Await developer confirmation to start P1 (`P1T1` password-auth contract).
- **Scope:**
  - No active implementation task. P0T1/P0T3-P0T7 completed and merged locally to `dev/v2` by Orchestrator per developer instruction; P0T2 skipped (landing, out of console scope).
- **Acceptance criteria:**
  - Developer confirms P0 checkpoint and instructs Orchestrator to start P1T1.
- **Unit tests:** not required
- **Out of scope:**
  - Starting P1 without developer go-ahead (checkpoint reached).

## Backlog

1. `P1T1` Replace PIN with password in schemas, `AuthRepo` and mock (console scope).
2. `P1T2` Update sign-in, activation and lock screens.
3. `P1T3` Add switch user to the lock screen.
4. `P1T4` Reduce stock on payment, use local time on receipts, take store name from settings.
5. `P1T5` Make orders live and page them with "Load more".
6. `P1T6` Keep mock data after a reload (`persistDb`).
7. `P1T7` Walk through the day with an owner and update roadmap.
8. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
