# Phase 00 Auth Contracts

This file defines the planned boundary for the Auth-first refactor. It is a design contract to review, not a claim that these flows are implemented. The project owner must resolve open policy choices before dependent implementation. The root [CONTRACT.md](../../../CONTRACT.md) remains binding for current work except where this phase plan explicitly establishes the new execution gate.

## Backend contract

### Responsibility

The backend boundary owns identity proof, account lifecycle transitions, session validity, workspace membership resolution, authorization decisions, sensitive audit writes, and any credential or activation secret verification. In this repository, “backend” includes domain/repository contracts and provider adapters; it does not imply an approved standalone server framework.

### Invariants

- Identify the actor from a trusted, verified session. Never accept a caller-provided actor ID, role, grant, workspace membership, cashier assignment, or authentication status as authority.
- Resolve active workspace from trusted membership and validate it for every workspace-scoped operation. A selected workspace ID is context, not permission.
- Deny by default. Keep global platform privileges distinct from workspace grants and prevent cross-workspace reads and writes.
- Keep authentication, authorization, membership, session lock, and sign-out as separate domain concepts.
- Platform ADMIN has broad platform-wide administrative write authority in Phase 00. Enforce this authority at the trusted boundary and audit every admin write; do not infer it from client state. No additional password reauthentication is required for admin writes beyond the credential-change rule.
- A workspace OWNER may invite, suspend/revoke members, and assign workspace roles/grants only in owned workspaces. A workspace OWNER cannot grant platform ADMIN or affect another workspace; enforce the tenant boundary at every trusted operation.
- A workspace OWNER cannot remove or suspend the last active workspace OWNER until another eligible OWNER is active. A platform ADMIN may perform controlled recovery or ownership transfer, with audit and notification.
- Require TOTP MFA for every platform ADMIN sign-in through Firebase Authentication with Identity Platform. Complete MFA enrollment before granting the platform ADMIN role. No per-action MFA step-up is required for admin writes in this phase.
- Create the first platform ADMIN only through a one-time restricted trusted bootstrap by the project operator. Verify email and require password setup plus TOTP enrollment before granting admin access; disable the bootstrap after use. No public route may create a platform ADMIN.
- Use invite-only onboarding with no public self-sign-up. A platform ADMIN invites the initial workspace OWNER; a workspace OWNER invites workspace members. Invitees verify their email and set a password before activation.
- Keep a new workspace pending and unusable until its initial OWNER verifies email, sets a password, and completes activation.
- Invitation links are one-time, bound to the invited email, and expire after 7 days. The inviter may revoke or reissue an invitation; issue, use, expiry, revocation, and reissue are trusted, audited transitions with notification.
- On shared POS terminals, auto-lock after 15 minutes of inactivity and require full email + password sign-in after 12 hours maximum session age. Idle lock preserves the current identity/email and session context; unlock asks only for the current user's password online.
- Validate every external input at the boundary. Return typed, bounded errors that do not disclose whether an account exists or which secret was wrong.
- Enforce rate limits and replay protection at a trusted service/provider boundary. Browser timers and client storage are not security controls.
- Use email and password for account authentication. Never persist raw passwords, activation codes, bearer tokens, or password verifiers in client-readable application data; credential verification and storage belong to the trusted identity provider.
- Use Firebase Auth's native password policy with a six-character minimum. Do not impose extra uppercase, number, or symbol requirements or a separate client-only password policy.
- The trusted identity provider must protect stored passwords with an appropriate salted password hash. The application must not invent a client-side encryption scheme or persist the entered password.
- Require current-password reauthentication for credential changes only. Do not add password reauthentication prompts for other actions in Phase 00.
- An authorized platform ADMIN may initiate Firebase password-reset email and transfer workspace access, but cannot view or directly set a user's password. Audit and notify on password-reset initiation and access transfers. A workspace OWNER may adjust workspace-level transfer permissions. Recover an unavailable platform ADMIN through verified support recovery with second-person approval, notification, and audit.
- Treat activation, credential reset, recovery, suspension, membership revocation, grant changes, and session invalidation as audited state transitions.
- Make transitions idempotent or reject duplicate/replayed attempts safely. Recheck actor authority and current state at commit time.
- Audit events are trusted writes with immutable actor, workspace, operation, target, and server time; redact credentials and secrets.
- On auth, membership, status, or grant revocation, protected operations fail immediately at the trusted boundary even if a client has stale UI or cached data.

