# Phase 00 — Authentication and Identity Foundation

**Status:** Active planning phase; implementation has not started under this roadmap.  
**Audience:** Project owner and contributors designing the refactor.  
**Goal:** Establish a trustworthy, provider-neutral authentication and authorization foundation before changing any user-facing flow.  
**Contract:** [`CONTRACT.md`](./CONTRACT.md)

## Phase gate

Phase 00 is the sole active phase. No feature flow outside authentication, account lifecycle, session, identity, workspace membership, or the minimum authorization foundation may be implemented until this plan is complete and the project owner approves the exit review.

Work inside this phase is backend-first:

1. Agree the security and identity policy.
2. Define provider-neutral domain and repository contracts.
3. Implement and verify the mock backend and its contract scenarios; credential authentication remains online-only.
4. Define and implement the Firebase adapter/trusted-operation boundary against the same contracts.
5. Freeze backend behavior and contract.
6. Only then implement the frontend authentication flows and integrate them with the frozen backend boundary.

“Backend” in this plan means the trusted domain/data boundary and its providers. The repository currently has Angular and mock data-access libraries, not a standalone application server. Do not add a new server stack without an explicit architecture decision.

## Scope

### Included

- Identity, email sign-in, password enrollment/verification, account activation and recovery.
- User lifecycle, workspace membership resolution, active workspace context, session creation/refresh/revocation, lock and sign-out semantics.
- Roles and grants only to the extent needed to authenticate and safely authorize the identity/access foundation.
- Trusted authorization checks, audit events, rate limiting, anti-enumeration, and admin recovery.
- Mock provider behavior and a provider-neutral contract that Firebase can satisfy. Credential-based sign-in and unlock require online verification. Broader offline-specific treatment is deferred to future approved planning.
- Auth UI states, accessibility, localization, session transitions, and integration with routes after backend freeze.

### Excluded until later approved phases

- Catalog, orders, payment processing, inventory, reports, dashboard, and other business workflows, except for small contract fixtures needed to prove authorization boundaries.
- Visual redesign of unrelated console screens.
- Production rollout, migration of existing accounts, and production Firebase project configuration. A dedicated non-production Firebase/Identity Platform project for end-to-end TOTP verification is included.

## Backend-first checklist

### A. Policy and threat model

- [x] Define actors and trust boundaries: platform ADMIN, workspace OWNER, workspace user, unauthenticated user, trusted backend/function, and terminal/device.
- [x] Set email + password as the account authentication model. Use Firebase Auth's native password policy with a six-character minimum and no additional character-class requirements. Require current-password reauthentication only for credential changes; do not add reauthentication prompts for other actions in this phase. Define password change/reset and protections against credential stuffing and account enumeration; do not add a separate client-only password policy.
- [x] Define the difference between authentication, workspace membership, authorization, session lock, and sign-out. Locking preserves the current user's authenticated identity and email context; sign-out clears it.
- [x] Define shared-device assumptions, attacker capabilities, credential exposure, device loss, browser storage compromise, and acceptable recovery paths.
- [x] Set account and session lifecycle states and legal transitions, including pending activation, active, suspended, revoked, disabled, and deleted/retained identities.
- [x] Define anti-enumeration responses, rate limits, lockout/cooldown policy, escalation, and safe recovery from lockout.
- [x] Define privileged recovery: an authorized platform ADMIN may initiate Firebase password-reset email and transfer workspace access, but cannot view or directly set a user's password. Record and notify on resets and access transfers. A workspace OWNER may adjust workspace-level transfer permissions. Prevent removing or suspending the last active workspace OWNER until another eligible OWNER is active. Recover an unavailable platform ADMIN through verified support recovery with second-person approval, notification, and audit.
- [x] Require TOTP MFA for platform ADMIN sign-in through Firebase Authentication with Identity Platform. Complete second-factor enrollment before granting platform ADMIN access; no additional step-up prompts for admin writes are in scope for this phase.
- [x] Auto-lock shared POS sessions after 15 minutes of inactivity and require full email + password sign-in after 12 hours maximum session age. Reauthentication for credential changes uses the current password only. Define cross-tab/device revocation, refresh, and behavior after reload/offline periods. A locked user unlocks with only their current password, verified through the trusted identity provider; no email re-entry or separate PIN is part of unlock. Unlock succeeds only while the existing session and access remain valid. Expired or revoked sessions return to email + password sign-in.
- [x] Use invite-only onboarding with no public self-sign-up: create the first platform ADMIN through a one-time restricted trusted bootstrap by the project operator; verify email and require password setup plus TOTP enrollment before granting access, then disable bootstrap. Platform ADMIN invites the initial workspace OWNER; workspace OWNER invites workspace members. Invitees verify their email and set a password before activation. Invitation links are one-time, bound to the invited email, and expire after 7 days; the inviter may revoke or reissue them, with trusted audit and notification. Keep a new workspace pending and unusable until its initial OWNER verifies email, sets a password, and completes activation.
- [x] Approve terminology and security invariants in the auth contract before adapter implementation.

