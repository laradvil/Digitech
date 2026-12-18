# Phase 00 — Firebase Auth, Firestore, and Trusted Operations Architecture

**Status:** Draft for review (Phase 00, Section D architecture specification)  
**Contract:** [`CONTRACT.md`](./CONTRACT.md)  
**Policy:** [`POLICY.md`](./POLICY.md)  
**Conformance:** [`CONFORMANCE.md`](./CONFORMANCE.md)  
**Plan:** [`PLAN.md`](./PLAN.md)

This document specifies the Firebase/Identity Platform boundary, Firestore data layout, security rules matrix, custom-claim strategy, Cloud Functions boundary, and operational controls before implementing the Firebase adapter, security rules, and Cloud Functions.

---

## 1. Identity Provider & MFA Configuration (D1, D2, D3)

- **Native Email/Password Provider:** Use Firebase Authentication's native email/password provider for sign-in, password verification (including `unlockPassword` via `reauthenticateWithCredential`), password change, and password reset emails (`sendPasswordResetEmail` / Admin SDK `generatePasswordResetLink`).
- **Password Policy:** Use Firebase Auth's native 6-character minimum with no additional character-class rules and no separate client-only password policy.
- **Identity Platform TOTP MFA:**
  - Enable Identity Platform TOTP MFA on the Firebase project.
  - Require enrolled TOTP MFA for every platform `ADMIN` sign-in (`MFA_PENDING` until verified).
  - Prevent `ADMIN` access (both custom claim / Firestore role evaluation and Cloud Function / Security Rules checks) until `totpStatus === 'ENROLLED'`.
  - No per-action MFA step-up prompts for `ADMIN` writes in Phase 00.
- **Environment Separation (D3):**
  - Configure a **dedicated non-production Firebase/Identity Platform project** (e.g., `posisu-dev-auth`) for end-to-end `ADMIN` TOTP enrollment and sign-in verification.
  - Keep production Firebase project configuration, rollout, and account migration completely outside Phase 00.

---

## 2. Trusted Password Verification, Abuse Controls, and Session Revocation (D4)

- **Online-Only Credential Verification:**
  - Sign-in and `unlockPassword` MUST verify credentials online with Firebase Auth.
  - Never verify passwords solely in Angular, never store plaintext passwords or client-readable password verifiers in Firestore, and never add an offline production credential verifier.
- **Rate Limits & Abuse Controls:**
  - Enforce sign-in/unlock/TOTP/reset/reissue rate limits per [`POLICY.md`](./POLICY.md) §6 at the trusted Cloud Function boundary + Firebase App Check / Identity Platform abuse protections.
  - Store rate-limit counters in a server-only collection (`authRateLimits/{bucketKey}`) inaccessible to clients.
- **Session & Token Revocation:**
  - **Locked-session escalation (`POLICY.md` §6):** On 5 consecutive failed `unlockPassword` attempts, revoke/terminate only that locked `authSessions/{sessionId}` record and force the terminal to `UNAUTHENTICATED` (subject to sign-in rate limiting), rather than revoking all other active sessions across devices.
  - **Account-wide revocation:** On suspension, disablement, membership revocation, password reset/change, or explicit `revokeAccountAccess`, Cloud Functions call `admin.auth().revokeRefreshTokens(uid)` and update `authSessions/{sessionId}` / `accounts/{uid}` / `workspaces/{wsId}/members/{uid}` server timestamps.
  - Protected user-facing Cloud Functions verify ID tokens with `checkRevoked = true` (`admin.auth().verifyIdToken(idToken, true)`).

---

## 3. Firestore Data Layout & Custom Claims Strategy (D5, D10)

### 3.1 Firestore Collections (Server-Controlled Authorization)

