# Phase 00 — Frontend Auth State Machine

**Status:** Draft for review (Phase 00, Frontend checklist item 1)
**Contract:** [`CONTRACT.md`](./CONTRACT.md)
**Policy:** [`POLICY.md`](./POLICY.md)
**Plan:** [`PLAN.md`](./PLAN.md)

**Audience:** Console frontend implementers and the Reviewer. This document translates the frozen backend state machine into route transitions and UI states before any screen changes. It defines no visual design, no component structure, and no new behavior; every state, transition, and outcome below traces to a frozen source listed in Section 1.

**What this document is not:** it is not an implementation of any Section F item beyond item 1, not a claim that any auth screen exists, and not a PLAN.md tick. Section F ticks happen only after the developer merges the implementing branch to `main`.

---

## 1. Source Register

Every mapping in this document derives from exactly these frozen sources. If a later change contradicts one of them, this document must be re-reviewed before frontend work proceeds.

| Source | Used for |
| --- | --- |
| `POLICY.md` §5.1–§5.3 | Account, workspace-onboarding, and session lifecycle states and legal transitions |
| `POLICY.md` §6 | Anti-enumeration outcomes, rate limits, cooldowns, unlock escalation |
| `POLICY.md` §8 | Platform `ADMIN` TOTP MFA policy |
| `POLICY.md` §9 | Idle auto-lock, 12-hour absolute expiry, unlock rules, reload and offline behavior |
| `POLICY.md` §10 | Invite-only onboarding and first-`ADMIN` bootstrap |
| [`CONTRACT.md`](./CONTRACT.md) frontend contract | Frontend responsibility and invariants (identity retention while locked, online-only unlock, sign-out semantics, state handling) |
| [`CONTRACT.md`](./CONTRACT.md) shared acceptance scenarios | User-visible outcomes that must agree with trusted behavior |
| [`CONFORMANCE.md`](./CONFORMANCE.md) `AUTH-*`, `SESS-*`, `AUTHZ-*`, `ONB-*`, `REC-*`, `CONC-*`, `NET-*` | Scenario IDs backing each mapping below |
| `libs/console/domain/src/lib/schemas/auth-session.ts` | `AUTH_SESSION_STATUSES`, `AUTH_ERROR_CODES`, `AUTH_SESSION_IDLE_LOCK_MINUTES` (15), `AUTH_SESSION_MAX_AGE_HOURS` (12), and the discriminated `AuthSessionState`; result outcomes for sign-in (`AUTHENTICATED` / `MFA_PENDING` / `FAILED`), TOTP challenge (`AUTHENTICATED` / `FAILED`), and unlock (`UNLOCKED` / `FAILED`) |
| `libs/console/domain/src/lib/schemas/auth-identity.ts` | `ACCOUNT_STATUSES`, `WORKSPACE_ONBOARDING_STATUSES`, `MEMBERSHIP_STATUSES`, `WORKSPACE_ROLES` (`CASHIER`, `OWNER`), `TOTP_ENROLLMENT_STATUSES` (`NOT_ENROLLED`, `ENROLLED`) |
| `libs/console/domain/src/lib/schemas/auth-credential.ts`, `auth-invitation.ts`, `auth-recovery.ts`, `auth-operation.ts`, `auth-audit.ts`, `auth-query.ts` | Operation input/result schemas and constants (7-day invitation TTL, activation-proof rules) |
| `libs/console/data-access/src/lib/repos/phase00-auth.repo.ts` | The provider-neutral operation set the frontend may call; no Firebase SDK type appears in it |
| [`FIREBASE-ARCHITECTURE.md`](./FIREBASE-ARCHITECTURE.md) | Trusted-boundary context behind the provider-neutral operations, and §6 audit retention/redaction referenced by the `DELETED` account-status mapping |

Terminology rule: "session state" always means an `AuthSessionState` status; "account status" always means an `AccountStatus`. The two are never conflated, matching `POLICY.md` §3.

---

## 2. Route Model

The frontend exposes public auth routes and protected console routes. Session state decides which route class is reachable; the backend decides authority, never the route itself (`CONTRACT.md` frontend invariants; `AUTHZ-01`, `AUTHZ-02`).

