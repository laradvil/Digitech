# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p0t5-reduce-console-bundle`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only scope; no touch/consume of excluded libs; reuse existing lazy-route/code-splitting patterns and shared primitives; strict TypeScript; no unrelated refactors or dependency upgrades.
- Follows PROJECT.md Rules for the Programmer: reuse order respected before adding anything new; Tailwind/custom-CSS rules unchanged (build/code-splitting only unless evidence requires otherwise).
- Testing policy `shared`, but `reviewer.unitTests=disabled` and task `Unit tests: not required`: no new unit tests or test-file edits; verification via production build + scoped typecheck/lint.

### Changes

- Mock excluded from production initial bundle (existing prod file-replacement pattern, cf. `build-specifics`): extracted `provideConsoleData` from `shell.config.ts` into `libs/console/shell/src/lib/console-data-provider.ts` (dev: mock providers) with `console-data-provider.prod.ts` (prod: `[]`, identical to previous prod runtime behavior); added replacement to `apps/console/project.json` production config. Dev behavior unchanged (development build still bundles mock seeds).
- Narrow eager imports so barrel graphs (incl. Zod schemas, ~492 kB in main) stay out of initial: added exact tsconfig aliases `@console/data-access/build-specifics`, `@console/data-access/translation`, `@console/data-access/guards`, `@console/domain/access-policy`, `@console/domain/constants`; `shell.config.ts` imports QA/translation providers via narrow aliases; `shell.routes.ts` imports guards via `@console/data-access/guards`.
- Zod-free constants: moved `DEFAULT_WORKSPACE_ID` definition to `libs/console/domain/src/lib/constants/workspace.constants.ts` (exported via constants index; `schemas/workspace.ts` re-exports it, public API unchanged); `role.guard.ts`, `role-access.service.ts`, `session-return-route.service.ts` import constants/`toAccessPermission` via narrow `@console/domain/constants` / `@console/domain/access-policy` aliases (type-only barrel imports unchanged).
- No excluded-area files changed; no test files created/edited; routes/guards behavior unchanged (static guards, same implementations).

### Verification

- Baseline (before): `pnpm nx run @app/console:build:production --skip-nx-cache --output-style=stream` → initial total **1.40 MB** (main 759.40 kB), warning `bundle initial exceeded maximum budget. Budget 1.00 MB was not met by 399.24 kB`.
- After mock exclusion only: initial **1.28 MB** (main 638.75 kB).
- Final (after narrow imports, post-format rebuild): initial total **807.53 kB** (main 167.69 kB, transfer 178.93 kB), exit 0, **zero** initial-budget warnings (only pre-existing anyComponentStyle warnings remain). Stats (`browser-stats.json`) confirm Zod no longer in main inputs (was 491.8 KB in main).
- Nx sync workaround: `pnpm nx run @app/console:build:production` initially blocked by pre-existing workspace-sync check (root `tsconfig.json` `"references": []` in committed tree). Ran `pnpm nx sync` only to measure/build (modified only `apps/console/tsconfig.app.json` references), then reverted that file (`git checkout`) — not part of this change; evidence recorded here per task-board instruction.
- `pnpm nx run @console/domain:typecheck` / `@console/data-access:typecheck` / `@console/shell:typecheck` → all succeeded; `@console/domain:lint`, `@console/data-access:lint`, `@console/shell:lint` → all succeeded.
- `pnpm nx run @app/console:build:development --skip-nx-cache` → succeeded; mock seeds present in dev `main.js` (dev behavior preserved).
- `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)`.
- `oxfmt` applied to changed TS/JSON files; `--check` passes.

### Notes for the Reviewer

- Initial-bundle math: baseline 1.40 MB → mock prod-exclusion 1.28 MB (−120.65 kB main) → narrow-import/Zod-out-of-initial 807.53 kB (−~472 kB more; main 167.69 kB). Both configured budgets now pass (warning 1 MB and error 1.5 MB); production build exit 0.
- Lazy async guard wrappers were tried and reverted: Nx `@nx/enforce-module-boundaries` forbids mixing static imports of a lazy-loaded library in the same project, and they gave no saving while the barrel remained statically imported. Final approach keeps synchronous static guards via narrow alias instead.
- New exact subpath aliases follow the existing exact-alias convention (no wildcards); Vitest aliases are derived from `tsconfig.base.json`, so tests resolve them automatically (verified by passing Vitest run).
