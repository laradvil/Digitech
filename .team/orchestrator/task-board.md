# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t6-clean-functions-lib`
- **Goal:** Safely clean up stale `functions/lib` output per roadmap P0T6 (after checking `main` for `functions/src`).
- **Scope:**
  - Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Check `main` (and record) whether `functions/src` exists; inspect current `functions/` layout (`lib/` present, `src/` absent currently).
  - If evidence shows `functions/lib` is stale generated output and not required, remove `functions/lib` and any direct references to it (minimal).
  - If `functions/src` exists on `main` or removal is unsafe, do not guess: record evidence and hand off via Orchestrator with options.
  - Run scoped verification relevant to touched area (at minimum confirm no broken references/scripts); record commands/results.
- **Acceptance criteria:**
  - `main` checked for `functions/src` and result recorded.
  - `functions/lib` removed only when safe; if removed, no broken references remain.
  - No unrelated refactors; no excluded libs touched.
- **Unit tests:** not required
- **Out of scope:**
  - P0T7 CI changes.
  - Reworking Firebase Functions architecture (P2+).
  - Landing/popover excluded areas.

## Backlog

1. `P0T7` Add/adjust CI for console-scoped lint, test, build.
2. `P1` Full day on mock data (P1T1-P1T7) after P0 complete.
3. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
