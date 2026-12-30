# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p0t3-fix-product-timestamp-defaults`
- **Goal:** Fix product schema timestamp defaults so `createdAt`/`updatedAt` are generated at validation/defaulting time (not module-load time).
- **Scope:**
  - Console scope only (`apps/console/` + dependencies). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Target `libs/console/domain/src/lib/schemas/product.ts` (roadmap names `product.ts`): replace module-load `new Date()` defaults with runtime defaults that preserve ISO UTC no-ms format (`TimeUtil.toUTCNoMs`).
  - Check nearby console domain schemas for the same module-load timestamp-default anti-pattern; fix only if directly in-scope/low-risk and clearly same issue (avoid broad refactor). Record what was checked/changed.
  - Keep schema/type exports compatible (`ProductSchema`, `AddProductSchema`, `PatchProductSchema`, types).
  - Run scoped typecheck/lint (and any relevant console-scoped tests if already passing/easy) for affected projects; record commands/results.
- **Acceptance criteria:**
  - `ProductSchema` `createdAt`/`updatedAt` defaults are evaluated at schema defaulting time (not once at import).
  - Default values remain ISO UTC no-ms strings compatible with existing schema/consumers.
  - No unrelated refactors outside task scope.
  - Affected console/domain checks pass (commands/results recorded).
- **Unit tests:** not required
- **Out of scope:**
  - P0T4-P0T7 work (tax/order behavior, bundle, functions cleanup, CI).
  - Any Firebase/P1+ feature work.
  - Editing excluded libs or Reviewer-owned test files.

## Backlog

1. `P0T4` Hide zero-tax line in UI and persist tax rate on orders (default 0).
2. `P0T5` Shrink console initial bundle / fix budget failure.
3. `P0T6` Check `main` for `functions/src`, then safely remove `functions/lib` if appropriate.
4. `P0T7` Add/adjust CI for console-scoped lint, test, build.
5. `P1` Full day on mock data (P1T1-P1T7) after P0 complete.
6. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