| Path                                     | Purpose                                                                                                           | Client Read                                                    | Client Write                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------- |
| `system/bootstrap`                       | One-time first-`ADMIN` bootstrap lock (`AVAILABLE` \| `COMPLETED`)                                                | Denied                                                         | Denied (Admin SDK only)       |
| `accounts/{uid}`                         | Global account status (`PENDING_ACTIVATION`..`DELETED`), `platformAdmin`, `totpStatus`, `updatedAt`               | Owner (`uid == auth.uid`) or `ADMIN`                           | Denied (Cloud Functions only) |
| `workspaces/{workspaceId}`               | Workspace metadata + `onboardingStatus` (`PENDING` \| `ACTIVE`), `transfersAllowed`, `updatedAt`                  | Active member of `workspaceId` or `ADMIN`                      | Denied (Cloud Functions only) |
| `workspaces/{workspaceId}/members/{uid}` | Workspace membership (`role`: `OWNER` \| `CASHIER`, `status`, `updatedAt`)                                        | Self (`uid == auth.uid`), `OWNER` of `workspaceId`, or `ADMIN` | Denied (Cloud Functions only) |
| `invitations/{invitationId}`             | Email-bound 7d invitation metadata (hashed token only—never raw token)                                            | `ADMIN` or `OWNER` of `invitation.workspaceId`                 | Denied (Cloud Functions only) |
| `authSessions/{sessionId}`               | Server-tracked terminal session metadata (`uid`, `state`, `issuedAt`, `expiresAt`, `lastActivityAt`, `revokedAt`) | Owner (`uid == auth.uid`) or `ADMIN`                           | Denied (Cloud Functions only) |
| `authAuditEvents/{eventId}`              | Immutable audit records (`actor`, `workspaceId`, `operation`, `target`, `serverTimestamp`, redacted `metadata`)   | `ADMIN`, or `OWNER` scoped to `workspaceId`                    | Denied (Cloud Functions only) |
| `authIdempotency/{scopeKey}`             | Server idempotency records (`operation`, `key`, `result`, `createdAt`)                                            | Denied                                                         | Denied (Admin SDK only)       |
| `authRateLimits/{bucketKey}`             | Rate-limit & cooldown state                                                                                       | Denied                                                         | Denied (Admin SDK only)       |

### 3.2 Custom Claims vs. Firestore Authorization Data (D10)

- **Minimal Custom Claims:** Keep Firebase Auth custom claims minimal and non-authoritative for fine-grained grants:
  - `platformAdmin?: boolean` (set only after `ADMIN` email verification, password setup, and TOTP enrollment)
  - `authVersion: number` (monotonic counter bumped on role/status/revocation changes)
- **Firestore as Source of Truth:** Membership (`workspaces/{workspaceId}/members/{uid}`), `AccountStatus`, and `WorkspaceOnboardingStatus` live in Firestore and are server-controlled.
- **Freshness & Revocation:**
  - Because custom claims are cached in JWTs (up to 1 hour), **trusted Cloud Functions MUST always read live Firestore `accounts/{uid}` and `workspaces/{workspaceId}/members/{uid}` plus `verifyIdToken(token, true)`** rather than trusting token claims alone.
  - Firestore Security Rules check `request.auth != null`, `request.auth.token.firebase.sign_in_second_factor == 'totp'` for `ADMIN` rules, and live `exists()` / `get()` on `accounts/{uid}` and `workspaces/{workspaceId}/members/{uid}`.

---

## 4. Firestore Security Rules Matrix & Query Constraints (D6)

- **Default Deny:** `match /{document=**} { allow read, write: if false; }`
- **No Client Writes to Auth State:** All writes to `accounts`, `workspaces`, `members`, `invitations`, `authSessions`, `authAuditEvents`, `authIdempotency`, `authRateLimits`, and `system/bootstrap` are denied in Firestore Rules and executed exclusively via trusted Cloud Functions.
- **Tenant-Constrained Queries (Rules Do Not Filter):**
  - Workspace `OWNER` list queries on `workspaces/{workspaceId}/members` MUST include `workspaceId` path scoping.
  - `invitations` and `authAuditEvents` queries by a workspace `OWNER` MUST include `where('workspaceId', '==', ownedWorkspaceId)` matching the rule constraint; queries without `workspaceId` (global scope) are permitted **only** when `isActivePlatformAdmin()`.

---

## 5. Callable / HTTP Cloud Functions & Admin SDK Authorization (D7, D8, D9)

All state-changing, privileged, atomic, and audited operations MUST run through callable/HTTP Cloud Functions using the Firebase Admin SDK:

