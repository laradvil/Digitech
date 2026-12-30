# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p0t7-console-ci-baseline`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only CI scope; no touch/consume of excluded libs; reuse existing pnpm/Nx targets and Vitest config; minimal workflow, no deployment/release automation.
- Follows PROJECT.md Rules for the Programmer: reuse order respected (existing scripts/targets before new config); strict YAML, deterministic commands.
- Testing policy `shared`, but `reviewer.unitTests=disabled` locally: CI test step runs only the existing console-scoped specs (no new tests, no excluded-area specs); task `Unit tests: not required` refers to new unit-test creation.

### Changes

- Added `.github/workflows/console-ci.yml` ("Console CI"): triggers on push/PR targeting `dev/v2` (PROJECT.md main branch), `permissions: contents: read`, concurrency cancel-in-progress per ref, 30-min timeout, single `console` job on `ubuntu-latest`. Steps: checkout@v4 → pnpm/action-setup@v4 (version from `packageManager`) → setup-node@v4 (Node 22, pnpm cache) → `pnpm install --frozen-lockfile` → console lint → console tests → `pnpm nx sync` (ephemeral build workaround, see Verification) → production build. No deployment/release steps.

### Verification

- YAML validity: parsed with Python `yaml.safe_load` → name/triggers/8 steps as intended; `oxfmt --check` passes.
- Lint (exact CI command): `pnpm nx run-many -t lint --projects=@app/console,tag:scope:console` → exit 0, **37 tasks succeeded** (console-tagged + app; verified project selection includes `@app/console` and excludes `@shared/ui-popover`/`@app/landing`).
- Test (exact CI command): `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)`. Explicit console spec files only — bare `vitest run` would also pick up the excluded popover spec.
- Build (exact CI sequence): `pnpm nx sync` then `pnpm nx run @app/console:build:production` → exit 0, initial total **807.53 kB** (main 167.69 kB), no initial-budget warnings. Sync is required on fresh checkouts because the pre-existing workspace-sync block (committed root `tsconfig.json` `"references": []`, documented since P0T5) otherwise prevents the Nx app build from starting; in CI it only mutates the ephemeral checkout. Locally the sync-generated `apps/console/tsconfig.app.json` change was reverted after verification (not committed).
- Install step (`pnpm install --frozen-lockfile`) not re-run locally (would prune the existing `node_modules` due to the known local lockfile mismatch noted in P0T1; correct on a fresh CI checkout).
- No excluded-area files changed; no existing workflows existed to modify (`.github/` had no `workflows/` directory).

### Notes for the Reviewer

- Lint scope is tag-based (`tag:scope:console` + `@app/console`), so future console libs are covered automatically while landing/popover/image-cropper-demo projects stay excluded. Shared libs used by console are covered transitively via the production build.
- The `pnpm nx sync` step should be removed once the committed tsconfig project references are fixed (pre-existing issue, out of P0T7 scope; flagged in workflow comment).
