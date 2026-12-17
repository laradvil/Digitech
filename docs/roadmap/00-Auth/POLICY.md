# Phase 00 — Auth Policy and Threat Model

**Status:** Draft for review (Phase 00, Section A)  
**Contract:** [`CONTRACT.md`](./CONTRACT.md)  
**Plan:** [`PLAN.md`](./PLAN.md)

This document specifies the security policy, threat model, lifecycle state machines, and operational controls for Phase 00. Product-level decisions in [`CONTRACT.md`](./CONTRACT.md) are binding and are not duplicated except where needed to define state transitions and enforcement boundaries.

---

## 1. Actors and Trust Boundaries

| Actor / Component | Description | Trust Level | Authority Boundary |
| --- | --- | --- | --- |
| **Unauthenticated user** | Browser/terminal caller with no verified session | Untrusted | May only attempt sign-in, accept a valid invitation, or request password reset. |
| **Workspace user** | Authenticated member (e.g., `CASHIER`) scoped to one workspace | Untrusted client; verified identity | May perform operations permitted by server-resolved workspace role/grants while session and membership are active. |
| **Workspace OWNER** | Authenticated owner scoped to owned workspace(s) | Untrusted client; verified identity | May invite/suspend/revoke members, assign workspace roles/grants, and adjust workspace-level transfer permissions within owned workspaces only. Cannot grant platform `ADMIN` or affect other workspaces. |
| **Platform ADMIN** | Global operator with TOTP MFA enrolled | Untrusted client; verified identity + TOTP | Broad platform-wide administrative write authority in Phase 00 (invite initial workspace `OWNER`, initiate password-reset email, transfer workspace access, recover last `OWNER`). Every admin write is audited. |
| **Terminal / Device** | Shared POS browser or client device | Untrusted | Holds only ephemeral UI state; any provider session material is held solely through trusted identity-provider mechanisms, never copied into application data, and is never authoritative for identity, lock state, membership, or grants. |
| **Trusted backend / function** | Cloud Functions / Admin SDK / Firestore Security Rules (or isolated mock adapter in dev) | Trusted | Sole authority for identity verification, session validity, membership resolution, authorization, rate limiting, and immutable audit writes. |

### Trust Boundary Rules

- Actor identity is derived exclusively from a verified token/session at the trusted boundary—never from caller-supplied user IDs, roles, grants, or workspace IDs.
- Active workspace selection is context, not authority; every workspace-scoped operation re-validates membership and grants at the trusted boundary.
- Admin SDK / Cloud Function operations bypass Firestore Security Rules and must perform explicit authorization checks before any read or write.

---

## 2. Authentication Model and Credential Rules

- **Primary factor:** Email + password via Firebase Authentication's native email/password provider (simulated in development by the isolated mock adapter using fake seeded credentials).
- **Password policy:** Firebase Auth's native policy (minimum 6 characters, no additional uppercase/number/symbol requirements, no separate client-only password policy).
- **Password storage & verification:** Handled exclusively by the trusted identity provider (salted hash). Never store plaintext passwords, client-side encrypted passwords, activation codes, bearer tokens, or password verifiers in Firestore or client-readable storage.
- **Reauthentication:** Required **only** for credential changes (e.g., password change), using the current password. No additional reauthentication prompts for other actions in Phase 00.
- **Password change & reset:**
  - Authenticated user password change requires current-password reauthentication online.
  - Self-service or admin-initiated password reset sends a Firebase password-reset email; admins can never view or directly set a user's password.
  - Password reset / change revokes existing sessions/refresh tokens where supported by the provider.
- **Credential stuffing & enumeration protection:** Generic failure responses on sign-in, unlock, and reset requests, paired with server-side rate limiting and cooldowns (Section 6).

---

## 3. Domain Concept Distinctions

| Concept | Definition | Persistence / Authority |
| --- | --- | --- |
| **Authentication** | Proof of who the actor is (email + password, plus TOTP for platform `ADMIN`). | Trusted identity provider & verified session. |
| **Workspace membership** | Binding between an authenticated user and a specific workspace, with a workspace status and assigned role. | Server-controlled membership record; verified per operation. |
| **Authorization** | Deny-by-default evaluation of whether the verified actor's global role or workspace role/grants permit an action. | Trusted boundary only; never inferred from UI state or local storage. |
| **Session lock** | Local/terminal protection state after 15 minutes of inactivity or manual lock. Hides protected UI and pauses sensitive background refreshes while **retaining** the current user's authenticated identity, email, and session context. | Unlock requires online verification of the current user's password and revalidation of session, membership, and grants. |
| **Sign-out** | Explicit termination of the authenticated session on the terminal. **Clears** the current identity, email context, cached protected state, and overlays. | Returning requires full email + password sign-in (plus TOTP for `ADMIN`). |

