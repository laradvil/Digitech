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
3. Implement and verify the mock and offline backends against those contracts.
4. Define and implement the Firebase adapter/trusted-operation boundary against the same contracts, or explicitly decide that production Firebase implementation is a later gated deliverable while still freezing its contract now.
5. Freeze backend behavior and contract.
6. Only then implement the frontend authentication flows and integrate them with the frozen backend boundary.

“Backend” in this plan means the trusted domain/data boundary and its providers. The repository currently has Angular and mock data-access libraries, not a standalone application server. Do not add a new server stack without an explicit architecture decision.

## Scope

### Included

- Identity, sign-in identifier, credential enrollment/verification, account activation and recovery.
- PIN purpose: fast POS sign-in and same-user session unlock, with explicit limits on treating PIN re-entry as MFA.
- User lifecycle, workspace membership resolution, active workspace context, session creation/refresh/revocation, lock and sign-out semantics.
- Roles and grants only to the extent needed to authenticate and safely authorize the identity/access foundation.
- Trusted authorization checks, audit events, rate limiting, anti-enumeration, and admin recovery.
- Mock and offline provider behavior plus a provider-neutral contract that a Firebase implementation can satisfy.
- Auth UI states, accessibility, localization, session transitions, and integration with routes after backend freeze.

### Excluded until later approved phases

- Catalog, orders, payment processing, inventory, reports, dashboard, and other business workflows, except for small contract fixtures needed to prove authorization boundaries.
- Visual redesign of unrelated console screens.
- Production rollout, migration of existing accounts, or live Firebase project configuration unless separately authorized.

## Backend-first checklist

### A. Policy and threat model

- [ ] Define actors and trust boundaries: platform ADMIN, workspace OWNER, workspace user, unauthenticated user, trusted backend/function, and terminal/device.
- [ ] Decide whether identifier + PIN is the production primary sign-in credential, a workstation unlock credential, or both in separate modes.
- [ ] Define the difference between authentication, workspace membership, authorization, session lock, and sign-out.
- [ ] Define shared-device assumptions, attacker capabilities, shoulder-surfing risk, device loss, browser storage compromise, and acceptable recovery paths.
- [ ] Set account and session lifecycle states and legal transitions, including pending activation, active, suspended, revoked, disabled, and deleted/retained identities.
- [ ] Define anti-enumeration responses, rate limits, lockout/cooldown policy, escalation, and safe recovery from lockout.
- [ ] Define privilege recovery if the only workspace OWNER or platform ADMIN is unavailable; specify emergency access, approval, notification, and audit controls.
- [ ] Decide whether MFA/step-up is required for platform ADMIN, role/grant edits, owner changes, and other privileged operations.
- [ ] Define session idle and absolute expiry, PIN reauthentication, cross-tab/device revocation, refresh, and behavior after reload/offline periods.
- [ ] Decide workspace onboarding, invitation delivery, activation proof, expiry, reissue/revocation, and initial OWNER readiness semantics.
- [ ] Approve terminology and security invariants in the auth contract before adapter implementation.

### B. Provider-neutral domain and API contracts

- [ ] Define Zod schemas and inferred types for identity references, account status, workspace membership, credentials metadata, session state, authentication challenges/results, lock/unlock, activation, recovery, revocation, and audit events.
- [ ] Ensure no raw PIN, activation code, bearer token, Firebase SDK object, or provider-specific claim appears in persisted domain models or public repository results.
- [ ] Define repository operations with validated inputs/results and typed failures; establish idempotency and concurrency behavior for enrollment, activation, recovery, membership changes, and session revocation.
- [ ] Define trusted actor resolution: actor identity comes from a verified session/token at a trusted boundary, never from caller-supplied user ID or role.
- [ ] Define workspace resolution and membership checks on every protected operation; active workspace is context, not authority.
- [ ] Define authorization contracts and deny-by-default behavior. Keep platform-wide privileges separate from selected-workspace permissions.
- [ ] Define audit coverage, immutable actor/time/workspace attribution, sensitive-data redaction, retention, and trusted write ownership.
- [ ] Define pagination/query contracts that can be enforced by Firestore rules or trusted functions without leaking cross-workspace data.
- [ ] Define clock ownership, expiry semantics, time-skew tolerance, and server-generated timestamps.
- [ ] Define repository conformance scenarios covering unauthorized, stale, duplicate, expired, revoked, cross-workspace, and concurrent requests.

### C. Mock and offline backends

- [ ] Implement mock auth behind the provider-neutral contracts; isolate seeded/test credentials from production builds and production data paths.
- [ ] Define offline identity behavior explicitly: what can be read or unlocked offline, which actions are blocked, how local credentials are protected, and when online verification is mandatory.
- [ ] If offline sign-in is supported, bind offline proof to a device/session with bounded validity and revocation limitations; do not treat a local PIN hash as a remotely trusted identity assertion.
- [ ] Define secure local persistence, encryption/key ownership, cache clearing on sign-out or user switch, and behavior on shared/unmanaged devices.
- [ ] Define synchronization conflicts for account status, workspace membership, grants, and revocation; fail closed for privileged or sensitive operations when authorization cannot be refreshed.
- [ ] Test mock and offline implementations against the same contract suite, including duplicate requests and network loss at each transition.