| Route (working name) | Session states that may occupy it | Backing operation(s) |
| --- | --- | --- |
| `sign-in` | `UNAUTHENTICATED`, `EXPIRED`, `REVOKED` (arriving users) | `signIn`, `requestPasswordReset` |
| `admin-mfa` | `MFA_PENDING` | `enrollTotp`, `verifyTotpChallenge` |
| `activation` | `UNAUTHENTICATED` (invitation holder) | `consumeInvitation` |
| `bootstrap` | `UNAUTHENTICATED` (operator one-time path) | `bootstrapFirstAdmin` |
| `password-reset` | `UNAUTHENTICATED` (reset-email landing) | `changePassword` (with current-password reauthentication only where the flow is a credential change) |
| Protected console routes | `ACTIVE` only | All workspace-scoped operations |
| Lock overlay over the current protected route | `LOCKED` only | `unlockPassword`, `signOut` |

Design mappings introduced here (flagged because the sources do not name routes): lock is an **overlay state, not a navigation**, so the terminal keeps its route and workspace context while protected content is hidden (`POLICY.md` §5.3 `LOCKED` meaning; `SESS-01`). Session-expired, revoked, and signed-out users navigate to `sign-in`. Expiry and revocation are decided at the trusted boundary: the backend expires or invalidates the session, and the client receives the `EXPIRED` / `REVOKED` session state only as the transient outcome of `readSession`, `refreshSession`, or a failed protected operation (`AUTH_SESSION_STATUSES` in `auth-session.ts`), surfaces it as the `SESSION_EXPIRED` / `SESSION_REVOKED` failure code, and then navigates to `sign-in`, holding no durable state beyond that outcome (`SESS-04`, `SESS-05`, `SESS-06`).

Route guards render, never authorize: a guarded route may pre-render only after the backend confirms a valid identity, active membership/workspace, and required access (`CONTRACT.md` frontend invariants). `MFA_PENDING` grants access to nothing but `admin-mfa` (`AUTHZ-01`, `POLICY.md` §8).

---

## 3. Account Status to Sign-In Outcome

Account status is identity-global; the trusted boundary never discloses it (`POLICY.md` §6). The frontend therefore renders one generic outcome per failure code, regardless of which account status or credential defect produced it.

| Account status (`auth-identity.ts`) | Sign-in eligibility (`POLICY.md` §5.1) | Client-visible outcome |
| --- | --- | --- |
| `PENDING_ACTIVATION` | Cannot sign in | Generic `INVALID_CREDENTIALS` (`AUTH-02`) |
| `ACTIVE` | May sign in if workspace/platform access is valid | `AUTHENTICATED` session, or `MFA_PENDING` when the actor is platform `ADMIN` (`AUTH-01`, `AUTH-04`) |
| `SUSPENDED` / `DISABLED` / `REVOKED` | Cannot sign in or unlock | Generic `INVALID_CREDENTIALS` (`AUTH-02`); existing sessions fail on next trusted check (`SESS-05`) |
| `DELETED` | Terminal; no transitions out | Same generic outcome; audit retains the immutable reference (`POLICY.md` §5.1 `DELETED` row; `FIREBASE-ARCHITECTURE.md` §6) |

The failure surface is exactly `AUTH_ERROR_CODES` from `auth-session.ts`: `INVALID_CREDENTIALS`, `RATE_LIMITED`, `SERVICE_UNAVAILABLE`, `INVALID_OR_EXPIRED_PROOF`, `SESSION_EXPIRED`, `SESSION_REVOKED`. The schema comment forbids existence-disclosing codes such as account-not-found, and the frontend must not synthesize any (`POLICY.md` §6; `AUTH-02`).

---

## 4. Session State Machine

`AUTH_SESSION_STATUSES` (`auth-session.ts`, after `POLICY.md` §5.3) is the exhaustive client state set. Each row names its trigger, the operation involved, and the scenario proving it.

