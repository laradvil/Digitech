# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/nx-sync-and-tests`
**Round:** 1

### Contract Compliance
- Reuse order: use Nx's own `nx sync` generator for TypeScript project-reference drift in preference to hand-editing every `tsconfig*.json`, and extend the existing Vitest/Nx configuration and path-alias setup in preference to adding parallel test infrastructure. Existing application behavior and Phase 00 auth schemas are preserved; the popover directive was investigated and its temporary changes fully reverted per developer direction (net: no directive code change).
- Tailwind CSS v4 remains the primary styling method; this maintenance task adds no UI or styling, so no Tailwind utilities are used and no custom CSS is added.

### Changes
- Ran `pnpm nx sync`: generated the missing `libs/console/shell` project reference in `apps/console/tsconfig.app.json` (the only drifted project tsconfig). `pnpm nx sync --check` now exits clean ("All files are up to date") and `nx run @console/domain:build` passes (2 tasks succeeded) — previously blocked by the sync guard.
- Rewrote `vitest.config.mts`: (1) added the `@analogjs/vite-plugin-angular` plugin so Angular components/directives in specs are compiled (definitions generated instead of unknown-property `NG0303` errors); (2) aliases are now derived from the single source of truth `tsconfig.base.json` instead of a stale hand-maintained subset (fixes `@shared/ui-common` resolution for the users/orders specs, removes the dead `@shared/ui`/`@lib/*` aliases pointing at nonexistent paths); (3) `test.exclude` keeps Vitest defaults plus `**/dist/**` (stale `dist/out-tsc/**/*.spec.js` artifacts are no longer executed) and, per developer direction, `**/libs/shared/ui/popover/**`.
- Added root `tsconfig.spec.json` (extends `tsconfig.base.json`, includes `apps/**`, `libs/**`, `test/**`) because the Angular Vite plugin resolves `./tsconfig.spec.json` at the workspace root and warns/skips compilation for files not in its program ("contains Angular decorators but is not in the TypeScript program") — the per-project Nx tsconfigs meant no file was compiled before.
- Updated `test/setup-angular.ts` to the Analog zoneless setup (`@analogjs/vitest-angular/setup-testbed` `setupTestBed()` plus snapshot/serializer setups), which registers automatic TestBed cleanup/reset between tests.
- Added dev dependencies `@analogjs/vitest-angular`, `@analogjs/vite-plugin-angular`, and `@oxc-project/runtime` (the plugin's transform emits `@oxc-project/runtime/helpers/*` imports that must resolve) in `package.json`/`pnpm-lock.yaml`.
- Popover investigation (directive changes reverted, spec untouched): `popover.directive.ts` was temporarily modified (inline custom-property read fallback + render-time sync) and the spec temporarily converted from manual `Component({...})(Class)` application to standard `@Component` decorator syntax; that combination passed 6/6 experimentally. Per developer direction the directive changes were reverted (`git checkout`) and the lib is excluded in Vitest instead, so no popover code or spec changes are in this round. Re-enabling popover tests later requires the spec-side standard-decorator conversion (the Analog transform only recognizes decorator syntax; manual application yields `NG0303`/`NG0951`) and a decision on the directive custom-property sync.

### Review fixes
- _None (initial round)._

### Notes for Reviewer
- Verification (developer-directed task, so commands were run): `pnpm nx sync --check` — clean; `nx run @console/domain:build` — passes; full `pnpm test` — 2 passed / 2 failed files, 31 passed / 6 failed tests. `dist/**` and popover exclusions work (no dist/popover failures); orders and auth specs pass.
- Remaining failures are spec-file issues in Reviewer-owned files, exposed/unmasked by the alias+transform fixes (please adjust during review): (1) `users.page.spec.ts` — 3 failures, `provideConsoleData is not a function`: the spec imports a stale API from `@console/data-access` with a `{mode:'mock'}` config; the current API is `provideConsoleDataAccessMock` from `@console/data-access-mock` (`{latencyMs, persistUser, initialUserId}` — fields the spec already passes). (2) `qris-image-decoder.spec.ts` — 3 failures, `Cannot redefine property: document` at `vi.stubGlobal('document', ...)` in `beforeEach` (reproduces under both the old and Analog setups; the spec should stub `document.createElement` via spy instead of replacing the `document` global).
- Acceptance status: sync check and domain build pass; `pnpm test` is green except the two spec-side items above (popover excluded per developer direction). I did not modify any spec files (Reviewer ownership) — popover spec experiment was reverted after verifying the conversion experimentally.
