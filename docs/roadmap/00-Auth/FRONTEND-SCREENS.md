# Phase 00 — Frontend Auth Screen Definitions

**Status:** Draft for review (Phase 00, Frontend checklist item 2)
**State machine:** [`FRONTEND-STATE-MACHINE.md`](./FRONTEND-STATE-MACHINE.md)
**Plan:** [`PLAN.md`](./PLAN.md)

**Audience:** Console frontend implementers and the Reviewer. This document defines every Section F item 2 auth screen family as a buildable specification: route, entry session states, backing repository operations, outcome-to-UI-state mapping, Material control and shared-primitive mapping, transient states, and non-visual constraints. It contains no component, route, or styling code.

**What this document is not:** it is not screen implementation, not a provider integration, and not a PLAN.md tick. Every code-bearing Section F task stays blocked until the artifact cleanup-policy decision recorded on the task board is made.

---

## 1. Sources

| Source                                                                                            | Used for                                                                                                                                |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| [`FRONTEND-STATE-MACHINE.md`](./FRONTEND-STATE-MACHINE.md) §2–§6                                  | Routes, session states, per-family operations/outcomes, and UI-state invariants; every screen below cites its sections                  |
| Root [`CONTRACT.md`](../../../CONTRACT.md) §2 (reuse and UI), §3 (styling), §4 (Angular/Material) | Shared-primitive reuse order, cyberpunk visual-language and token rules, Material control table, accessibility/density/responsive rules |
| Phase [`CONTRACT.md`](./CONTRACT.md) frontend contract                                            | Identity retention while locked, online-only unlock, sign-out semantics, explicit state handling                                        |
| `libs/console/domain/src/lib/schemas/auth-session.ts`                                             | `AUTH_ERROR_CODES`, result outcome literals, `retryAfterSeconds` on `AuthFailure`                                                       |
| `libs/console/data-access/src/lib/repos/phase00-auth.repo.ts`                                     | The operation set each screen may call; no Firebase SDK type                                                                            |

No screen below introduces a state, error code, or outcome outside these sources.

## 2. Cross-Screen Conventions

**Transient states.** Every screen that submits an operation handles: loading, client-side validation, duplicate submit (in-flight guard), slow response, timeout, retry, cancellation, and stale form (pre-populated inputs from an abandoned attempt). Screens never derive success from local state; only the operation result transitions the session (`FRONTEND-STATE-MACHINE.md` §6). Every screen in §3.1–§3.11 inherits this set; its per-screen entry notes only the screen-specific additions.

**All-screen inheritance (3.1–3.11).** Every screen defined below lists its transient states and its constraints. Unless a screen narrows or extends them, they are: _Transient states:_ all of the section above. _Constraints:_ keyboard navigation with visible focus, screen-reader announcements for state changes, reduced-motion variants, mobile-first responsive layout, loose and compact density, and localized copy (root `CONTRACT.md` §2); concrete styling is deferred to the implementation tasks.

**Error rendering.** Failure surfaces render exactly the typed `AuthFailure` code from `AUTH_ERROR_CODES` — `INVALID_CREDENTIALS`, `RATE_LIMITED`, `SERVICE_UNAVAILABLE`, `INVALID_OR_EXPIRED_PROOF`, `SESSION_EXPIRED`, `SESSION_REVOKED` — with generic, enumeration-safe copy; `RATE_LIMITED` honors `retryAfterSeconds` when present. Workspace-scoped authorization denials observed by protected surfaces (`AUTHZ-03`–`AUTHZ-06`) render a denied outcome without inferring cause beyond the typed code.

**Material controls.** Per the root `CONTRACT.md` §4 table: email, password, and TOTP-code entry use `matFormField` + `matInput`; actions use `matButton`/`matIconButton`; loading uses Material progress (`MatProgressSpinner` as the orders feature already does) or the shared loading primitive; overlays use `MatDialog` only where a dialog is genuinely required. No standalone native control.

