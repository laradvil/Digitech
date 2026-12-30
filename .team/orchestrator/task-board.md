# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t1-console-test-baseline`
- **Goal:** Make console-focused tests pass and remove console/test-config dependencies on excluded libs (`apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`).
- **Scope:**
  - Focus only on `apps/console/` and its dependencies. Do not touch or consume anything under `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Reproduce current test failures and record exact commands/results in `.team/programmer/update-summary.md`.
  - Inspect `vitest.config.mts` for stale aliases (including `@pos/popover`, `@pos/popover/playground`) and remove/adjust config so console-scoped tests do not depend on excluded libs.
  - If any console code or console dependency imports/depends on excluded libs, remove that dependency/usage (minimal, focused). Do not get stuck or ask for confirmation on this exclusion rule.
  - Run console-scoped tests/checks needed to confirm the baseline is green; avoid running/editing excluded-area tests.
  - Keep changes minimal and consistent with existing patterns/contracts.
- **Acceptance criteria:**
  - Console-scoped test run passes (commands/results recorded by Programmer).
  - No `@pos/popover` / `@pos/popover/playground` alias or excluded-lib dependency remains in console/test config or console code paths.
  - No files under `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/` are changed.
  - No unrelated refactors outside task scope.
- **Unit tests:** not required
- **Out of scope:**
  - Fixing landing/popover/lib code inside excluded folders.
  - P0T3-P0T7 work (timestamp defaults, tax/order behavior, bundle size, functions cleanup, CI) except tiny changes strictly required to make console test baseline pass.
  - Any Firebase/P1+ feature work.
  - Reviewer-owned test files (unit tests disabled).

## Backlog

1. `P0T3` Fix product timestamp defaults (`libs/console/domain` product schema) - console scope.
2. `P0T4` Hide zero-tax line in UI and persist tax rate on orders (default 0).
3. `P0T5` Shrink console initial bundle / fix budget failure.
4. `P0T6` Check `main` for `functions/src`, then safely remove `functions/lib` if appropriate.
5. `P0T7` Add/adjust CI for console-scoped lint, test, build.
6. `P1` Full day on mock data (P1T1-P1T7) after P0 complete.
7. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
