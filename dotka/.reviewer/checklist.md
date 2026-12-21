# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-bootstrap`
**Base:** `main` (`8e3dedd`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass (feature-auth, data-access, data-access-mock), lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 169/169 pass across 20 files. Round 1's only failure (the `MFA_PENDING` resume regression) now passes.
- [x] Reviewed the Round 2 diff (`bootstrap.page.ts` constructor/`step`/effect) and the full working tree: the initial step now derives from `AuthSessionStore` (`MFA_PENDING` → `totp`, else `credentials`), and a constructor effect follows the async `AuthSessionBootstrap` restore so a reload between bootstrap and enrollment resumes the §3.2 enrollment step instead of rendering credentials and hitting `CONFLICT`/closed. Focus moves to the code input via the existing step-driven effect. No other behaviour changed; the non-blocking suggestions were left untouched.
- [x] Contract Compliance note present and matches the changes. Boundary shape still verified against the domain/mock: `BootstrapFirstAdminOperationInput` is `{email, password, idempotencyKey}` and returns `FirstAdminBootstrapState` (no `totpCode`, no session); the screen chains `bootstrapFirstAdmin` → `signIn` (MFA_PENDING) → `enrollTotp` → `verifyTotpChallenge` (ACTIVE) → `/console`. The TOTP code never goes to `bootstrapFirstAdmin`.
- [x] Acceptance coverage verified by the new spec (17 tests, all passing): renders for UNAUTHENTICATED; happy path → ACTIVE + `/console`; CONFLICT/FORBIDDEN closed EmptyState with no retry/form; password mismatch with no operation; SERVICE_UNAVAILABLE stays with unavailable copy, no session, key reuse on retry; RATE_LIMITED cooldown + key reuse; duplicate submit guarded; timeout clears secrets + key reuse; wrong TOTP code stays with the retained MFA_PENDING session and clears the code; `enrollTotp` failure does not verify; offline verify stays; `SESSION_REVOKED` navigates to sign-in and clears the store; focus/keyboard/reveals/live region; focus moves to the code on step 2; stale marker; and the Round 1 regression case (resume enrollment when an MFA_PENDING session exists). Combined with the 152 pre-existing tests: 169/169.
- [x] Password/TOTP transience: passwords and the code are cleared after every attempt and never persisted; only the non-sensitive `sessionStorage` stale marker is kept. The Round 2 effect does not alter this; the spec asserts cleared values and marker removal.
- [x] Shared primitives reused (`PageHeader`, `StatusBadge`, `EmptyState`, `PosCyberSurfaceDirective`); Material controls per the mapping (`matFormField`+`matInput`, `matIconButton` reveals, `matButton`, `mat-progress-bar`); no new custom CSS/class names.
- [x] Accessibility: CDK trap + deterministic programmatic focus, `cdkfocusinitial`, live regions, visible focus, keyboard order, reveals with `aria-pressed`, no motion dependency. The Round 2 step-driven focus still lands on the code input on step 2 (verified by the spec).
- [x] No landing changes, no secrets, no Firebase SDK, no new dependencies; route/export/i18n wiring intact.

## Findings

Round 2 has no open findings.

Round 1 Finding 1 (screen rendered the credentials form when an `MFA_PENDING` session already existed, derailing a reload between bootstrap and enrollment) is fixed and verified: the initial step and a constructor effect follow the store, the regression test passes, and the full matrix is 4/4 with 169/169 tests. No other open findings.

## Suggestions (non-blocking, not fixed)

- Task board Scope line says `BootstrapFirstAdminInput` is `(email, password, totpCode)`, but the established domain schema `BootstrapFirstAdminOperationInput` is `{email, password, idempotencyKey}` and returns `FirstAdminBootstrapState` (no `totpCode`, no session). The implementation follows the real boundary and chains `signIn`/`enrollTotp`/`verifyTotpChallenge`; update the task board Scope line to match the boundary (documentation-only, non-blocking).
- Closed-bootstrap is detected on the first submit (`CONFLICT`/`FORBIDDEN`); there is no read-only bootstrap-status operation, so an entry visit to `/auth/bootstrap` still renders the credentials form until submit. This meets the "subsequent attempts → EmptyState" acceptance and the boundary exposes no status read; if entry-time closed rendering is required, a `Phase00AuthRepo` bootstrap-status operation would be needed (out of scope here).