### Provider contract

Mock and Firebase adapters implement identical provider-neutral domain operations and typed outcomes. Provider-specific models stay inside adapters. Adapter conformance includes invalid credentials, rate limiting, expired/reused activation proof, suspended/revoked users, session expiry, stale workspace context, cross-tenant access, retries, duplicate requests, and network interruption.

The mock adapter is for local development and contract verification. It uses fake seeded email/password credentials to simulate Firebase Auth sign-in and current-user unlock, and a mock TOTP challenge for platform ADMIN. It must never use real account credentials or production second factors, and its fixtures must be isolated from production. Broader offline-specific behavior is deferred; cached state cannot authorize high-risk mutations when current server authorization is unavailable. Firebase integration requires:

Firebase Authentication's native email/password provider is the selected production identity provider. Use Firebase Authentication with Identity Platform to require TOTP MFA for platform ADMIN sign-in. In production, credential-based authentication is online-only: sign-in and password unlock require verification by Firebase Auth. The isolated development mock may locally simulate these operations using fake seeded credentials. Offline production sign-in and unlock are unsupported and deferred until a secure alternative is designed and approved. Do not add a local production password verifier or offline credential fallback. If production connectivity is lost during an already-authenticated session, keep that session until its normal expiry; do not force logout or lock solely due to connectivity loss. Block fresh sign-in and unlock while offline. Session, membership, and authorization enforcement remain behind the approved trusted Firebase boundary.

Use a dedicated non-production Firebase/Identity Platform project for end-to-end TOTP enrollment and sign-in verification in Phase 00. Keep production rollout, production project configuration, and account migration outside this phase.

- Firebase Authentication's native email/password provider and Identity Platform TOTP MFA for platform ADMIN sign-in, with a trusted strategy for session, membership, authorization, abuse controls, and credential recovery.
- A dedicated non-production Firebase/Identity Platform project for end-to-end platform ADMIN TOTP verification; production rollout/configuration and migration remain out of scope.
- Firestore and Storage rules plus trusted-operation checks, tested in the Emulator Suite.
- Query constraints that match rules; rules do not filter query results.
- Explicit authorization inside Admin SDK/Cloud Function operations because Admin SDK calls bypass Firestore Security Rules.
- Server-controlled roles, grants, membership, and audit records; no client self-assignment.

### Boundary operations to specify

Before implementation, define stable input/output/error schemas for:

- Email/password sign-in, platform ADMIN TOTP challenge, and identity/session establishment.
- Platform ADMIN TOTP enrollment and recovery.
- Password enrollment/change and current-password reauthentication for credential changes.
- Activation invitation consumption and credential setup.
- Platform ADMIN invitation of initial workspace OWNER and workspace OWNER invitation of members, including one-time email-bound invitation issue, 7-day expiry, reissue/revocation, notification, and activation.
- One-time trusted bootstrap of the first platform ADMIN, including email verification, password setup, TOTP enrollment, and disabling the bootstrap after use.
- Credential recovery/reset and activation proof reissue/revocation.
- Session read/refresh/revoke, sign-out, and revocation propagation.
- Account status and workspace membership changes, including workspace OWNER invite/suspend/revoke/grant operations and their workspace-boundary checks.
- Active workspace resolution and permission evaluation.
- Audited platform ADMIN writes, role/grant changes, access transfers, password-reset initiation, or administrator operations needed by Auth.

Concrete method signatures belong in shared domain/data-access contracts after policy decisions settle.

## Frontend contract

### Responsibility

The frontend presents authentication and session transitions, collects credentials, calls provider-neutral operations, and renders safe outcomes. It does not establish identity or authoritatively grant access.

### Invariants

