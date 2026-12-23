# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/dev-testing-controls`
**Round:** 4

### Contract Compliance

- Reuse order: dev-only tooling following the task board (dev decision 2026-12-24), reusing the existing build-specifics dev/prod swap mechanism (`build-specifics/index.ts` replaced by `index.prod.ts` in production builds, as already used for QA accounts) so the panel and mock seeds stay out of production bundles; the panel lives in `@console/data-access-mock` and wires only to `MockPhase00AuthRepo.setOnline` and the seeded Phase 00 credentials, while sign-in consumes a single-use transient prefill (no provider-specific types in feature code, no Firebase SDK).
- Tailwind v4 primary: panel layout uses Tailwind v4 utilities; no custom CSS and no new custom class names. Material controls per mapping: `mat-select` for quick-login, `mat-checkbox` for the binary online toggle, `matButton`/`matIconButton` actions - each imported by the standalone panel component.
- No secrets beyond the already-seeded fake dev credentials in the mock seed (dev bundle only), `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Dev-only floating testing panel, app-wide, with offline toggle and quick-login prefill (below).

### Audit Notes

- Progress: explored app bootstrap, dev/prod build swap, mock repo online API and sign-in wiring; panel, gating, prefill and i18n are implemented - summary recording now, nothing blocking.

**Gating (production exclusion):** registration lives in `build-specifics/dev-testing-panel.ts` (`DEV_TESTING_PANEL_REGISTRATION`, default disabled). The dev `build-specifics/index.ts` registers a lazy loader (`import('@console/data-access-mock')` -> `DevTestingPanel`); the production `index.prod.ts` (swapped in by the existing Angular `fileReplacements` entry) registers a disabled loader returning `null` and references no mock code, so the panel and the seeded credentials are absent from production bundles. `App` (composition root) mounts the loaded component via `NgComponentOutlet` only when enabled, and the panel additionally self-gates on the injected repo being `MockPhase00AuthRepo`.

**Panel (`libs/console/data-access-mock/src/lib/access/dev-testing.panel.ts|html`):** fixed bottom-right, collapsible (collapsed by default, `aria-expanded` toggle), Material controls only (`mat-checkbox` online toggle, `mat-select` quick-login, icon buttons), single polite live-region status line, no motion dependency. Toggle calls only `MockPhase00AuthRepo.setOnline()` (Phase 00 auth mock connectivity; retained sessions untouched by the toggle itself) with a visible ONLINE/OFFLINE label. Quick-login lists all nine seeded Phase 00 accounts with role labels (admin enrolled/unenrolled with TOTP hint `123456`, owner, cashier, harbor owner A/B, harbor cashier, pending owner/cashier) - all derived from the existing seed credential exports; selecting one writes the single-use handoff and navigates to `/auth/sign-in`.

**Prefill (`sign-in.page.ts`):** on mount the sign-in page consumes `DEV_QUICK_LOGIN_STORAGE_KEY` from `sessionStorage` exactly once (read + remove before parsing), fills email/password, clears any stale-email draft state, and shows the TOTP hint badge for admin accounts when present. Malformed/absent entries are ignored; in production nothing writes the key, so the form stays empty. Credentials exist only in that transient handoff and the prefilled form - never logged or persisted beyond it.

**Wiring:** `shell.config.ts` registers `provideDevTestingPanel()` alongside the existing QA/mocks providers; `apps/console` root mounts the outlet on every route. i18n: added `shell.devTesting.*` and `shell.auth.phase00SignIn.quickLoginTotpHint` (en/id).

### Round 2 (Findings 1-3)

- Finding 1 (cycle): removed `provideDevTestingPanel()` and its dynamic `@console/data-access-mock` import from both build-specifics entries (the token and key remain, exported from the shared `dev-testing-panel.ts`). The loader is now registered inside `provideConsoleDataAccessMock` (mock layer implements the `@console/data-access` token - inverted dependency, no cycle); production configs never call that function, so the token's disabled factory applies and the panel never mounts in production.
- Finding 2 (i18n path): moved the `devTesting` block from `auth.devTesting` to top-level `devTesting` in both en/id catalogs, matching the scoped `shell.devTesting.*` keys the template requests.
- Finding 3 (same-route prefill): the panel now navigates with `onSameUrlNavigation: 'reload'`, and `SignInPage` also consumes the handoff on every `NavigationEnd` (guarded for partial Router test doubles), not only in its constructor - selecting an account while already on `/auth/sign-in` now prefills the mounted form.

### Round 3 (lint, sync, production-exclusion verification)

- Lint: fixed the `no-useless-assignment` in `consumeQuickLoginPrefill` (`let raw: string | null;` - the catch returns, so no initial value is needed); `@console/feature-auth` lint passes (developer-directed verification run).
- `nx sync` run (developer-directed): workspace synced; the only generated change is `apps/console/tsconfig.app.json` gaining the `libs/console/data-access` project reference. Committed with this round per instruction.
- Production exclusion: the panel loader in `mock-data.config.ts` is now a dynamic `import('./access/dev-testing.panel')` (no static edge), and registration exists only inside `provideConsoleDataAccessMock`, which production configs never call (token factory stays disabled). Verified on a development-configuration build (42/42 tasks): `pos-dev-testing-panel` and the seeded Phase 00 credentials appear only in one lazy chunk (`chunk-H2NLDUXX.js`), absent from `main.js` (0 matches) and not referenced by `index.html` (loads only `main.js`). A production-configuration build currently fails only on the pre-existing initial-bundle budget (1.67 MB vs 1.50 MB max; the panel is lazy, not initial), unrelated to this change.

### Verification

- Developer-directed runs this round: `nx lint @console/feature-auth` pass; `nx sync` done; development build 42/42 pass with the chunk evidence above; production-configuration build fails on the pre-existing initial-bundle budget only.

### Round 4 (initial-bundle regression + production exclusion)

- Production file replacements now also swap `libs/console/data-access-mock/src/lib/mock-data.config.ts` -> `mock-data.config.prod.ts` (stub `provideConsoleDataAccessMock` returning no providers) AND the mock barrel `src/index.ts` -> `src/index.prod.ts` (re-exporting only the stub). The barrel swap matters: `shell.config.ts` imports the mock layer through the barrel, so stubbing only the config file left the barrel's repos/seeds exports reachable.
- Evidence (developer-directed `nx build @app/console --configuration=production`): **42/42 succeeded** (previously failed on the initial budget at 1.67 MB; the config stub alone brought it to 1.62 MB, the barrel stub to the final **1.29 MB**, under the 1.5 MB maximumError). Grep of the production `dist/apps/console/browser`: no `pos-dev-testing-panel`, no `owner@phase00.example.test`, no `owner-password` anywhere; `index.html` loads only `main-*.js`. The dev-configuration build is unaffected (replacements are production-only) and the panel still loads there via the mock registration.
- No waiver needed: the regression is resolved by excluding the mock layer, and the panel/seeds are verified absent from the production bundle, not merely unloaded.

Next: Reviewer - re-review Round 4 (bundle resolved + production-exclusion evidence).
