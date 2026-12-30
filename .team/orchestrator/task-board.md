# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t5-reduce-console-bundle`
- **Goal:** Reduce console app initial bundle so production build passes the configured budget (roadmap: ~1.39 MB now, fails at 1.5 MB).
- **Scope:**
  - Console scope only (`apps/console/` + its dependencies). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Reproduce the budget failure with a console production build; capture before/after size evidence (commands + key numbers).
  - Identify largest initial-bundle contributors and apply low-risk fixes consistent with existing architecture (lazy loading / route/code splitting / remove accidental eager imports / icon or Material import cleanup / build config tuning only if justified).
  - Preserve console routes/behavior; no unrelated refactors.
  - If blocked by pre-existing workspace issue (e.g. nx sync/tsconfig refs), record evidence and use the narrowest safe workaround to measure/fix the console bundle.
  - Run scoped verification (build + affected lint/typecheck as appropriate) and record commands/results.
- **Acceptance criteria:**
  - Console production build passes configured budget (or documented equivalent console build command passes budget) with evidence.
  - Initial bundle size reduced vs baseline (before/after recorded).
  - No unrelated refactors; console routes still build/load.
  - No excluded libs touched.
- **Unit tests:** not required
- **Out of scope:**
  - P0T6/P0T7 (functions cleanup, CI).
  - Landing/image-cropper/popover work.
  - Large redesigns or dependency upgrades unless strictly necessary and justified.
  - Firebase/P1+ work.

## Backlog

1. `P0T6` Check `main` for `functions/src`, then safely remove `functions/lib` if appropriate.
2. `P0T7` Add/adjust CI for console-scoped lint, test, build.
3. `P1` Full day on mock data (P1T1-P1T7) after P0 complete.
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