| Category                  | Operations                                                                                                                                                                                  | Trusted Boundary Requirements                                                                                                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bootstrap (D8)**        | `bootstrapFirstAdmin`                                                                                                                                                                       | Restricted one-time operator principal / Secret Manager-protected IAM check (no user ID token required); verifies email, sets password, requires TOTP enrollment, writes `system/bootstrap = COMPLETED` atomically in a Firestore transaction, then disables bootstrap permanently. No public route. |
| **TOTP MFA (`ADMIN`)**    | `enrollTotp`, `verifyTotpChallenge`                                                                                                                                                         | Enforces 5-attempt limit; 5th failure terminates `MFA_PENDING` and applies sign-in cooldown; enrollment sets `totpStatus = 'ENROLLED'` and `platformAdmin` claim before `ACTIVE` access is granted; revalidates `authSessions/{sessionId}` and revokes stale challenges.                             |
| **Session & Unlock**      | `establishSession`, `lockSession`, `unlockPassword` (post-Firebase-reauth revalidation), `refreshSession`, `revokeSession`, `signOut`                                                       | Enforces 15m idle / 12h max age via `FieldValue.serverTimestamp()`, verifies `checkRevoked = true`, revokes only the locked session on 5 failed unlocks, and revokes refresh tokens on account-wide revocation.                                                                                      |
| **Onboarding**            | `issueInvitation`, `revokeInvitation`, `reissueInvitation`, `consumeInvitation`                                                                                                             | Transactionally checks 7-day expiry, email binding, one-time consumption, rate limits, and `PENDING` → `ACTIVE` workspace activation on initial `OWNER` activation.                                                                                                                                  |
| **Membership & Recovery** | `suspendMembership`, `revokeMembership`, `initiateAdminPasswordReset`, `transferWorkspaceAccess`, `updateWorkspaceTransferPermission`, `performAdminSupportRecovery`, `revokeAccountAccess` | Enforces last-active-`OWNER` `CONFLICT`, cross-workspace `FORBIDDEN`, second-person `ADMIN` support recovery (`approverUid !== actorUid && approverUid !== targetUid` where approver is a different active platform `ADMIN`), and idempotency keys.                                                  |
| **Audit & Queries**       | `listWorkspaceMemberships`, `listInvitations`, `listAuthAuditEvents`                                                                                                                        | Resolves trusted actor, runs `authorizeAuthTenantQuery`, enforces cursor/limit bounds (`1..100`), writes immutable `authAuditEvents` with `redactAuthAuditMetadata`.                                                                                                                                 |

### Admin SDK Authorization Rule (D9)

Because the Firebase Admin SDK **bypasses Firestore Security Rules**, every **user-facing** Cloud Function handler MUST (while `bootstrapFirstAdmin` uses the dedicated operator-principal / Secret Manager IAM check above):

1. Verify the caller's Firebase ID token with `checkRevoked = true`.
2. Resolve `ActorRef` from live Firestore `accounts/{uid}` and `workspaces/{workspaceId}/members/{uid}` (and verify `sign_in_second_factor == 'totp'` when `platformAdmin === true`).
3. Run `authorizeAuthAction` / `authorizeAuthTenantQuery` before reading or mutating target documents.
4. Re-check `expectedStatus` / `expectedUpdatedAt` inside a Firestore transaction at commit time and record idempotency + immutable `authAuditEvents`.

---

## 6. Observability, Secrets, Backup, and Environment Separation (D12)

- **Observability & Alerting:** Structured Cloud Function logs (strictly redacted—never log passwords, tokens, TOTP secrets/codes, or activation proofs); alert on repeated rate-limit spikes, failed `ADMIN` TOTP bursts, bootstrap attempts after `COMPLETED`, and support-recovery invocations.
- **Secrets Management:** Store operator bootstrap secrets and any server signing keys in Firebase Secret Manager (`defineSecret`); never commit secrets or embed them in Angular client bundles.
- **Abuse Monitoring:** Enable Firebase App Check on callable functions and monitor Identity Platform auth anomaly metrics.
- **Backup & Retention:** Retain `authAuditEvents` for at least `AUTH_AUDIT_RETENTION_MIN_DAYS` (365 days) with scheduled Firestore exports; retain `DELETED` account references without active credentials for audit integrity.
- **Environment Separation:** Isolate emulator config, non-production TOTP verification project (`posisu-dev-auth`), and future production project with distinct Firebase aliases/configs and zero shared credentials.