### B. Provider-neutral domain and API contracts

- [x] Define Zod schemas and inferred types for identity references, account status, workspace membership, credential metadata, session state, authentication challenges/results, lock/unlock with current-user password verification, activation, recovery, revocation, and audit events.
- [x] Ensure no raw password, activation code, bearer token, Firebase SDK object, or provider-specific claim appears in persisted domain models or public repository results.
- [x] Define repository operations with validated inputs/results and typed failures; establish idempotency and concurrency behavior for enrollment, activation, recovery, membership changes, and session revocation.
- [x] Define trusted actor resolution: actor identity comes from a verified session/token at a trusted boundary, never from caller-supplied user ID or role.
- [x] Define workspace resolution and membership checks on every protected operation; active workspace is context, not authority.
- [x] Define authorization contracts and deny-by-default behavior. Platform ADMIN has broad platform-wide administrative write authority in this phase; audit every admin write. Workspace OWNER may invite, suspend/revoke members, and assign workspace roles/grants only within owned workspaces; they cannot grant platform ADMIN or affect another workspace. Keep platform-wide privileges separate from selected-workspace permissions.
- [x] Define audit coverage, immutable actor/time/workspace attribution, sensitive-data redaction, retention, and trusted write ownership.
- [x] Define pagination/query contracts that can be enforced by Firestore rules or trusted functions without leaking cross-workspace data.
- [x] Define clock ownership, expiry semantics, time-skew tolerance, and server-generated timestamps.
- [x] Define repository conformance scenarios covering unauthorized, stale, duplicate, expired, revoked, cross-workspace, and concurrent requests.

### C. Mock and connectivity-loss behavior

- [x] Implement mock auth behind the provider-neutral contracts using fake seeded email/password credentials to simulate Firebase Auth sign-in and current-user unlock, plus a mock TOTP challenge for platform ADMIN; never use real account credentials or production factors and isolate fixtures from production builds and data paths.
- [x] In production, require online Firebase Auth verification for every credential-based authentication, including sign-in and locked-session unlock. Local verification is allowed only in the isolated mock adapter with fake seeded credentials; do not add an offline production credential verifier or fallback.
- [x] On production connectivity loss, retain an already-authenticated session until its normal expiry; do not force logout or lock solely because the connection is lost. Block fresh sign-in and unlock while offline. Defer broader offline-specific behavior to future approved planning.
- [x] Ensure operations requiring a trusted online authorization check cannot proceed while that check is unavailable; do not imply success from cached UI state.
- [x] Test mock credential flows and connectivity-loss outcomes against the same contract scenarios, including wrong credentials, duplicate requests, and network loss during authentication.

### D. Firebase adapter and trusted operations

- [x] Specify Firebase Authentication's native email/password provider for account sign-in, password verification, and reset; keep session, membership, and authorization enforcement behind the approved trusted Firebase boundary.
- [x] Configure Firebase Authentication with Identity Platform TOTP MFA and require it for every platform ADMIN sign-in; prevent platform ADMIN access until second-factor enrollment is complete.
- [x] Configure a dedicated non-production Firebase/Identity Platform project for end-to-end platform ADMIN TOTP enrollment and sign-in verification; keep production rollout/configuration separate.
- [x] Define trusted password verification, abuse/rate controls, token issuance, account linking, password reset, and session revocation. Never verify passwords solely in Angular or store plaintext passwords or client-readable password verifiers in Firestore.
- [x] Define Firestore identity/profile/membership layout and workspace data path strategy; keep roles/grants server-controlled.
- [x] Define rules for every protected read/write and verify queries include tenant/assignment constraints. Firestore rules do not filter unauthorized documents from a query.
- [x] Define which operations must go through callable/HTTP Cloud Functions or another trusted service, especially privileged membership/grant changes, activation/recovery, audit writes, and atomic state transitions.
- [x] Implement the first platform ADMIN bootstrap as a one-time restricted trusted operation; require verified email, password setup, and TOTP enrollment before granting admin access, then disable the bootstrap path. No public route may create a platform ADMIN.
- [x] Define Cloud Function/Admin SDK authorization because Admin SDK operations bypass Firestore Security Rules.
- [x] Define custom claims versus Firestore authorization data, freshness/revocation behavior, and limits on token-embedded role/grant state.
- [x] Add emulator-backed rules and trusted-operation tests before connecting the frontend to Firebase. Verify TOTP end to end against the dedicated non-production Identity Platform project.
- [x] Define observability, alerting, secrets management, abuse monitoring, backup/retention, and environment separation.
- [x] Verify the Firebase adapter, rules matrix, MFA policy, and trusted-operation boundary against the approved contracts.

