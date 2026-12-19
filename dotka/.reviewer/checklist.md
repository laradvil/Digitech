# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-activation`
**Base:** `main` (`e7d2f9c`, after password-reset merge)
**Reviewed round:** 3
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify` (`scripts/verify.mjs`): `nx typecheck` / `nx lint` for @console/feature-auth, @console/data-access, @console/data-access-mock: pass. `nx build` those libs plus @app/console: pass (42/42 app tasks). `vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth`: 152/152 pass across 19 files.
- [x] Reviewed commit `4136375` (Round 2 CDK focus-trap refactor) and the uncommitted Round 3 changes: restored deterministic programmatic focus alongside the CDK trap on all three screens (`viewChild` + `effect` focusing the password/code input when the screen is active, plus the `#passwordInput`/`#codeInput` template refs), and specs now assert both the `cdkfocusinitial` marker and `document.activeElement === input`. I removed a duplicated assertion in `activation.page.spec.ts`. Finding 1 (Round 2 focus verification) is resolved and verified.
- [x] Contract Compliance note present and matches the changes: no new dependencies beyond the existing `@angular/cdk/a11y`; no Firebase SDK, no landing changes, no secrets. Reviewed the full diff of `4136375` and the Round 3 working-tree changes, not just the summary.
- [x] Round 1 behavior still verified — route/guard/input binding, read-only bound email, min-6/match validation, `consumeInvitation` input shape/idempotency, ACTIVE navigation, terminal no-retry, offline stay, RATE_LIMITED cooldown, timeout/key reuse, duplicate guard, stale-link reset, primitives/i18n, and the boundary OWNER-workspace activation (new spec) plus ONB-02/03 conformance and SESS-05. All pass in 152/152.
- [x] Focus/accessibility verified — the password/code input receives deterministic focus (programmatic effect) while the CDK trap contains focus; specs assert both the `cdkfocusinitial` marker and actual `document.activeElement`; keyboard order, live region, reveals (`aria-pressed`), and no-motion dependency verified.

## Findings

Round 3 has no open findings. Round 2 finding 1 (focus not verified after the CDK refactor) is fixed and verified: deterministic programmatic focus is restored alongside the CDK trap, and the specs assert actual `document.activeElement` (matrix 152/152).

Everything else passed: typecheck/lint/build, the CDK attribute, all Round 1 behavior, the boundary OWNER-workspace activation, ONB-02/03, and SESS-05.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Commit `4136375` also refactored previously approved admin-MFA and lock-overlay screens (scope expansion). Their specs pass and the same CDK + programmatic-focus pattern applies; if the Orchestrator wants those formally re-reviewed, they should be handled as their own rounds.
- The commit edited reviewer-owned spec files (`activation.page.spec.ts`, `admin-mfa-pending.page.spec.ts`, `lock-overlay.page.spec.ts`). Test files are Reviewer-owned; I cleaned the duplicate assertion, but future refactors should hand spec updates to the reviewer.
- A production `Phase00AuthRepo` adapter is still mock-only; pre-existing and outside this task's scope, but required before real use outside dev.