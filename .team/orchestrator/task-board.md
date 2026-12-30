# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t7-console-ci-baseline`
- **Goal:** Add console-scoped CI (lint, tests, build) so P0 baseline is enforced on push/PR.
- **Scope:**
  - Console scope only (`apps/console/` + its dependencies). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Inspect repo scripts/Nx targets and add a GitHub Actions workflow under `.github/workflows/` for console-scoped lint, test, and build.
  - Use `pnpm` and Nx commands; prefer deterministic console-scoped targets (avoid workspace-wide commands that pull excluded landing/popover projects).
  - Include install/setup steps appropriate for repo (`pnpm install --frozen-lockfile` etc.) and Node version aligned with project.
  - Keep workflow minimal/reliable; document exact commands in summary.
  - Verify workflow file is valid YAML/sane by static inspection (and local command checks where possible).
- **Acceptance criteria:**
  - CI workflow exists and runs console-scoped lint, test, and build for push/PR (or clearly defined triggers).
  - Commands use pnpm/Nx and avoid editing/touching excluded libs.
  - Workflow/config is documented in Programmer summary with exact commands.
  - No unrelated refactors; no excluded libs touched.
- **Unit tests:** not required
- **Out of scope:**
  - P1+ features.
  - Fixing landing/popover/image-cropper projects.
  - Deployment/release workflows.

## Backlog

1. `P1` Full day on mock data (P1T1-P1T7) after P0 complete (next checkpoint).
2. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
