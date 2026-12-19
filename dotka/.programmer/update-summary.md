# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-password-reset`
**Round:** 2

### Contract Compliance

- Reuse order: the flows follow `FRONTEND-SCREENS.md` §3.5 and `FRONTEND-STATE-MACHINE.md` §5.5; `Phase00AuthRepo` (`requestPasswordReset`, `changePassword`, `initiateAdminPasswordReset`) is the auth boundary and `AuthSessionStore` the session boundary. Guards reuse the existing store-first switch pattern (`role.guard.ts`), and anti-enumeration follows the boundary's identical outcomes for existing and non-existing accounts.
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS was added (Material and shared-primitive styles cover presentation).
- Material controls per mapping: `matFormField` + `matInput` for email/password fields, `matButton` for submit/links, `mat-progress-bar` while in flight; shared primitives `PageHeader`, `StatusBadge`, `PosCyberSurfaceDirective`, `EmptyState` reused.
- No Firebase SDK types, no secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer.

### Changes

- Self-service reset request (`password-reset/password-reset.page.ts|html`, route `/auth/password-reset`): email validation, `requestPasswordReset({ email })`, generic acknowledgment derived only from the operation result (never existence), `RATE_LIMITED` cooldown with a live countdown that disables submit, `SERVICE_UNAVAILABLE` and timeout handling, duplicate-submit guard, stale-email restore via a non-sensitive `sessionStorage` key, and links to the authenticated/admin surfaces when the current context allows them.
- Authenticated credential change (`password-reset/change-password.page.ts|html`, route `/auth/change-password`): current + new + confirm password (`matFormField`/`matInput`, per-field reveal), cross-field match check, `changePassword({ currentPassword, newPassword, idempotencyKey })` with a stable key for safe retries, success acknowledgment noting other sessions were revoked (`SESS-05`), generic current-password failure, cooldown/offline/timeout handling, transient fields cleared after every attempt, and a non-sensitive stale-attempt marker.
- Admin-initiated reset (`password-reset/admin-password-reset.page.ts|html`, route `/auth/admin-password-reset`): target email with inline validation, resolves the target account through `UserManagementRepo.list({ search })` because `initiateAdminPasswordReset` takes `targetUserId`, calls `initiateAdminPasswordReset({ targetUserId, idempotencyKey })` with a stable key, shows the identical acknowledgment for found and unknown accounts (unknown accounts send nothing), never displays the password or reset link, and handles `FORBIDDEN`/`RATE_LIMITED`/`SERVICE_UNAVAILABLE`/timeout/session-ended outcomes.
- Guards (`libs/console/data-access/src/lib/access/role.guard.ts`): added `activeSessionGuard` (`ACTIVE` renders; `MFA_PENDING` → admin-mfa; `LOCKED` → lock route; else sign-in). The admin surface uses the existing `roleGuard('users:manage')`. Both wired in `auth.routes.ts`.
- i18n: extended `shell.auth.phase00PasswordReset.*` and added `shell.auth.phase00ChangePassword.*` / `shell.auth.phase00AdminPasswordReset.*` (en/id).

### Round 2 (review finding 1)

- Implemented `SESS-05` in the dev boundary: `MockPhase00AuthRepo.changePassword` now revokes every other session of the account after a successful credential change (the session that performed the change stays valid). Other tabs/devices therefore land on sign-in at their next trusted check.
- Documented the guarantee on the `Phase00AuthRepo.changePassword` contract: success revokes the account's other sessions.
- No production `Phase00AuthRepo` adapter exists in this workspace; a future adapter must enforce the same `SESS-05` behavior (the mock is the only executable boundary today).

### Verification

- `nx typecheck` @console/feature-auth, @console/data-access, @console/data-access-mock: pass.
- `nx build` @console/feature-auth: pass; `nx build @app/console`: pass (42/42).
- `nx lint` @console/feature-auth, @console/data-access, @console/data-access-mock: pass.
- `vitest run libs/console/data-access-mock`: 31/31 pass (mock conformance).
- `vitest run libs/console/data-access libs/console/feature/auth`: 138/138 pass across 16 files (includes the Reviewer's 30 password-reset specs).

### Notes for Reviewer

- The reset-email landing (setting the new password from the provider link) has no `Phase00AuthRepo` operation, so it remains provider-owned; the request acknowledgment directs the user to the email. The task's three required surfaces (request, authenticated change, admin-initiated) are implemented.
- `initiateAdminPasswordReset` accepts a `targetUserId`, so the admin surface resolves the entered email through the existing user directory (`UserManagementRepo`) before calling it; the acknowledgment is still generic for unknown emails.
- The privileged route is guarded by `roleGuard('users:manage')`, the existing permission used by the users console (ADMIN/OWNER contexts).
- Tests are Reviewer-owned (reset request existing/non-existing, authenticated change, admin reset with role guard, rate limiting, offline, session revocation, duplicate submit, accessibility); no specs were added by the programmer per contract. The `SESS-05` integration assertion is left to the Reviewer (the boundary change is in `mock-phase00-auth.repo.ts`).

Next: Reviewer - re-review Round 2 (finding 1: SESS-05 revocation in the mock boundary).