- Use Auth/session/access contracts; feature UI must not depend on Firebase SDK types or provider-specific claims.
- Treat local storage, route state, hidden controls, cached grants, and client timers as convenience/UI state only.
- Render protected routes and data only after the backend confirms a valid identity, active membership/workspace, and required access.
- Locking hides protected content and pauses sensitive refresh while retaining the current user's authenticated identity, email, and existing session context. It does not clear the user's identity or require email entry.
- Unlock prompts only for the current user's password. In production, verify it online through the trusted identity provider, then revalidate that the existing session is still valid and that membership and access remain current before restoring protected content. A wrong password leaves the user locked. If production is offline, keep the user locked and show an unavailable/offline outcome; do not verify a local password substitute. An expired or revoked session cannot be unlocked and returns to email + password sign-in. The development mock may simulate unlock locally with fake seeded credentials only.
- In production, connectivity loss alone does not force logout or lock an already-authenticated session; retain it until normal expiry. Block fresh credential authentication and any operation that requires unavailable trusted online authorization. Detailed offline workflows are deferred.
- Auto-lock after 15 minutes idle; require email + password sign-in after 12 hours maximum session age, even if the user previously unlocked the session.
- Explicit sign-out clears the authenticated identity/email context and protected state. Account switching follows the sign-out path and only commits after any required discard confirmation; cancellation leaves the prior authenticated/locked state coherent.
- On workspace/user switch, clear sensitive caches, overlays, in-flight view state and query results before loading the next context.
- Handle loading, validation, denied, unavailable, timeout, retry, offline, rate-limited, expired, revoked and duplicate-submit states explicitly.
- Use generic authentication failures where detailed reasons would enable account enumeration; provide useful recovery guidance without revealing account existence.
- Keep sign-in and unlock password inputs accessible and resistant to accidental disclosure; do not log, persist in application data, analytics-track, or include secrets in URLs or error reports. Unlock must not ask for email.
- Follow project Angular, Material, Tailwind, accessibility, localization, responsive and reduced-motion requirements.

### Integration boundary and sequencing

Frontend implementation begins only after the backend freeze gate in [`PLAN.md`](./PLAN.md) is approved. The frontend may then consume stable domain operations and typed outcomes. UI tests verify mapping and transitions; backend contract and security tests remain responsible for trust-boundary enforcement.

## Shared acceptance scenarios

Both sides must agree on expected behavior for:

- Correct and incorrect email/password credentials without account enumeration.
- Platform ADMIN sign-in requires successful TOTP after password verification; an account without enrolled TOTP cannot receive platform ADMIN access.
- Platform ADMIN TOTP enrollment and sign-in are verified end to end against the dedicated non-production Firebase/Identity Platform project.
- First platform ADMIN bootstrap is restricted, succeeds only once, requires email verification/password setup/TOTP before granting access, and is disabled after use.
- Mock platform ADMIN sign-in exercises the TOTP challenge and denied/wrong-code outcomes without using a production factor.
- Pending activation, expired/reused proof, reset, suspension and reactivation.
- No public self-sign-up; platform ADMIN invites initial workspace OWNER, and workspace OWNER invites members; invitees verify email and set a password before activation.
- A workspace remains pending/unusable until its initial OWNER completes email verification, password setup, and activation.
- Invitation link is bound to the invited email, can be consumed once within 7 days, and cannot be used after revocation or reissue.
- Lock retains the current user's email/identity and session context; online unlock accepts only that user's password, keeps the user locked after a wrong password or unavailable provider, and restores content only after trusted verification and session/access revalidation. Offline unlock is unsupported.
- Explicit sign-out clears the email/identity context; signing in again requires email and password. Expired or revoked sessions return to this sign-in flow rather than allowing unlock.
- Session expiry, reset/revocation in another tab/device, and stale cached access.
- 15-minute idle auto-lock and 12-hour absolute session expiry; lock preserves identity for password-only unlock, while absolute expiry returns to full sign-in.
- Workspace membership mismatch and attempted cross-workspace access.
- Workspace OWNER member management succeeds only within the owner's workspace; cross-workspace changes and platform ADMIN self-assignment are denied.
- Removing or suspending the last active workspace OWNER is denied until another eligible OWNER is active; platform ADMIN recovery/transfer is audited and notified.
- Rate limiting, retry, duplicate submission, timeout, offline sign-in/unlock denial, and connectivity loss during credential verification.
- Connectivity loss during an existing unlocked session without forced logout, plus session expiry while offline.
- User switch/workspace switch clearing sensitive content and state.
- Last workspace OWNER recovery through an authorized platform ADMIN; platform ADMIN recovery through verified support with second-person approval, notification, and audit.
- Admin-initiated password reset without admin access to the password; audited and notified access transfer, including workspace OWNER changes to workspace-level transfer permissions.

No scenario is complete until its trusted behavior and its user-visible outcome agree.