### D. Firebase adapter and trusted operations

- [ ] Choose and document Firebase Auth integration: native provider credentials, identity platform/custom auth, or another approved identity service. Do not directly send a low-entropy PIN to Firebase as if it were a strong password.
- [ ] Define trusted PIN verification, abuse/rate controls, token issuance, account linking, credential reset, and session revocation. Never verify PIN security solely in Angular or store a client-readable PIN verifier in Firestore.
- [ ] Define Firestore identity/profile/membership layout and workspace data path strategy; keep roles/grants server-controlled.
- [ ] Define rules for every protected read/write and verify queries include tenant/assignment constraints. Firestore rules do not filter unauthorized documents from a query.
- [ ] Define which operations must go through callable/HTTP Cloud Functions or another trusted service, especially privileged membership/grant changes, activation/recovery, audit writes, and atomic state transitions.
- [ ] Define Cloud Function/Admin SDK authorization because Admin SDK operations bypass Firestore Security Rules.
- [ ] Define custom claims versus Firestore authorization data, freshness/revocation behavior, and limits on token-embedded role/grant state.
- [ ] Add emulator-backed rules and trusted-operation tests before connecting the frontend to Firebase.
- [ ] Define observability, alerting, secrets management, abuse monitoring, backup/retention, and environment separation.
- [ ] If production Firebase code is deferred, freeze the provider contract, rules matrix, and trust-boundary design now; record the deferral as an explicit exit decision rather than claiming Firebase is complete.

### E. Backend freeze gate

- [ ] All domain schemas, repository operations, error semantics, trust boundaries, and invariants are reviewed and stable.
- [ ] Mock and offline adapters meet the approved conformance scenarios.
- [ ] Firebase adapter or its approved deferred specification meets the same contract and has an explicit trusted enforcement design.
- [ ] No caller-controlled identity, tenant, role, grant, PIN verifier, or audit event can bypass trusted checks.
- [ ] Backend errors provide stable, safe UI outcomes without leaking account existence or secret material.
- [ ] Project owner reviews and freezes the backend contract. Frontend implementation remains blocked until this item is checked.

## Frontend checklist — blocked until backend freeze

- [ ] Translate the approved backend state machine into route transitions and UI state diagrams before changing screens.
- [ ] Define public sign-in, activation, recovery, lock/unlock, session-expired, suspended/revoked, offline, rate-limited, and unavailable-service screens.
- [ ] Keep identifier and PIN flows clear about whether they authenticate a person or unlock a locally/session-bound terminal.
- [ ] Never infer successful authentication, membership, active workspace, or permission from local storage or UI state.
- [ ] Integrate only through provider-neutral auth/session/access contracts; no Firebase SDK in feature components.
- [ ] Handle duplicate submit, slow response, timeout, retry, cancellation, stale forms, and navigation interruption without accidental duplicate state transitions.
- [ ] Ensure sign-out and account switching cannot leave a signed-out user on a protected terminal screen or discard data without an explicit decision.
- [ ] On lock, hide protected content and stop sensitive background refreshes; on unlock, revalidate session and permissions before restoring content.
- [ ] On user/workspace change, clear protected cached state and overlays before displaying the next context.
- [ ] Meet accessibility, keyboard, screen-reader, localization, reduced-motion, responsive, and loose/compact density requirements from the project contract.
- [ ] Verify all UI states against contract-level scenarios, including stale/revoked sessions and offline denial.

## Exit criteria

Phase 00 is complete only when all backend and frontend checklist items are reviewed, the backend contract is frozen before frontend integration, mock/offline behavior conforms, Firebase is either implemented against the contract or explicitly deferred with an approved specification, and the project owner approves the end-to-end Auth flow. Required local build/lint/test checks and developer confirmation follow the repository contract before checklist completion is recorded.

## Open decisions to resolve in order

1. Is PIN the only production sign-in secret, or a quick terminal credential backed by a stronger account credential/device enrollment?
2. Is offline sign-in required? If yes, which operations are permitted offline and for how long?
3. What identity provider or Firebase Auth mode is acceptable for account lifecycle and PIN verification?
4. What is the recovery path for platform ADMIN and the last workspace OWNER?
5. Which actions require MFA/step-up, and what is the policy for shared or unmanaged terminals?
6. Is production Firebase adapter implementation part of Phase 00, or is the adapter contract/design the gate and production integration a later phase?

Do not begin frontend implementation while these decisions affect backend semantics. Record accepted decisions in the contract before checking off dependent items.
