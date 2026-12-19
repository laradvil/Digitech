# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-password-reset`
**Base:** `main` (`2755a4b`, after admin-MFA merge)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran verification — `nx typecheck` @console/feature-auth, @console/data-access, @console/data-access-mock: pass. `nx lint` same three: pass (0 errors; warnings only). `nx build` @console/feature-auth, @app/console, @console/data-access-mock: pass (42/42 app tasks). `vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth`: 139/139 pass across 17 files, including the Reviewer's 30 password-reset specs, the new SESS-05 boundary test, and the 2 guard tests.
- [x] Contract Compliance note present and matches the changes: `Phase00AuthRepo`/`UserManagementRepo`/`AuthSessionStore` are the boundaries; the `SESS-05` guarantee is documented on the `changePassword` contract; anti-enumeration follows the boundary's identical outcomes; no Firebase SDK, no landing changes, no secrets, no test files written by the programmer. Reviewed the full diff (staged/unstaged/untracked), not just the summary.
- [x] Reviewer tests — `password-reset.page.spec.ts` (8), `change-password.page.spec.ts` (12), `admin-password-reset.page.spec.ts` (8), `password-reset.guard.spec.ts` (2), and the new `mock-phase00-auth.sess05.spec.ts` (1 boundary test): all pass. Coverage includes generic ack/email clear, RATE_LIMITED countdown/disabled submit, SERVICE_UNAVAILABLE, timeout/retry, stale-email restore/clear, duplicate guards, validation, change success with stable idempotency key, mismatch, INVALID_CREDENTIALS generic, session-ended clear/navigate, cooldown/retry with key reuse, transient-password non-persistence, admin target resolution + `targetUserId`/idempotency key, unknown-account ack without sending, directory-unavailable, no password/link, guard routing (activeSessionGuard; roleGuard users:manage OWNER/ADMIN vs CASHIER/MFA_PENDING), and SESS-05 (other session `refreshSession` → FAILED SESSION_REVOKED; current → SUCCEEDED).
- [x] Self-service reset request — email input, `requestPasswordReset({ email })`, generic acknowledgment from the operation result only (anti-enumeration), RATE_LIMITED cooldown with live countdown/disabled submit, SERVICE_UNAVAILABLE/timeout, duplicate guard, stale-email restore via a non-sensitive sessionStorage key (not a password), and context links to change-password/admin-reset when allowed. Verified by specs.
- [x] Authenticated change — current/new/confirm with per-field reveal (aria-pressed), mismatch check, `changePassword({ currentPassword, newPassword, idempotencyKey })` with a stable key across retries and cleared on success, success acknowledgment, generic current-password failure, SESSION_EXPIRED/SESSION_REVOKED/UNAUTHENTICATED → clear store + navigate to sign-in, RATE_LIMITED cooldown, offline/timeout, fields cleared after every attempt, and passwords never persisted (only a boolean stale marker; verified no password values in sessionStorage). Verified by specs.
- [x] Admin-initiated reset — target email validation, resolves the target via `UserManagementRepo.list({ search })` and calls `initiateAdminPasswordReset({ targetUserId, idempotencyKey })`, identical generic acknowledgment for found/unknown (unknown sends nothing), never displays a password or reset link, handles FORBIDDEN/RATE_LIMITED/SERVICE_UNAVAILABLE/timeout/session-ended. Verified by specs.
- [x] Guards/routes — `activeSessionGuard` (ACTIVE renders; MFA_PENDING → `/auth/admin-mfa`; LOCKED → `/signin:lock`; else sign-in) on change-password; admin route uses `roleGuard('users:manage')` (OWNER/ADMIN hold the permission; CASHIER blocked; MFA_PENDING → sign-in). Verified by the guard spec and code review.
- [x] Session revocation (SESS-05) — the programmer implemented revocation in the dev boundary (`mock-phase00-auth.repo.ts` `changePassword` revokes every other session of the account, keeping the current one) and documented it on the contract. I added a boundary test proving the other session returns `SESSION_REVOKED` on `refreshSession` while the current session stays `SUCCEEDED`; the full suite passes 139/139.

## Findings

Round 2 has no open findings. Round 1 finding 1 (change-password success did not revoke other sessions / SESS-05 not implemented in the dev boundary) is fixed and verified: the mock revokes other sessions on `changePassword` success, the contract documents the guarantee, and the new boundary test asserts the revocation and that the current session remains valid.

Everything else passed: all three flows and transient states, anti-enumeration, RATE_LIMITED cooldown/retry-after, SERVICE_UNAVAILABLE/timeout, duplicate-submit guards, password/field transience, guards/routes, shared primitives, i18n en/id, accessibility, and typecheck/lint/build.

No other open findings.

## Suggestions (non-blocking, not fixed)

- The admin route uses `roleGuard('users:manage')` only, so an `MFA_PENDING` admin is sent to sign-in rather than `/auth/admin-mfa` (change-password uses `activeSessionGuard`). Consider `activeSessionGuard` + a permission guard for consistent MFA_PENDING routing (still requires ACTIVE and `users:manage`).
- A production `Phase00AuthRepo` adapter is still mock-only; pre-existing and outside this task's scope, but required before real use outside dev (the future adapter must enforce SESS-05 too).