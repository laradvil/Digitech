# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-signin`
**Base:** `main` (`05cb5bf`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran verification — `nx typecheck @console/feature-auth`, `nx build @console/feature-auth`, `nx build @app/console`, `nx build @console/data-access`, and `nx typecheck @console/data-access` all pass; the earlier task-graph circular dependency (caused by the spec importing `apps/console/public/i18n/.../en.json`) is gone after moving the fixture inline. `nx lint` on `@console/feature-auth` and `@console/data-access` passes with 0 errors (non-blocking warnings only).
- [x] Finding 1 fixed — the inline `requestPasswordReset`/reset state was removed; the sign-in failure signal stays `AuthFailure`, and the recovery link calls `goToPasswordReset()` → `/auth/password-reset`, so no `AuthOperationError` is assigned to the `AuthFailure` signal; typecheck/build pass.
- [x] Finding 2 fixed — `AuthSessionStore` moved to `@console/data-access` (root-provided, exported); the guards resolve the session from the store first (ACTIVE → legacy `User` view; LOCKED → lock; otherwise legacy `AuthRepo` fallback) and redirect to `/auth/sign-in`; `/signin` and `/lock` redirect to `auth/sign-in`; sign-out/fallback/navigations repointed. `role.guard.spec.ts` covers store-first resolution, the GLOBAL/WORKSPACE `User` mapping, and all five guards' redirects.
- [x] Finding 3 fixed — `AuthSessionStore` persists the opaque session id in `sessionStorage`; `AuthSessionBootstrap` (APP_INITIALIZER in `shell.config.ts`) revalidates via `Phase00AuthRepo.refreshSession`, restores/navigates (ACTIVE → `/console`, MFA_PENDING → `/auth/admin-mfa`, LOCKED → `/signin:lock`), clears on terminal errors (SESSION_EXPIRED/REVOKED/UNAUTHENTICATED), and falls back to `readSession` on transient failures. `auth-session.bootstrap.spec.ts` and `auth-session.store.spec.ts` cover all paths.
- [x] Finding 4 fixed — the "Forgot your password?" control calls `goToPasswordReset()` → `/auth/password-reset`; a minimal `PasswordResetPage` placeholder route and `shell.auth.phase00PasswordReset.*` (en/id) were added; the sign-in page spec asserts the navigation.
- [x] Finding 5 specs added — 6 spec files, 36 tests, all passing: `sign-in.page.spec.ts` (valid/INVALID_CREDENTIALS/RATE_LIMITED/SERVICE_UNAVAILABLE/duplicate submit/stale draft/15s timeout/password not persisted/reset navigation/a11y live region + keyboard order), `sign-in-entry.guard.spec.ts` (entry states and redirects), `auth.routes.spec.ts` (sign-in guards, admin-mfa/password-reset children, root redirect), `auth-session.store.spec.ts` (id persistence/clear), `auth-session.bootstrap.spec.ts` (restore/terminal/transient/no-id), `role.guard.spec.ts` (store-first resolution, User mapping, all guards' redirects).
- [x] Placeholders accepted — `admin-mfa` and `password-reset` are minimal placeholders for their separate screen tasks, per the programmer's note and the task scope; a production adapter is still required outside dev (mock only).

## Findings

Round 2 has no open findings. Round 1 findings 1–5 are fixed/verified; the finding-5 specs are added and green. No other open findings.

## Suggestions (non-blocking, not fixed)

- Add a `shell.routes.spec.ts` for the `/signin` and `/lock` redirects when the `@pos/popover/playground` test-resolution issue is resolved (the root vitest config/exclusion blocks importing `shell.routes.ts` in tests); the redirects were verified by code review/diff.
- Consider tightening the remaining test-only `any`/unused warnings in the new specs (lint passes with 0 errors).