**Shared primitives.** Reuse before new abstractions: `PageHeader` (screen headers), `EmptyState` and `LoadingState` (idle/loading placeholders), `StatusBadge` (session/account outcome chips), `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, `PosCascadeItemDirective` (surfaces and motion). Screens state where each fits; none of these families justifies a new shared component in Phase 00. Shared UI lives in `libs/shared/ui` and `libs/console/ui`; follow the composition and interaction pattern of the Orders page (`libs/console/feature/orders/src/index.ts`) for layout, surface stacking, and interaction feedback (root `CONTRACT.md` §2).

**Styling limits for implementation.** Concrete styling is deferred, but when it is implemented it must follow root `CONTRACT.md` §3: Tailwind v4 utilities are the primary styling method with the postfix `!` important modifier only (never the prefix form) and no class names built by string interpolation; custom class names are allowed only where §3's table permits (shared UI components/primitives, or page/feature files over 90 lines when existing classes, tokens and utilities are not enough); custom CSS only for what utilities cannot express cleanly (selectors, pseudo-elements, keyframes, third-party/CDK/Material integration).

**Non-visual constraints carried to implementation.** Cyberpunk / Steam Big Picture visual language with ripple and glow retained; `--pos-*` / `--mat-sys-*` tokens and the `kaya`, `sange`, `yasha`, `radiance`, `dagon` accent roles before any raw value; Tailwind v4 utilities as the primary styling method with the postfix `!` modifier only; mobile-first layout; loose and compact density both supported; keyboard navigation with visible focus, screen-reader announcements for state changes, reduced-motion variants, and localized copy. Concrete styling choices belong to the implementation tasks.

**Password fields.** All password inputs are transient: never logged, persisted, placed in URLs, or tracked; accidental-disclosure resistance (masking, reveal toggle inside the Material field) applies to sign-in, activation, reset, unlock, and the bootstrap password setup alike (phase `CONTRACT.md` frontend invariants).

## 3. Screen Definitions

### 3.1 Sign-in (`sign-in`)

- Purpose: full email + password authentication for fresh, expired, revoked, and signed-out users.
- Entry states: `UNAUTHENTICATED`, `EXPIRED`, `REVOKED` (`FRONTEND-STATE-MACHINE.md` §2).
- Operations: `signIn`; `requestPasswordReset` from the recovery affordance.
- Inputs: email (`matFormField` + `matInput`), password (`matFormField` + `matInput`); submit and reset-request actions (`matButton`). Password entry enforces only the provider's 6-character minimum; no extra client-only policy (`AUTH-07`).
- Outcome mapping: `AUTHENTICATED` → navigate to protected routes; `MFA_PENDING` → navigate to `admin-mfa`; `FAILED` with `INVALID_CREDENTIALS` → remain on screen with generic copy; `RATE_LIMITED` → cooldown message honoring `retryAfterSeconds`; `SERVICE_UNAVAILABLE` → offline outcome that blocks retry of credential submission (`AUTH-01`–`AUTH-03`, `NET-01`; §5.1 of the state-machine document).
- Primitives: `PageHeader` for the screen header; `StatusBadge` for outcome feedback; `PosCyberSurfaceDirective`/`PosInteractiveCardDirective` for the auth card surface.
- Transient states: all of §2; timeout/cancellation must not leave a half-submitted form implying success.
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.2 Platform ADMIN TOTP (`admin-mfa`)

- Purpose: second-factor challenge for `MFA_PENDING` sessions and completion of required enrollment before any admin access.
- Entry states: `MFA_PENDING` only (`AUTHZ-01`; `POLICY.md` §8).
- Operations: `verifyTotpChallenge`; `enrollTotp` for enrollment completion.
- Inputs: TOTP code (`matFormField` + `matInput`, numeric, transient); verify/enroll actions (`matButton`); cancel returns to `sign-in` and terminates the challenge.
- Outcome mapping: `AUTHENTICATED` → protected routes; `FAILED` (wrong code) → remain on screen, retained `MFA_PENDING` reference, generic copy; fifth failure or cancellation → navigate to `sign-in` under cooldown (`AUTH-04`–`AUTH-06`, §5.2). Un-enrolled accounts cannot proceed to protected routes.
- Operator recovery of an unavailable `ADMIN` is out-of-band (`recoverAdminSupport`, `REC-02`) and is referenced as help copy only.
- Primitives: `PageHeader`, `StatusBadge`; enrollment guidance may use `EmptyState` when no factor is enrolled yet.
- Transient states: all of §2; the TOTP code is cleared after each failed attempt, and the attempt counter is announced.
- Constraints: keyboard/focus/SR (numeric code entry and announcement of remaining attempts)/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.3 Activation (`activation`)

- Purpose: consume a one-time, email-bound invitation: verify email binding, set the first password, activate the account.
- Entry states: `UNAUTHENTICATED` invitation holder arriving from the link (`ONB-02`).
- Operations: `consumeInvitation`.
- Inputs: bound email display (read-only `matFormField`), password setup (`matFormField` + `matInput`), confirm action (`matButton`).
- Outcome mapping: success → `ACTIVE` session and protected routes; when the invitation is the initial workspace `OWNER` invitation, the workspace's onboarding moves `PENDING` → `ACTIVE` on that activation, while member invitations never activate a workspace (§5.3); `INVALID_OR_EXPIRED_PROOF` on expiry (>7 days), reuse, revocation, reissue-supersession, or email mismatch → remain on screen with a generic invalid/expired outcome and no partial activation (`ONB-03`, `CONC-01`, `CONC-03`).
- Primitives: `PageHeader`, `StatusBadge`, `EmptyState` for consumed/expired link outcomes.
- Transient states: all of §2; a consumed/expired/reused link is a terminal outcome, not a retryable error.
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.4 First-ADMIN bootstrap (`bootstrap`)

- Purpose: one-time restricted operator path to create the first platform `ADMIN` with email verification, password setup, and TOTP enrollment.
- Entry states: `UNAUTHENTICATED` operator on the restricted route; no public route creates an `ADMIN` (`POLICY.md` §10).
- Operations: `bootstrapFirstAdmin`.
- Inputs: email verification and password setup (`matFormField` + `matInput`), TOTP enrollment step as in §3.2.
- Outcome mapping: success once → `ACTIVE` admin session; any subsequent attempt → denied outcome with the path disabled (`ONB-01`); the screen renders permanently-unavailable copy when bootstrap is closed.
- Primitives: `PageHeader`, `StatusBadge`, `EmptyState` for the closed-bootstrap state.
- Transient states: all of §2; the TOTP enrollment step reuses §3.2's transient handling, and a closed bootstrap is a terminal outcome.
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.5 Recovery (`password-reset`)

- Purpose: self-service reset request, the reset-email landing where the new password is set, the authenticated credential change, and the privileged ADMIN/OWNER admin-initiated reset surface (§5.5).
- Entry states: `UNAUTHENTICATED` (reset-email landing and self-service request), or an authorized `ADMIN`/`OWNER` session for the privileged surfaces (§5.5, `REC-01`, `POLICY.md` §7).
- Operations: `requestPasswordReset` (self-service request; outcome never reveals account existence), landing flow completes through the provider's reset path; `changePassword` for authenticated credential change with current-password reauthentication only; `initiateAdminPasswordReset` for the authorized ADMIN/OWNER surface (triggers the reset email for a target account; the admin never sees or sets the password) (`POLICY.md` §2, §7).
- Inputs: email (`matFormField` + `matInput`) on the request step; new password fields on the landing/change steps; target-account identification on the privileged admin reset surface (`matFormField` + `matInput`, email of the target account, with inline validation and a generic acknowledgment so no account existence is revealed); submit actions (`matButton`).
- Outcome mapping: acknowledgment outcome regardless of account existence (both self-service and admin-initiated) so no account existence is revealed; `RATE_LIMITED` respects the reset-request threshold; completed reset/change revokes other sessions, so other tabs land on `sign-in` at their next check (`REC-01`, `SESS-05`).
- Privileged context: `initiateAdminPasswordReset` is rendered only for authorized `ADMIN`/`OWNER` entries; the admin-initiated email is delivered out of band and the admin is shown an acknowledgment, never the password or reset link.
- Primitives: `PageHeader`, `StatusBadge`.
- Transient states: all of §2; the acknowledgment is shown only from the operation result, never inferred locally.
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.6 Lock / unlock (overlay over the current protected route)

- Purpose: hide protected content and pause sensitive refreshes while retaining identity/email and session context; restore only after online password verification.
- Entry states: `LOCKED` (`SESS-01`).
- Operations: `unlockPassword`; `signOut` as the explicit exit.
- Inputs: current user's password only (`matFormField` + `matInput`) — no email field, no PIN; unlock and sign-out actions (`matButton`).
- Outcome mapping: `UNLOCKED` → restore protected content after revalidation; `FAILED` wrong password → stay locked with generic copy; `SERVICE_UNAVAILABLE` offline → stay locked with unavailable outcome; five failures or expiry → navigate to `sign-in` (`SESS-02`–`SESS-04`, `NET-01`; §5.6).
- Presentation: full-viewport overlay using `PosCyberSurfaceDirective` surfaces; identity/email retained and announced; reduced-motion variant for the lock transition.
- Primitives: `StatusBadge`, `PosCyberSurfaceDirective`; no `PageHeader` (route context stays beneath the overlay).
- Transient states: all of §2; protected content stays hidden and sensitive refreshes paused throughout every transient state.
- Constraints: keyboard/focus trap within the overlay/SR announcement of retained identity/reduced-motion lock transition/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.7 Session-expired (`SESSION_EXPIRED` outcomes)

- Purpose: render absolute 12-hour expiry and expiry-while-offline.
- Entry states: any protected surface receiving `SESSION_EXPIRED` from `refreshSession` or a failed operation (`SESS-04`).
- Presentation: inline outcome panel or lightweight dialog with a single action to `sign-in`; unlock is never offered. Copy states that email + password sign-in is required.
- Primitives: `StatusBadge`, `EmptyState`.
- Transient states: all of §2 (no submitting operation on this panel; retry/cancellation apply to the redirect action only).
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.8 Suspended / revoked (`SESSION_REVOKED` and authorization denials)

- Purpose: render identity-level revocation/suspension and workspace-scoped denials.
- Entry states: protected surfaces receiving `SESSION_REVOKED` or a typed denial (`SESS-05`, `AUTHZ-03`–`AUTHZ-06`).
- Presentation: identity-level failures navigate to `sign-in`; workspace-scoped denials render a denied panel on the current surface without inferring cause beyond the typed code; membership-suspension surfaces remain operator-facing, defined only as far as the shared acceptance scenarios describe.
- Primitives: `StatusBadge`, `EmptyState`.
- Transient states: all of §2 (no submitting operation on this panel; the typed outcome is terminal for the surface).
- Constraints: keyboard/focus/SR (denial announced once, no cause inference)/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.9 Offline (`SERVICE_UNAVAILABLE` on credential and live-check operations)

- Purpose: render blocked fresh sign-in/unlock and fail-safe unavailable operations while a valid session is retained.
- Entry states: any surface where a required live trusted check cannot run (`NET-01`, `NET-02`).
- Presentation: per-operation unavailable outcome tied to the triggering control; retained sessions are never force-logged-out; no cached success is ever implied.
- Primitives: `StatusBadge`, `EmptyState`.
- Transient states: all of §2; retry re-submits the same operation and never unlocks or signs in from cached state.
- Constraints: keyboard/focus/SR (offline outcome announced without implying success)/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.10 Rate-limited (`RATE_LIMITED` outcomes)

- Purpose: render cooldown outcomes for sign-in, unlock, TOTP, reset-request, and invitation-reissue thresholds (`POLICY.md` §6).
- Presentation: generic cooldown message honoring `retryAfterSeconds`; escalated unlock lockouts navigate to `sign-in`.
- Primitives: `StatusBadge`.
- Transient states: all of §2; the countdown reflects `retryAfterSeconds` and submit stays disabled until it elapses.
- Constraints: keyboard/focus/SR (cooldown announced, countdown not announced every second)/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

### 3.11 Unavailable service (`SERVICE_UNAVAILABLE` on protected operations)

- Purpose: render fail-safe unavailability for protected operations whose trusted authorization check cannot complete.
- Presentation: unavailable outcome on the triggering surface with retry affordance that re-submits the operation; never a cached success and never a forced logout of the retained session.
- Primitives: `StatusBadge`, `EmptyState`.
- Transient states: all of §2; retry is idempotency-safe per the operation contract and never transitions the session locally.
- Constraints: keyboard/focus/SR/reduced-motion/mobile-first/loose-compact (§2); concrete styling deferred.

## 4. Sequencing and Non-Claims

- This document unblocks Section F item 2's definition work only. Screen implementation, route wiring, and provider-neutral integration remain blocked on the artifact cleanup-policy decision.
- No PLAN.md Section F item is ticked by this document; the item 2 tick happens only after the developer merges the implementing branch to `main`.
- No component, route, stylesheet, or code change exists because of this document; the Material/primitive mappings are requirements for the implementation tasks, not implementations.