---

## 4. Shared-Device Threat Model

### Assumptions
- POS terminals are physically shared among staff across shifts in a retail/hospitality environment.
- Terminals may be left unattended briefly between orders or lost/stolen.
- Browser storage (`localStorage`, `sessionStorage`, IndexedDB) and client memory can be inspected by someone with physical or XSS access.

### Attacker Capabilities & Mitigations

| Threat | Mitigation |
| --- | --- |
| **Unattended unlocked terminal** | Auto-lock after 15 minutes of inactivity; hide protected content and pause sensitive refreshes. Unlock requires online verification of the current user's password (no PIN, no offline bypass). |
| **Long-lived stolen terminal session** | 12-hour maximum session age forces full email + password sign-in regardless of recent activity or unlocks. |
| **Browser storage / UI state tampering** | Client storage and timers are convenience UI state only. All protected reads/writes enforce server-side token, membership, and grant checks; tampering cannot elevate privileges. |
| **Device loss or staff departure** | Platform `ADMIN` may suspend/disable/revoke the global account; a workspace `OWNER` may suspend/revoke the user's membership in an owned workspace only (which does not alter global account state or other workspaces). The trusted boundary revokes refresh tokens and rejects stale sessions on next online check. |
| **Credential exposure on shared device** | Never persist entered passwords, never include secrets in URLs or error logs, and clear sensitive caches/overlays on sign-out or user/workspace switch. |
| **Offline credential brute-force** | Offline sign-in and offline unlock are unsupported in production; credential verification requires online provider check. |

### Acceptable Recovery Paths
- **Locked session, valid user:** Online password-only unlock (if session < 12h and access valid).
- **Forgotten password:** Firebase password-reset email (user-initiated or admin-initiated).
- **Lost/compromised device:** Sign-out / remote session revocation + password reset + account/membership suspension if needed.

---

## 5. Account, Workspace, and Session Lifecycle States

### 5.1 Account Lifecycle

Account states are identity-global. A workspace `OWNER`'s suspend/revoke authority applies to membership in owned workspace(s) only (Section 1) and does not by itself change global account state or access in other workspaces; global `SUSPENDED` / `DISABLED` transitions, and `REVOKED` for an activated account, are platform `ADMIN` actions. The exception is a never-activated invitation: its authorized inviter (`ADMIN` or the inviting `OWNER`) may revoke/reissue it, moving the pending account to `REVOKED` / `PENDING_ACTIVATION` as below. Membership states and transitions are defined with the provider-neutral contracts (Plan Section B) and are not conflated with these account states.

| State | Meaning | Allowed Transitions |
| --- | --- | --- |
| `PENDING_ACTIVATION` | Invited by `ADMIN` or `OWNER`; email not yet verified / password not yet set. Cannot sign in. | → `ACTIVE` (invitation consumed, email verified, password set, plus TOTP enrolled if `ADMIN`)<br>→ `REVOKED` (invitation revoked or expired without reissue) |
| `ACTIVE` | Normal operational account; may sign in if workspace/platform access is valid. | → `SUSPENDED` (temporary platform `ADMIN` hold)<br>→ `DISABLED` (platform `ADMIN` disablement)<br>→ `REVOKED` (platform `ADMIN` revokes account access)<br>→ `DELETED` (identity deleted/anonymized with retained audit reference) |
| `SUSPENDED` | Temporarily blocked from signing in or unlocking; existing sessions invalidated. | → `ACTIVE` (reinstated by authorized platform `ADMIN`)<br>→ `DISABLED` / `REVOKED` / `DELETED` |
| `REVOKED` | Account access revoked (invitation cancelled before activation, or activated account terminated by platform `ADMIN`); cannot sign in or unlock. Membership revocation alone does not put an account in this state. | → `PENDING_ACTIVATION` (explicit new invitation/reactivation by an authorized inviter: platform `ADMIN` for a terminated activated account; the inviting `ADMIN`/`OWNER` for a never-activated invitation)<br>→ `DELETED` |
| `DISABLED` | Administratively disabled at identity provider; cannot sign in or unlock. | → `ACTIVE` (re-enabled by authorized `ADMIN`)<br>→ `DELETED` |
| `DELETED` | Account removed; audit records retain immutable actor/target reference without active credentials. | Terminal state (no transitions out). |