| From | Trigger | Operation | To | Scenario |
| --- | --- | --- | --- | --- |
| `UNAUTHENTICATED` | Valid email + password, non-`ADMIN` actor | `signIn` → outcome `AUTHENTICATED` | `ACTIVE` | `AUTH-01` |
| `UNAUTHENTICATED` | Valid email + password, `ADMIN` actor | `signIn` → outcome `MFA_PENDING` | `MFA_PENDING` | `AUTH-04` |
| `UNAUTHENTICATED` | Invalid credentials, unknown email, or blocked account | `signIn` → outcome `FAILED` | `UNAUTHENTICATED` | `AUTH-02` |
| `UNAUTHENTICATED` | 5 failed attempts in the 15-minute window | `signIn` → `RATE_LIMITED` with cooldown | `UNAUTHENTICATED` | `AUTH-03` |
| `UNAUTHENTICATED` | Offline sign-in attempt | `SERVICE_UNAVAILABLE` | `UNAUTHENTICATED` | `NET-01` |
| `UNAUTHENTICATED` | Invitation consumed with matching bound email and password setup | `consumeInvitation` | `ACTIVE` | `ONB-02` |
| `UNAUTHENTICATED` | Expired, reused, revoked, or wrong-email invitation | `consumeInvitation` → `INVALID_OR_EXPIRED_PROOF` | `UNAUTHENTICATED` | `ONB-03` |
| `UNAUTHENTICATED` | First-`ADMIN` bootstrap succeeds once | `bootstrapFirstAdmin` | `ACTIVE` (after TOTP enrollment) | `ONB-01` |
| `MFA_PENDING` | Valid TOTP code | `verifyTotpChallenge` → outcome `AUTHENTICATED` | `ACTIVE` | `AUTH-04`/`AUTH-05` |
| `MFA_PENDING` | Wrong TOTP code | `verifyTotpChallenge` → outcome `FAILED` (no session payload) | `MFA_PENDING` retained | `AUTH-05` |
| `MFA_PENDING` | 5 failed TOTP attempts, cancel, or expiry | challenge terminated; sign-in cooldown | `UNAUTHENTICATED` | `AUTH-05`, `POLICY.md` §6 |
| `MFA_PENDING` | Enrollment not completed | no transition to `ACTIVE` | `MFA_PENDING` retained | `AUTH-06`, `POLICY.md` §8 |
| `ACTIVE` | 15 minutes idle (`AUTH_SESSION_IDLE_LOCK_MINUTES`) or manual lock | `lockSession` | `LOCKED` | `SESS-01` |
| `ACTIVE` | 12 hours session age (`AUTH_SESSION_MAX_AGE_HOURS`) | boundary expiry | `EXPIRED` surfaced as `SESSION_EXPIRED` | `SESS-04` |
| `ACTIVE` | Remote revocation, reset, suspension, membership loss | next trusted check | `REVOKED` surfaced as `SESSION_REVOKED` / `FORBIDDEN` | `SESS-05` |
| `ACTIVE` | Explicit sign-out | `signOut` | `UNAUTHENTICATED` | `SESS-06` |
| `ACTIVE` | Connectivity loss | none; session retained | `ACTIVE` retained; live-check operations fail `SERVICE_UNAVAILABLE` | `NET-02` |
| `LOCKED` | Correct current password, online, session under 12 hours, access valid | `unlockPassword` → outcome `UNLOCKED` | `ACTIVE` | `SESS-02` |
| `LOCKED` | Wrong password | `unlockPassword` → outcome `FAILED` (`INVALID_CREDENTIALS`) | `LOCKED` retained | `SESS-03` |
| `LOCKED` | 5 consecutive failed unlock attempts | session revoked | `UNAUTHENTICATED` (`POLICY.md` §6 escalation) | `SESS-03` |
| `LOCKED` | Offline unlock attempt | `SERVICE_UNAVAILABLE`; stays locked | `LOCKED` retained | `NET-01` |
| `LOCKED` | 12 hours session age reached while locked | boundary expiry | `EXPIRED`; unlock denied | `SESS-04` |
| `LOCKED` | Session, account, or membership revoked | next trusted check | `REVOKED` | `SESS-05` |
| `LOCKED` | Explicit sign-out / account switch | `signOut` | `UNAUTHENTICATED` | `SESS-06` |
| `EXPIRED` | Client renders outcome | navigation to `sign-in` | `UNAUTHENTICATED` | `SESS-04` |
| `REVOKED` | Client renders outcome | navigation to `sign-in` | `UNAUTHENTICATED` | `SESS-05` |

Reload behavior (`POLICY.md` §9): online reload revalidates through `refreshSession`; a valid, unlocked session under 12 hours restores context, and expired or revoked sessions land on `sign-in`. Offline reload retains an `ACTIVE` session until normal expiry while live-check operations fail as unavailable.

