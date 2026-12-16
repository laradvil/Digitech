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
- Validate every external input at the boundary. Return typed, bounded errors that do not disclose whether an account exists or which secret was wrong.
- Enforce rate limits and replay protection at a trusted service/provider boundary. Browser timers and client storage are not security controls.
- Never persist raw PINs, activation codes, bearer tokens, or a verifier that allows a database reader to cheaply enumerate a six-digit PIN space.
- Treat activation, credential reset, recovery, suspension, membership revocation, grant changes, and session invalidation as audited state transitions.
- Make transitions idempotent or reject duplicate/replayed attempts safely. Recheck actor authority and current state at commit time.
- Audit events are trusted writes with immutable actor, workspace, operation, target, and server time; redact credentials and secrets.
- On auth, membership, status, or grant revocation, protected operations fail immediately at the trusted boundary even if a client has stale UI or cached data.

### Provider contract

Mock, offline, and Firebase adapters implement identical domain operations and typed outcomes. Provider-specific models stay inside adapters. Adapter conformance includes invalid credentials, rate limiting, expired/reused activation proof, suspended/revoked users, session expiry, stale workspace context, cross-tenant access, retries, duplicate requests, and network interruption.

The mock adapter is for local development and contract verification. Offline support must be explicitly specified and bounded; cached state cannot authorize high-risk mutations when current server authorization is unavailable. Firebase integration requires:

- A chosen Firebase Auth integration and trusted PIN/account verification strategy.
- Firestore and Storage rules plus trusted-operation checks, tested in the Emulator Suite.
- Query constraints that match rules; rules do not filter query results.
- Explicit authorization inside Admin SDK/Cloud Function operations because Admin SDK calls bypass Firestore Security Rules.
- Server-controlled roles, grants, membership, and audit records; no client self-assignment.

### Boundary operations to specify

Before implementation, define stable input/output/error schemas for:

- Sign in and identity/session establishment.
- PIN enrollment/change and same-user step-up/unlock.
- Activation invitation consumption and credential setup.
- Credential recovery/reset and activation proof reissue/revocation.
- Session read/refresh/revoke, sign-out, and revocation propagation.
- Account status and workspace membership changes.
- Active workspace resolution and permission evaluation.
- Audited role/grant or administrator operations needed by Auth.

Concrete method signatures belong in shared domain/data-access contracts after policy decisions settle.

## Frontend contract

### Responsibility

The frontend presents authentication and session transitions, collects credentials, calls provider-neutral operations, and renders safe outcomes. It does not establish identity or authoritatively grant access.

### Invariants

- Use Auth/session/access contracts; feature UI must not depend on Firebase SDK types or provider-specific claims.
- Treat local storage, route state, hidden controls, cached grants, and client timers as convenience/UI state only.
- Render protected routes and data only after the backend confirms a valid identity, active membership/workspace, and required access.
- A lock hides sensitive content and pauses sensitive refresh. Unlock revalidates identity/session and access before restoring protected content.
- Sign-out and account switching must clear protected state and only commit after any required discard confirmation. Cancellation must leave the prior authenticated/locked state coherent.
- On workspace/user switch, clear sensitive caches, overlays, in-flight view state and query results before loading the next context.
- Handle loading, validation, denied, unavailable, timeout, retry, offline, rate-limited, expired, revoked and duplicate-submit states explicitly.
- Use generic authentication failures where detailed reasons would enable account enumeration; provide useful recovery guidance without revealing account existence.
- Keep PIN input accessible and resistant to accidental disclosure; do not log, persist, analytics-track, or include secrets in URLs or error reports.
- Follow project Angular, Material, Tailwind, accessibility, localization, responsive and reduced-motion requirements.

### Integration boundary and sequencing

Frontend implementation begins only after the backend freeze gate in [`PLAN.md`](./PLAN.md) is approved. The frontend may then consume stable domain operations and typed outcomes. UI tests verify mapping and transitions; backend contract and security tests remain responsible for trust-boundary enforcement.

## Shared acceptance scenarios

Both sides must agree on expected behavior for:

- Correct and incorrect credentials without account enumeration.
- Pending activation, expired/reused proof, reset, suspension and reactivation.
- Lock/unlock by the same user; explicit sign-out and account switching.
- Session expiry, reset/revocation in another tab/device, and stale cached access.
- Workspace membership mismatch and attempted cross-workspace access.
- Rate limiting, retry, duplicate submission, timeout, and offline service behavior.
- User switch/workspace switch clearing sensitive content and state.
- Privileged recovery and last-owner scenarios.

No scenario is complete until its trusted behavior and its user-visible outcome agree.
