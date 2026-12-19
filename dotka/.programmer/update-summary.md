# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-signin`
**Round:** 2

### Contract Compliance

- Reuse order: the sign-in screen stays on the `FRONTEND-SCREENS.md` §3.1 mapping (`Phase00AuthRepo` as the only boundary; no Firebase SDK); the shared `AuthSessionStore` moved from the feature lib into `@console/data-access` so the app guards can read it without an import cycle; the startup revalidation reuses the persisted opaque session id + `Phase00AuthRepo.refreshSession`/`readSession`; the sign-in reset affordance now navigates to the `password-reset` route (route/model: `FRONTEND-STATE-MACHINE.md` §2). `apps/landing`/`libs/landing/**` untouched; no secrets.
- Tailwind CSS v4 remains the primary styling method: all layout/styling is Tailwind v4 utility classes on `--pos-*`/`--mat-sys-*` token-driven primitives, with no component stylesheet and no custom CSS.

### Changes

- Finding 1 fix: removed the inline `requestPasswordReset` handling from the sign-in screen (`requestReset`, `resetSubmitting`, `resetAcknowledged`, and the `requestPasswordReset` call are gone). The sign-in failure signal stays typed `AuthFailure` (the sign-in result's `FAILED` carries `AuthFailure`); no `AuthOperationError` is assigned to it.
- Finding 4 fix: the "Forgot your password?" text `matButton` now navigates to `/auth/password-reset`; added a minimal `PasswordResetPage` placeholder route (the full §3.5 screen is a separate task) and `shell.auth.phase00PasswordReset.*` strings (en/id). Removed the `resetAcknowledged` i18n keys.
- Finding 2 fix: `AuthSessionStore` now lives in `@console/data-access` (root-provided, exported from the data-access index) so the guards can consume it; the app guards (`roleGuard`, `anyAccessGuard`, `signedOutOnlyGuard`, `lockedSessionGuard`, `globalAdminGuard`) resolve the session context from the store first (ACTIVE → legacy `User` view for permission evaluation; LOCKED → lock; no store session → legacy `AuthRepo` fallback) and repoint sign-in redirects from `/signin` to `/auth/sign-in`. The legacy `/signin` route in `shell.routes.ts` now redirects to `auth/sign-in`; sign-out navigations repointed likewise.
- Finding 3 fix: `AuthSessionStore.set/clear` persist the opaque session id in `sessionStorage`; new `AuthSessionBootstrap` (wired via an `APP_INITIALIZER` provider in the shell config) revalidates the persisted id through `Phase00AuthRepo.refreshSession`, restores a valid session into the store and navigates per state (ACTIVE → `/console`, MFA_PENDING → `/auth/admin-mfa`, LOCKED → `/signin:lock`), clears the store on terminal session errors (EXPIRED/REVOKED/UNAUTHENTICATED), and retains the snapshot via `readSession` on transient (offline) failures.
- Feature/lib integration updates: feature imports `AuthSessionStore` from `@console/data-access`; `auth.routes.ts` no longer provides the store; `libs/console/feature/auth/src/index.ts` drops the local store export and adds the password-reset page.

### Notes for Reviewer

- No Firebase SDK type appears in the component; the repo boundary is `Phase00AuthRepo` (mock provided only in the dev data config, so a production adapter is still required before this route is usable outside dev).
- Finding 5 (tests) remains open: test coverage (valid/invalid credentials, rate limit cooldown, offline unavailable, duplicate submit, stale form, accessibility) is coordinated to the Reviewer; no specs were added by the programmer per contract.
- `admin-mfa` and `password-reset` are deliberately placeholders for their screen tasks, not the full §3.2/§3.5 flows.
- The password is never stored, logged, or placed in the URL; the only persisted convenience is the opaque session id for reload revalidation.

Next: Reviewer - review Round 2 (findings 1–4 fixes; finding 5 test coverage open).
