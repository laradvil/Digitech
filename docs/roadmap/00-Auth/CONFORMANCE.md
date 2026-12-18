# Phase 00 — Auth Repository Conformance Scenarios

**Status:** Draft for review (Phase 00, Section B item 10)  
**Contract:** [`CONTRACT.md`](./CONTRACT.md)  
**Policy:** [`POLICY.md`](./POLICY.md)  
**Plan:** [`PLAN.md`](./PLAN.md)

Every provider adapter (Mock in Section C; Firebase in Section D) must satisfy all scenarios below through `Phase00AuthRepo` using the shared domain schemas and authorization/clock/audit rules.

---

## 1. Authentication, Enumeration, and Rate Limiting

| ID        | Category                 | Scenario                                                                                                        | Expected Outcome                                                                                                                                                                                   |
| --------- | ------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH-01` | Valid sign-in            | Active non-`ADMIN` user signs in with valid email + password                                                    | Returns `ACTIVE` session with `WORKSPACE` actor; no `ADMIN` privileges.                                                                                                                            |
| `AUTH-02` | Anti-enumeration         | Sign-in with unknown email, wrong password, `PENDING_ACTIVATION`, `SUSPENDED`, `REVOKED`, or `DISABLED` account | Returns bounded `INVALID_CREDENTIALS` (never discloses account existence or status).                                                                                                               |
| `AUTH-03` | Rate limit               | 5 consecutive failed sign-in attempts within 15m window                                                         | Returns `RATE_LIMITED` with cooldown; subsequent valid attempt during cooldown is rejected.                                                                                                        |
| `AUTH-04` | `ADMIN` MFA              | Platform `ADMIN` signs in with valid email + password                                                           | Returns `MFA_PENDING` (no `ACTIVE` session or admin access until TOTP verified).                                                                                                                   |
| `AUTH-05` | `ADMIN` TOTP fail        | Wrong TOTP code or 5 consecutive failed TOTP attempts                                                           | Single failure returns `FAILED` (`TotpChallengeResult` has no session payload; client retains its `MFA_PENDING` session reference); 5th failure terminates challenge and applies sign-in cooldown. |
| `AUTH-06` | `ADMIN` TOTP un-enrolled | `ADMIN` without enrolled TOTP attempts sign-in                                                                  | Cannot reach `ACTIVE` admin state; requires TOTP enrollment completion.                                                                                                                            |
| `AUTH-07` | Password policy          | Password < 6 chars rejected; 6+ char lowercase-only password accepted                                           | No extra character-class requirements enforced.                                                                                                                                                    |

## 2. Session Lock, Unlock, Expiry, and Revocation

| ID        | Category          | Scenario                                                                          | Expected Outcome                                                                                                         |
| --------- | ----------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `SESS-01` | Idle lock         | Active session reaches 15m idle or manual `lockSession`                           | Transitions to `LOCKED`; retains user identity/email and session context.                                                |
| `SESS-02` | Online unlock     | Locked user submits correct current password online (session < 12h, access valid) | Transitions to `ACTIVE` via `unlockPassword` after online password verification + session/membership/grant revalidation. |
| `SESS-03` | Wrong unlock      | Locked user submits wrong password                                                | Remains `LOCKED` (`INVALID_CREDENTIALS`); 5 consecutive failures revoke session → `UNAUTHENTICATED`.                     |
| `SESS-04` | Max age expiry    | Session reaches 12h max age (whether `ACTIVE` or `LOCKED`)                        | Transitions to `EXPIRED`; unlock is denied (`SESSION_EXPIRED`); must use full email + password sign-in.                  |
| `SESS-05` | Stale / revoked   | Session, account, or membership revoked on server / another tab / another device  | Next `refreshSession`, `unlockPassword`, or protected operation fails (`SESSION_REVOKED` / `FORBIDDEN`).                 |
| `SESS-06` | Explicit sign-out | User invokes `signOut` from `ACTIVE` or `LOCKED`                                  | Transitions to `UNAUTHENTICATED`; identity/email context cleared.                                                        |

## 3. Unauthorized and Cross-Workspace Requests

| ID         | Category           | Scenario                                                                                                                                                                           | Expected Outcome                                                     |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `AUTHZ-01` | Unauthenticated    | Caller with `UNAUTHENTICATED` or `MFA_PENDING` invokes protected operation                                                                                                         | Denied (`UNAUTHENTICATED` / `FORBIDDEN`).                            |
| `AUTHZ-02` | Caller spoofing    | Caller attempts to supply another `userId`, `role`, or `workspaceId`                                                                                                               | Ignored or denied; trusted actor comes solely from verified session. |
| `AUTHZ-03` | Cross-workspace    | Workspace `OWNER` or `CASHIER` targets another workspace (`requestedActiveWorkspaceId` / `resolveTrustedActor`, `issueInvitation`, `suspendMembership`, `revokeMembership`, query) | Denied (`FORBIDDEN`).                                                |
| `AUTHZ-04` | Privilege boundary | Workspace `OWNER` attempts to grant `ADMIN`, invite global `ADMIN`, or run `ADMIN`-only operations                                                                                 | Denied (`FORBIDDEN`).                                                |
| `AUTHZ-05` | Pending workspace  | Member/owner attempts workspace operation while workspace onboarding status is `PENDING`                                                                                           | Denied (`FORBIDDEN` / `CONFLICT`) until initial `OWNER` activates.   |
| `AUTHZ-06` | Last `OWNER`       | `OWNER` or `ADMIN` attempts to suspend/revoke last active `OWNER` of a workspace                                                                                                   | Denied (`CONFLICT`) until another eligible `OWNER` is active.        |

## 4. Onboarding, Invitations, Recovery, and Audit

| ID       | Category                          | Scenario                                                                                                       | Expected Outcome                                                                                            |
| -------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `ONB-01` | Bootstrap once                    | First platform `ADMIN` bootstrap succeeds once with email verification + password + TOTP; second attempt fails | First returns `ACTIVE` `ADMIN`; second returns `CONFLICT` / `FORBIDDEN` (bootstrap disabled).               |
| `ONB-02` | Email-bound invite                | Invitee consumes 7-day invitation with matching email + password                                               | Account & initial workspace (if `OWNER`) transition to `ACTIVE`; invitation marked `CONSUMED`.              |
| `ONB-03` | Expired / reused / revoked invite | Invitee consumes expired (> 7d), already-consumed, revoked, reissued-superseded, or wrong-email invitation     | Denied (`INVALID_OR_EXPIRED_PROOF`); no partial activation.                                                 |
| `REC-01` | Admin reset                       | `ADMIN` initiates password reset for target user                                                               | Reset email triggered without exposing password; immutable audit event written.                             |
| `REC-02` | Support recovery                  | `ADMIN` support recovery with `approverUserId === targetUserId` vs distinct second-person approver             | Self-approval denied (`FORBIDDEN`); distinct approver succeeds and writes audit event.                      |
| `AUD-01` | Audit redaction                   | Any audited operation with secret-bearing metadata keys or values                                              | Secrets redacted or rejected; immutable actor, workspace, operation, target, and server timestamp recorded. |

## 5. Idempotency, Concurrency, Stale State, and Connectivity Loss

| ID        | Category                   | Scenario                                                                                                      | Expected Outcome                                                                                              |
| --------- | -------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `CONC-01` | Duplicate / replay         | Same `idempotencyKey` replayed for enrollment, activation, recovery, membership change, or session revocation | Returns `ALREADY_APPLIED` / deterministic outcome without duplicate mutation or duplicate audit side effects. |
| `CONC-02` | Stale version / state      | Operation includes `expectedStatus` or `expectedUpdatedAt` that no longer matches server state                | Rejected with `CONFLICT`; no state change.                                                                    |
| `CONC-03` | Concurrent consumption     | Two concurrent `consumeInvitation` or `bootstrapFirstAdmin` requests race                                     | Exactly one succeeds; the loser fails cleanly (`CONFLICT` / `INVALID_OR_EXPIRED_PROOF`).                      |
| `CONC-04` | Concurrent `OWNER` removal | Two concurrent requests each try to revoke one of the last two `OWNER`s                                       | At most one succeeds; the second is denied (`CONFLICT`) preserving at least one active `OWNER`.               |
| `NET-01`  | Offline sign-in / unlock   | Production client is offline during `signIn` or `unlockPassword`                                              | Fails with `SERVICE_UNAVAILABLE`; locked session stays `LOCKED` (no local password fallback).                 |
| `NET-02`  | Offline active session     | Production client loses connectivity while `ACTIVE` (< 12h)                                                   | Session is retained until normal expiry; operations requiring live trusted check fail `SERVICE_UNAVAILABLE`.  |