### 5.2 Workspace Onboarding State
- `PENDING`: Newly created workspace; unusable until its initial `OWNER` verifies email, sets a password, and completes activation.
- `ACTIVE`: Initial `OWNER` activated; workspace operations permitted for active members. Transition: `PENDING` → `ACTIVE` only on that initial `OWNER` activation.

### 5.3 Session Lifecycle

| State | Meaning | Allowed Transitions |
| --- | --- | --- |
| `UNAUTHENTICATED` | No identity or session on terminal. | → `MFA_PENDING` (valid email + password for `ADMIN`)<br>→ `ACTIVE` (valid email + password for non-`ADMIN`) |
| `MFA_PENDING` | `ADMIN` password verified; awaiting TOTP enrollment or TOTP challenge. | → `ACTIVE` (valid TOTP verified)<br>→ `UNAUTHENTICATED` (cancelled, expired, or failed max attempts) |
| `ACTIVE` | Authenticated, unlocked session (< 12h old, < 15m idle). | → `LOCKED` (15m idle or manual lock)<br>→ `EXPIRED` (12h max session age reached)<br>→ `REVOKED` (remote revocation, password reset, suspension/disablement)<br>→ `UNAUTHENTICATED` (explicit sign-out) |
| `LOCKED` | Protected UI hidden; current user identity/email and session context preserved. | → `ACTIVE` (online current-password verification + valid session/membership/grants)<br>→ `EXPIRED` (12h max session age reached while locked)<br>→ `REVOKED` (session/account/membership revoked)<br>→ `UNAUTHENTICATED` (explicit sign-out / account switch) |
| `EXPIRED` | 12-hour maximum age elapsed; cannot unlock. | → `UNAUTHENTICATED` (must clear lock context and return to email + password sign-in) |
| `REVOKED` | Session or account/membership invalidated on server or another tab/device. | → `UNAUTHENTICATED` (must return to email + password sign-in) |

---

## 6. Anti-Enumeration, Rate Limits, and Lockout Policy

### Anti-Enumeration
- Sign-in, unlock, and password-reset endpoints return generic, bounded errors (e.g., `INVALID_CREDENTIALS`, `RATE_LIMITED`, `SERVICE_UNAVAILABLE`) that never reveal whether an email exists, whether an account is pending/suspended/disabled, or which factor failed.
- Invitation acceptance validates token + bound email at the trusted boundary and returns generic invalid/expired errors on mismatch or reuse.

### Rate Limits and Cooldowns
Enforced at the trusted service/provider boundary (never solely by browser timers):

| Operation | Threshold | Cooldown / Action |
| --- | --- | --- |
| **Sign-in** | 5 consecutive failed attempts per account/IP window (15 min) | Temporary cooldown (exponential backoff starting at 60s, capped at 15m) + generic `RATE_LIMITED` response. |
| **Session unlock** | 5 consecutive failed password attempts on locked session | Escalate: revoke/terminate the locked session and force transition to `UNAUTHENTICATED` (full email + password sign-in, subject to sign-in rate limit). |
| **TOTP challenge (`ADMIN`)** | 5 consecutive failed TOTP attempts | Terminate `MFA_PENDING` challenge and apply sign-in cooldown; require fresh email + password sign-in. |
| **Password reset request** | 3 requests per email/IP per 15 min | Suppress additional sends silently or return generic `RATE_LIMITED` without disclosing account existence. |
| **Invitation reissue** | Bounded per inviter/target (e.g., max 5 per 24h per target) | Reject excess with `RATE_LIMITED`; previous invitation token is immediately invalidated on reissue. |

### Safe Recovery from Lockout
- Temporary cooldowns expire automatically after the cooldown window.
- Escalated session-unlock lockouts require full email + password sign-in (or password reset if forgotten).
- Administrative reset/recovery is audited and never bypasses identity verification; there is no administrator-performed unlock — unlock always requires the locked user's own online password verification (Section 9).

---

## 7. Privileged Recovery Policy

