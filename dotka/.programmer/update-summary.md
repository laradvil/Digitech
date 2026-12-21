# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-suspended-revoked`
**Round:** 1

### Contract Compliance

- Reuse order: the surface follows `FRONTEND-SCREENS.md` §3.8 and `FRONTEND-STATE-MACHINE.md` §5.8; it reuses the §3.7 session-expired panel pattern (shell-hosted fixed overlay via the lazy `NgComponentOutlet` mount in `ShellLayout`, plus per-surface embedding on the outside-shell password pages, CDK focus trap, heading focus, single polite live region, `PageHeader`/`StatusBadge`/`EmptyState`/`PosCyberSurfaceDirective` composition). Detection reuses existing boundaries only: `AuthSessionStore` `REVOKED` state for identity-level failures, and the typed operation failure codes (`FORBIDDEN`/`CONFLICT`) fed to the panel as an input by host surfaces. No Firebase SDK; no new auth abstractions; no locally synthesized failure codes; `SESSION_EXPIRED` (§3.7), `UNAUTHENTICATED` and `INVALID_OR_EXPIRED_PROOF` handling is left distinct and unchanged.
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS and no new custom class names.
- Material controls per mapping: `matButton` for the panel's single exit action (workspace-denial mode); the identity mode has no submitting operation and no unlock offer anywhere.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Created the reusable denied-outcome panel (`libs/console/feature/auth/src/lib/denied/denied-outcome.panel.ts|html`, selector `pos-console-feature-auth-denied-panel`, exported from the feature `index.ts`), with exported `toRevokedSessionState()` derivation and `WorkspaceDenialCode` (`FORBIDDEN` | `CONFLICT`, extracted from `AuthOperationErrorCode`):
  - Identity mode (no rendered panel): when the store session is `REVOKED`, the host effect fires once - clears the session store/protected state and navigates to `/auth/sign-in`, never offering unlock. Distinct from §3.7 expiry (the expired panel ignores `REVOKED`).
  - Workspace mode (`code` input): renders a terminal fixed overlay on the current surface (CDK focus trap, `PageHeader`, code-driven `StatusBadge`, generic `EmptyState`, heading focus + single polite live-region announcement rendered with the panel). No submitting operation, no form, no retry implying a new authorization decision, no automatic redirect; the only action is a user-clicked filled `matButton` exit to `/console`. The session is retained. Copy is generic and driven only by the typed code - it names no cause (no cross-workspace/privilege/pending/last-owner/suspension inference).
- Shell wiring (`libs/console/shell`): `ShellLayout` mounts `DeniedOutcomePanel` through the same lazy `NgComponentOutlet` pattern, rendered after (above) the lock and session-expired outlets, so identity revocation landing in the store on protected console surfaces clears + signs in centrally.
- Identity transitions to `REVOKED` (derived from the retained session via `toRevokedSessionState()`, or the boundary value; password cleared where applicable): lock overlay (pre-check, post-unlock revalidation, unlock/session failures, remote `REVOKED` state), idle-lock scheduler (`SESSION_REVOKED` from `lockSession`, derived from the session the check started with), `ChangePasswordPage` and `AdminPasswordResetPage` (`SESSION_REVOKED` from their protected operations) - each returns without clear/navigate so the panel host performs the single transition. `UNAUTHENTICATED` keeps clear + sign-in everywhere.
- Workspace-denial wiring: `ChangePasswordPage` and `AdminPasswordResetPage` set a `deniedCode` signal on `FORBIDDEN`/`CONFLICT`, embed the panel per-surface in their templates (routes outside `ShellLayout`), and block further submits while denied (terminal). No automatic redirect; session retained.
- Startup (`auth-session.bootstrap.ts`): the `SESSION_EXPIRED` `readSession` fallback now also covers `SESSION_REVOKED` - a succeeded `REVOKED` state is restored for the denied host to clear + sign in, any other outcome keeps the previous clear.
- i18n: added `shell.auth.phase00Denied.*` strings (en/id).

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

### Notes for Reviewer

- Identity vs workspace split is deliberate: store `REVOKED` (identity-level) clears the store and navigates to sign-in from the panel host; typed `FORBIDDEN`/`CONFLICT` (workspace-scoped, `AUTHZ-03`-`AUTHZ-06`) renders the generic panel on the current surface with the session retained and no automatic redirect - copy is driven only by the typed code and names no cause.
- `SESSION_REVOKED` paths in the lock overlay, idle lock and both password pages now transition the store to `REVOKED` (derived via the shared `toRevokedSessionState()`, or the boundary value) instead of clearing/navigating, so the panel host performs the single clear + sign-in transition. Existing specs asserting clear+navigate on `SESSION_REVOKED` for those surfaces will need updating to the panel path; `UNAUTHENTICATED` behaviour is unchanged.
- Unauthenticated/challenge surfaces (sign-in, admin-MFA, bootstrap, activation, self-service reset request) keep their existing `SESSION_REVOKED` sign-in handling; the panel is hosted on protected surfaces only (shell + lock + the two password pages).

Next: Reviewer - review Round 1.