---

## 5. Screen-Family UI State Matrix

Each family named in `PLAN.md` Section F item 2 maps to session states, the repo operation it calls, and outcome-driven UI states. "Entry" lists the session states from which the screen is reachable; "outcomes" list the typed results the UI must render.

### 5.1 Sign-in (`sign-in`)

- Entry: `UNAUTHENTICATED`, `EXPIRED`, `REVOKED`.
- Operations: `signIn`; `requestPasswordReset` from its recovery affordance.
- Outcomes: `AUTHENTICATED` → protected routes; `MFA_PENDING` → `admin-mfa`; `FAILED` with `INVALID_CREDENTIALS` (stays on screen, generic message), `RATE_LIMITED` (cooldown, optional `retryAfterSeconds` from `AuthFailure`), `SERVICE_UNAVAILABLE` (offline outcome).
- States to handle explicitly (`CONTRACT.md` frontend invariants): loading, validation, duplicate submit, timeout, retry.
- Sources: `AUTH-01`–`AUTH-03`, `AUTH-07` (password entry follows the provider's 6-character policy; no extra client-only policy), `NET-01`.

### 5.2 Platform `ADMIN` TOTP challenge, enrollment, and recovery (`admin-mfa`)

- Entry: `MFA_PENDING` only.
- Operations: `verifyTotpChallenge` (challenge), `enrollTotp` (enrollment completion required before access).
- Outcomes: `AUTHENTICATED` → protected routes; `FAILED` wrong code stays on `admin-mfa` with the retained `MFA_PENDING` session reference; fifth failure or cancel → `sign-in` under cooldown. Un-enrolled accounts (`TOTP_ENROLLMENT_STATUSES = NOT_ENROLLED`) cannot leave `MFA_PENDING` for protected routes.
- Recovery of an unavailable `ADMIN` is an out-of-band support path (`recoverAdminSupport`, `REC-02`) surfaced to operators, not to the locked-out terminal user.
- Sources: `AUTH-04`–`AUTH-06`, `POLICY.md` §8.

### 5.3 Activation (`activation`)

- Entry: `UNAUTHENTICATED` invitation holder arriving from a one-time, email-bound link.
- Operations: `consumeInvitation`.
- Outcomes: success → `ACTIVE` session and protected routes; when the invitation is the initial workspace `OWNER` invitation, the workspace's onboarding status moves from `PENDING` to `ACTIVE` on that owner's activation (`WORKSPACE_ONBOARDING_STATUSES`, `POLICY.md` §5.2); member invitations activate the account and membership but never a workspace; `INVALID_OR_EXPIRED_PROOF` on expiry (>7 days, `AUTH_INVITATION_TTL_DAYS`), reuse, revocation, reissue-supersession, or email mismatch; concurrent duplicate consumption fails cleanly without partial activation.
- Sources: `ONB-02`, `ONB-03`, `CONC-01`, `CONC-03`, `POLICY.md` §10.

### 5.4 First-`ADMIN` bootstrap (`bootstrap`)

- Entry: `UNAUTHENTICATED` operator on the one-time restricted path; no public route creates an `ADMIN`.
- Operations: `bootstrapFirstAdmin`.
- Outcomes: success once with email verification, password setup, and TOTP enrollment before `ACTIVE` admin access; any second attempt fails and the path is disabled.
- Sources: `ONB-01`, `POLICY.md` §10.

### 5.5 Recovery (`password-reset`, plus operator surfaces)

- Entry: `UNAUTHENTICATED` (reset-email landing), or authorized `ADMIN`/`OWNER` contexts for privileged surfaces.
- Operations: `requestPasswordReset` (self-service; outcome never reveals account existence), `initiateAdminPasswordReset` (admin-initiated email; the admin never sees or sets the password), `changePassword` for authenticated credential change with current-password reauthentication only.
- Outcomes: `AcceptedOperation` acknowledgment; reset/change revokes existing sessions where supported, so other tabs land on `sign-in` on their next check.
- Sources: `REC-01`, `SESS-05`, `POLICY.md` §2 and §7.

### 5.6 Lock / unlock (lock overlay)

- Entry: `LOCKED`, over the protected route the user was on.
- Operations: `unlockPassword` only; `signOut` as the explicit exit.
- Outcomes: `UNLOCKED` → restore protected content after revalidation; `FAILED` wrong password keeps the overlay with the retained identity/email; `SERVICE_UNAVAILABLE` offline keeps the user locked with an unavailable outcome; escalation after five failures returns the terminal to `sign-in`.
- UI-state constraints: the unlock prompt has a password field only; no email field, no PIN, no local verification; protected content stays hidden and sensitive background refreshes stay paused while locked.
- Sources: `SESS-01`–`SESS-03`, `NET-01`, `POLICY.md` §3 and §9.

### 5.7 Session-expired (`SESSION_EXPIRED` outcomes)

- Entry: any protected surface when `refreshSession` or a protected operation reports expiry.
- Outcome: navigate to `sign-in`; unlock is not offered. Covers the 12-hour absolute expiry and expiry while offline.

### 5.8 Suspended / revoked (`SESSION_REVOKED` / authorization denial)

- Entry: any protected surface when revocation, suspension, membership loss, or cross-workspace denial is enforced at the boundary.
- Outcomes: return to `sign-in` for identity-level failures; render a denied outcome for workspace-scoped denials (`AUTHZ-03`–`AUTHZ-06`). No screen may infer the cause beyond the typed failure code.

### 5.9 Offline (`SERVICE_UNAVAILABLE` outcomes)

- Entry: any state where a required live trusted check cannot run.
- Outcomes: retained `ACTIVE` session with per-operation unavailable outcomes; blocked fresh sign-in and unlock; locked sessions stay locked. Broader offline workflows are deferred, and success is never implied from cached UI state.

### 5.10 Rate-limited (`RATE_LIMITED` outcomes)

- Entry: sign-in, unlock, TOTP, reset-request, or invitation-reissue surfaces after threshold breaches (`POLICY.md` §6).
- Outcomes: generic cooldown messaging, honoring `retryAfterSeconds` when present; escalated unlock lockouts land on `sign-in`.

### 5.11 Unavailable service (`SERVICE_UNAVAILABLE` on protected operations)

- Entry: protected operations whose trusted authorization check cannot complete.
- Outcome: fail-safe unavailable state; never a cached success and never a forced logout of a valid retained session.

---

## 6. UI-State Invariants Carried Forward

These bind every later Section F implementation task and repeat the frontend contract invariants with their schema anchors:

1. Local storage, route state, hidden controls, cached grants, and client timers are convenience UI state only; timers for the 15-minute lock and 12-hour expiry are presentation aids while the trusted boundary owns enforcement (`CONTRACT.md`; `POLICY.md` §6, §9).
2. Identity and email context are retained through `LOCKED` and cleared only by `signOut` (`SESS-01`, `SESS-06`).
3. Unlock asks only for the current user's password and verifies it online (`SESS-02`, `NET-01`).
4. Connectivity loss alone never logs out or locks a valid session (`NET-02`).
5. Sign-out and account switching clear sensitive caches, overlays, in-flight view state, and query results; switches commit only after any required discard confirmation (`CONTRACT.md` frontend invariants).
6. Duplicate submit, slow response, timeout, retry, cancellation, stale forms, and navigation interruption must not produce duplicate state transitions; replayed operations resolve through the boundary's idempotency behavior (`CONC-01`–`CONC-03`).
7. Accessibility, keyboard navigation, screen-reader announcements, localization, reduced motion, responsiveness, and the loose/compact density settings are constraints on these UI states, not visual-design content; visual language and component choices belong to the later screen tasks under the root `CONTRACT.md`.

---

## 7. Section F Sequencing After This Document

- Unblocked by this document (once reviewed and merged): Section F item 1.
- Still blocked by the pre-frontend gate: every integration task from Section F item 2 onward, pending the artifact cleanup-policy decision recorded on the task board. This document authorizes no screen, route, or code change by itself.

## 8. Non-Claims

- No auth screen, route, component, or code change exists because of this document.
- No `PLAN.md` Section F item is ticked by this document.
- No provider/Firebase mechanism is introduced on the frontend side; the trusted-boundary behaviors cited live in `FIREBASE-ARCHITECTURE.md` and behind `Phase00AuthRepo` implementations.
- Membership-suspension and workspace-transfer surfaces are mapped only as far as the shared acceptance scenarios describe; their screen-level design belongs to the later frontend tasks.