- **Workspace `OWNER` / Member password reset:** Authorized platform `ADMIN` may trigger a Firebase password-reset email for a user. The `ADMIN` cannot view or directly set any user's password. Audited and notified.
- **Workspace access transfer:** Authorized platform `ADMIN` may transfer workspace access/ownership. Workspace `OWNER` may adjust workspace-level transfer permissions. Audited and notified.
- **Last `OWNER` protection:** Removing, revoking, or suspending the last active workspace `OWNER` is **denied** until another eligible `OWNER` is active in that workspace (or an authorized platform `ADMIN` performs a controlled ownership transfer/recovery).
- **Unavailable platform `ADMIN` recovery:** Handled through verified out-of-band support recovery requiring **second-person approval**, user/operator notification, and an immutable audit record.

---

## 8. Platform ADMIN TOTP MFA Policy

- Every platform `ADMIN` sign-in requires TOTP MFA via Firebase Authentication with Identity Platform.
- An `ADMIN` account without completed TOTP enrollment cannot enter `ACTIVE` admin state; enrollment must complete during bootstrap/activation before platform `ADMIN` access is granted.
- No additional per-action MFA step-up prompts for admin writes are required in Phase 00.
- Development mock adapter simulates the `ADMIN` TOTP challenge and failure cases using fake seeded codes only—never real production factors.

---

## 9. Shared POS Session, Refresh, and Offline Behavior

- **Idle auto-lock:** 15 minutes of inactivity transitions `ACTIVE` → `LOCKED`.
- **Absolute session expiry:** 12 hours from initial sign-in transitions `ACTIVE` or `LOCKED` → `EXPIRED`.
- **Unlock:** Accepts **only** the current locked user's password (no email field, no separate PIN). Verified online at the trusted identity provider, followed by revalidation of session age, account status, workspace membership, and grants.
- **Cross-tab / cross-device revocation:** Session revocation, password reset, suspension, or role/membership revocation propagates on next trusted check or token refresh; protected operations fail immediately at the trusted boundary regardless of stale client state.
- **Page reload:** When online, revalidates session state with the trusted boundary; if valid and within 12h (and not locked), restores context; if expired/revoked, transitions to `UNAUTHENTICATED`. If the reload occurs while offline, an `ACTIVE` session is retained until its normal expiry under the connectivity rule below, operations requiring a live trusted check fail safely as unavailable, and any revocation is enforced on the next trusted check.
- **Connectivity loss (production):**
  - Already-authenticated (`ACTIVE`) sessions are **retained** until normal expiry; do not force logout or lock solely due to offline state.
  - Fresh sign-in and locked-session unlock are **blocked** while offline (no offline production credential verifier).
  - Operations requiring a live trusted authorization check fail safely with an unavailable outcome rather than assuming success from cached UI state.

---

## 10. Invite-Only Onboarding and Bootstrap

- **No public self-sign-up.** Public registration routes/endpoints must not exist.
- **First platform `ADMIN` bootstrap:**
  - Executed once via a restricted, trusted operator bootstrap path.
  - Requires email verification, password setup, and TOTP MFA enrollment before granting platform `ADMIN` access.
  - Bootstrap path is permanently disabled after first use.
- **Invitations:**
  - Platform `ADMIN` invites the initial workspace `OWNER` (workspace remains `PENDING` until activated).
  - Workspace `OWNER` invites workspace members within their owned workspace.
  - Invitation links are **one-time**, **bound to the invited email**, and **expire after 7 days**.
  - Inviter may **revoke** or **reissue** an invitation; issuing, consuming, expiring, revoking, and reissuing are audited transitions with notification.
  - Invitees must verify their email and set a password before their account transitions to `ACTIVE`.

---

## 11. Terminology and Security Invariants Summary

- **Actor:** Verified caller identity (`ADMIN`, `OWNER`, workspace user) resolved at the trusted boundary.
- **Workspace context:** Currently selected `workspaceId`; never grants permission on its own.
- **Trusted boundary:** Cloud Functions / Admin SDK / Security Rules (or isolated mock adapter in dev) where all validation, authorization, rate limiting, and auditing occur.
- **Core invariants:**
  1. Deny by default; keep global platform privileges separate from workspace grants.
  2. Never trust caller-supplied actor IDs, roles, grants, or workspace memberships.
  3. Never persist raw passwords, activation codes, bearer tokens, or password verifiers in application data.
  4. Never leak account existence or secret material in errors or logs.
  5. Audit every privileged, lifecycle, membership, invitation, recovery, and revocation transition with immutable actor, workspace, operation, target, and server timestamp.
