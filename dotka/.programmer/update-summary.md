# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-session-expired`
**Round:** 2

### Contract Compliance

- Reuse order: the surface follows `FRONTEND-SCREENS.md` §3.7 and `FRONTEND-STATE-MACHINE.md` §5.7; it is modelled on the lock overlay (§3.6) for the shell-hosted, fixed overlay presentation (mounted from `ShellLayout` through the same lazy `NgComponentOutlet` pattern as `LockOverlayPage`, stacked above it) and on the existing auth screens for `PageHeader`/`StatusBadge`/`EmptyState`/`PosCyberSurfaceDirective` composition. Detection reuses the existing boundaries only: `AuthSessionStore` (authoritative `EXPIRED` state), `evaluateAuthSessionAge` from `@console/domain` for the presentation-only 12-hour timer derived from `authenticatedAt`/`AUTH_SESSION_MAX_AGE_MS`, and `Phase00AuthRepo` outcomes already landing in the store. No Firebase SDK; no new auth abstractions; `SESSION_REVOKED`/`UNAUTHENTICATED` handling is left exactly as-is (§3.8 is a later task).
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS and no new custom class names (the panel mirrors the lock overlay/auth screens, whose Material/shared-primitive styles cover presentation).
- Material controls per mapping: `matButton` filled for the single sign-in action; the panel has no submitting operation (retry/cancellation apply to the redirect action only). Shared primitives `PageHeader`, `StatusBadge`, `EmptyState`, `PosCyberSurfaceDirective` reused.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Created the reusable session-expired panel (`libs/console/feature/auth/src/lib/session-expired/session-expired.panel.ts|html`, selector `pos-console-feature-auth-session-expired-panel`, exported from the feature `index.ts`):
  - Detection: latches visible exactly once when the store session is `EXPIRED` (boundary state from `refreshSession`/`readSession`, or translated by a host surface from a protected-operation `SESSION_EXPIRED` failure), capturing the expired email before clearing. Presentation-only 12-hour timer for `ACTIVE`/`LOCKED` sessions: `evaluateAuthSessionAge(authenticatedAt, now)` against `AUTH_SESSION_MAX_AGE_MS`, scheduled at the remaining milliseconds and re-checked against the same session id at fire time, so absolute expiry renders the panel even while offline; already-expired sessions latch immediately on entry. The boundary stays authoritative - no session is inferred or extended locally.
  - On latch: session store cleared (protected identity/state dropped, persisted session id removed) while the panel stays visible; back navigation cannot restore protected content because the cleared store fails the guards and the panel covers the surface. `REVOKED`/`UNAUTHENTICATED`/`MFA_PENDING` never latch the panel.
  - Presentation: fixed overlay above protected content mirroring the lock overlay (CDK focus trap), `PageHeader` + `StatusBadge` (sange) + `EmptyState` stating email + password sign-in is required, expired-email line, and exactly one action - filled `matButton` navigating to `/auth/sign-in`. Unlock is never offered. No submitting operation.
  - Accessibility: deterministic focus to the panel heading container on latch (alongside the CDK trap), single polite live-region announcement rendered with the panel, keyboard-operable single action, no motion dependency, mobile-first Tailwind layout.
- Shell wiring (`libs/console/shell`): `ShellLayout` mounts `SessionExpiredPanel` through the same lazy `NgComponentOutlet` dynamic-import pattern as `LockOverlayPage`, rendered after (above) the lock overlay outlet, so protected console surfaces are interrupted in place instead of silently redirecting.
- Lock overlay (`lock-overlay.page.ts`): `SESSION_EXPIRED` is disentangled from `SESSION_REVOKED`/`UNAUTHENTICATED` - the local 12-hour check, remote `EXPIRED` state, and unlock/refresh `SESSION_EXPIRED` failures now transition the store to `EXPIRED` (idempotently; derived from the locked session or taken from the boundary value, password cleared) so the panel replaces the overlay, while revoked/unauthenticated still clear + navigate to sign-in.
- Startup (`auth-session.bootstrap.ts`): a `SESSION_EXPIRED` `refreshSession` failure falls back to `readSession`; a succeeded `EXPIRED` state is restored for the panel to latch, any other outcome keeps the previous clear.
- i18n: added `shell.auth.phase00SessionExpired.*` strings (en/id).

### Round 2 (Findings 1-3 fixes)

- Shared derivation: exported `toExpiredSessionState()` from `session-expired.panel.ts` (derives `EXPIRED` from an `ACTIVE`/`LOCKED` session or passes an existing `EXPIRED` through; `null` otherwise), reused by all three fixes below.
- Finding 1 (idle lock, `auth-idle-lock.ts`): on `SESSION_EXPIRED` from the `lockSession` check, the scheduler now sets the store `EXPIRED` state derived from the session the check started with (transient key already reset) instead of clearing, so the shell-hosted panel latches; `SESSION_REVOKED`/`UNAUTHENTICATED` still clear.
- Finding 2 (change password): on `SESSION_EXPIRED` from `changePassword`, the page sets the store `EXPIRED` state derived from the active session and no longer clears/navigates; the panel is embedded per-surface in `change-password.page.html` (route is outside `ShellLayout`), rendering as a fixed overlay when latched.
- Finding 3 (admin password reset): same treatment - `SESSION_EXPIRED` from `initiateAdminPasswordReset` sets `EXPIRED`, and `admin-password-reset.page.html` embeds the panel per-surface.
- `SESSION_REVOKED`/`UNAUTHENTICATED` behaviour on both password pages is unchanged (clear + sign-in). Suggestions were left untouched.

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

### Notes for Reviewer

- Panel detection is store-driven: an `EXPIRED` session state latches the panel once and clears the store; the 12-hour timer uses `evaluateAuthSessionAge` on `ACTIVE`/`LOCKED` sessions only (`MFA_PENDING` has its own challenge expiry) and is presentation-only - the boundary remains authoritative and a retained session is never force-logged-out before expiry.
- Lock overlay changes are behaviour changes to review: `SESSION_EXPIRED` paths now set the store `EXPIRED` state (derived from the locked session, or the boundary value) instead of clearing + navigating, so the shell-hosted panel replaces the overlay; `SESSION_REVOKED`/`UNAUTHENTICATED` still clear + navigate to sign-in. Existing lock specs asserting the old silent redirect on `SESSION_EXPIRED` will need updating.
- Startup: `AuthSessionBootstrap` on a `SESSION_EXPIRED` refresh failure now falls back to `readSession`; only a succeeded `EXPIRED` state is restored (panel then latches), otherwise the previous clear behaviour applies. The existing bootstrap spec mock returns `undefined` for `readSession`, which the guarded fallback tolerates (clears).
- Round 2: admin-MFA/bootstrap/self-service password-reset request pages still navigate to sign-in on `SESSION_EXPIRED` (unauthenticated/challenge surfaces, not protected shell surfaces; not part of Findings 1-3).
- Embedded-panel note: the per-surface panels in the two password pages latch from the store `EXPIRED` state and clear it, exactly like the shell-hosted panel; the pages' direct-instantiation specs observe the intermediate `EXPIRED` store state because no panel instance is rendered there.
- Idle-lock derivation uses the session captured at check entry (the session `lockSession` was called with), not a later store value.

Next: Reviewer - re-review Round 2 (Findings 1-3 fixes).
