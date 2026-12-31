# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p1t6-persist-mock-db`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only (`libs/console/shell`, `libs/console/data-access-mock`); no touch/consume of excluded libs; reuse existing `persistDb` plumbing (`MockDatabase` snapshot read/write, `ctx.persist()`, Zod-validated hydrate) and existing `MockDatabase.reset()`; no new dependencies or specs.
- Testing policy `shared`, `reviewer.unitTests=disabled`, task `Unit tests: not required`, standing rule (never new spec files): verification via lint/build/existing specs.

### Changes

- Enabled persistence for console mock mode: dev `provideConsoleData` (`libs/console/shell/src/lib/console-data-provider.ts`) now passes `persistDb: true` to `provideConsoleDataAccessMock` (production provider unchanged). This flows through the existing `MOCK_DATA_OPTIONS` → `MockDatabase` plumbing; every `ctx.persist()` mutation writes the full snapshot (orders, products, payments, transactions, receipts, histories, workspaces, users, access, credentials, preferences, presets/images) to localStorage key `console.mockDb.v1` and reloads restore it in `hydrate()` with seed-merging for missing records.
- Safe fallback (`libs/console/data-access-mock/src/lib/mock-database.ts` constructor): snapshot restore is now wrapped in try/catch — `readSnapshot()` already returns null for missing/unparseable/shallow-invalid snapshots, and if schema-valid JSON still fails `hydrate()` validation (corrupt or old-shape data), the bad snapshot key is removed and the DB hydrates cleanly from seed instead of throwing during startup (hydrate fully reassigns all collections, so the retry is a clean state). Old-shape snapshots keep working where schemas allow (defaults/seed merges, e.g. pre-password `pinCredentials` key falls back to seed credentials, missing `taxRatePercent` defaults).
- Dev reset path: existing `MockDatabase.reset()` (removes snapshot + reseeds) is now exposed as `__resetMockDb()` on `globalThis` by the mock factory when `persistDb` is enabled (documented in the `persistDb` config doc comment) — run `__resetMockDb()` in the browser console to start fresh. No new UX surface/dialogs.

### Verification

- Lint: `pnpm nx run-many -t lint --projects=@console/shell,@console/data-access-mock` → passed; `oxfmt --check` clean on touched files.
- Build: ephemeral `pnpm nx sync` (pre-existing workaround, reverted after) + `pnpm nx run @app/console:build:production` → exit 0, initial total **807.53 kB**, no budget warnings.
- Existing targeted tests: `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Tests 4 passed (4)` (test shim config does not enable `persistDb`, so specs are unaffected). No spec files created or edited.
- Excluded-area check on `git diff --name-only` → no landing/popover/image-cropper-demo files.

### Notes for the Reviewer

- Enabling `persistDb` means any pre-existing `console.mockDb.v1` snapshot from older dev sessions is now picked up (previously ignored in console mode, since the option defaulted off) — old-shape/corrupt snapshots fall back to seed and self-clear via the new constructor guard; `__resetMockDb()` covers a manual fresh start.
- Test/`provideConsoleData` callers who don't pass `persistDb` keep the default `false` (in-memory only), so no unit/environment behavior changes.
- Persistence failures (quota/storage unavailable) were already swallowed by `writeSnapshot()`/`readSnapshot()` try/catch and remain non-blocking.