### E. Backend freeze gate

- [x] All domain schemas, repository operations, error semantics, trust boundaries, and invariants are reviewed and stable.
- [x] The mock adapter and online-only credential authentication meet the approved conformance scenarios, including connectivity-loss behavior.
- [x] Firebase adapter, security rules, MFA configuration, and trusted operations meet the same contract with verified enforcement; platform ADMIN TOTP is verified end to end against the dedicated non-production project.
- [x] No caller-controlled identity, tenant, role, grant, credential proof, or audit event can bypass trusted checks.
- [x] Backend errors provide stable, safe UI outcomes without leaking account existence or secret material.
- [x] Project owner reviews and freezes the backend contract. Frontend implementation remains blocked until this item is checked.

## Frontend checklist — blocked until backend freeze

- [x] Translate the approved backend state machine into route transitions and UI state diagrams before changing screens. (Commit `f883bc7`: `FRONTEND-STATE-MACHINE.md`, Round 2 `APPROVED`, merged to `main` on 2026-12-20.)
- [x] Define public sign-in, platform ADMIN TOTP challenge/enrollment/recovery, activation, recovery, lock/unlock, session-expired, suspended/revoked, offline, rate-limited, and unavailable-service screens. (Commit `fac2eda`: `FRONTEND-SCREENS.md`, Round 3 `APPROVED`, merged to `main` on 2026-12-20.)
- [x] Make email and password the account sign-in flow. (Commit `d6a3c0d`: sign-in page, entry guard, auth routes, session store, role guards, 36 passing tests, Round 2 `APPROVED`, merged to `main` on 2026-12-20.) Locking hides protected content while retaining the current user's identity/email and session context. Unlock prompts only for that user's password; it does not ask for email or clear the current identity. Verify the password at the trusted identity provider and recheck session validity and access before restoring protected content.
- [x] Never infer successful authentication, membership, active workspace, or permission from local storage or UI state. (F1 audit; merge confirmed 2026-12-24.)
- [x] Integrate only through provider-neutral auth/session/access contracts; no Firebase SDK in feature components. (F1 audit; merge confirmed 2026-12-24.)
- [x] Handle duplicate submit, slow response, timeout, retry, cancellation, stale forms, and navigation interruption without accidental duplicate state transitions. (F2 audit; merge confirmed 2026-12-24.)
- [x] Ensure sign-out clears the current identity/email context and cannot leave a signed-out user on a protected terminal screen; account switching cannot discard data without an explicit decision. (F3 audit; merge confirmed 2026-12-24.)
- [x] Auto-lock after 15 minutes idle; hide protected content and stop sensitive background refreshes while preserving current identity/email and session context. On unlock, accept only the current user's password and verify it online through the trusted identity provider, then revalidate the existing session and permissions before restoring content. Offline unlock is unavailable. After 12 hours or on expiry/revocation, return to email + password sign-in. (Commit `a3b8e8c`: lock/unlock overlay with idle auto-lock timer, Round 2 `APPROVED`, merged to `main` on 2026-12-20.)
- [x] On user/workspace change, clear protected cached state and overlays before displaying the next context. (F2 audit; merge confirmed 2026-12-24.)
- [x] Meet accessibility, keyboard, screen-reader, localization, reduced-motion, responsive, and loose/compact density requirements from the project contract. (F4 audit; merge confirmed 2026-12-24.)
- [x] Verify all UI states against contract-level scenarios, including wrong unlock password, identity/email retention while locked, logout clearing identity, stale/revoked sessions, and offline sign-in/unlock denial. (F5 audit; merge confirmed 2026-12-24.)

## Exit criteria

Phase 00 is complete only when all backend and frontend checklist items are reviewed, the backend contract is frozen before frontend integration, mock behavior and online-only credential authentication conform, the Firebase adapter, TOTP MFA, security rules, and trusted operations are implemented and verified against the contract, TOTP is verified end to end in the dedicated non-production project, and the project owner approves the end-to-end Auth flow. Broader offline-specific treatment, production rollout/configuration, and account migration are outside this phase. Required local build/lint/test checks and developer confirmation follow the repository contract before checklist completion is recorded.

## Decision status

The product-level decisions for this phase are recorded in [`CONTRACT.md`](./CONTRACT.md). Remaining implementation and security details must be resolved through the backend checklist and backend freeze gate before frontend implementation begins.
