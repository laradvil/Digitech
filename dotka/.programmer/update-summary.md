# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-activation`
**Round:** 3

### Contract Compliance

- Reuse order: the screen follows `FRONTEND-SCREENS.md` §3.3 and `FRONTEND-STATE-MACHINE.md` §5.3; `Phase00AuthRepo.consumeInvitation` is the only auth operation boundary and `AuthSessionStore` receives the resulting `ACTIVE` session. The entry uses the existing `signedOutOnlyGuard` (UNAUTHENTICATED renders; LOCKED goes to the lock route; ACTIVE goes to the console). No Firebase SDK; no new auth abstractions.
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS was added (Material and shared-primitive styles cover presentation).
- Material controls per mapping: `matFormField` + `matInput` for the read-only bound email and the password/confirm fields, `matIconButton` reveal toggles, `matButton` filled submit and text exit, `mat-progress-bar` while consuming; shared primitives `PageHeader`, `StatusBadge`, `EmptyState`, `PosCyberSurfaceDirective` reused.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer.

### Changes

- Replaced the activation placeholder with the invitation activation screen (`libs/console/feature/auth/src/lib/activation/activation.page.ts|html`):
  - Routable at `/auth/activation` (guarded by `signedOutOnlyGuard`), reached from the invitation link. The link carries the one-time token and bound email as query parameters (`token`, `email`), bound to component inputs by `withComponentInputBinding`.
  - Read-only bound-email `matFormField`; password + confirm (`matInput`, 6-character minimum, per-field masking/reveal, transient and cleared after every attempt); focus on the password field (attribute + programmatic focus with a scoped lint disable).
  - Submit calls `consumeInvitation({ invitationToken, email, password, idempotencyKey })` with a stable key per attempt (safe replay after timeout), guarded against duplicate submit.
  - Outcome mapping: success stores the `ACTIVE` session and navigates to `/console` (the boundary activates a `PENDING` workspace on the initial OWNER invitation and never on member invitations); `INVALID_OR_EXPIRED_PROOF`/`FORBIDDEN`/`CONFLICT` render a terminal generic invalid/expired `EmptyState` with no retry and no partial activation; `SERVICE_UNAVAILABLE` keeps the form with unavailable copy; `RATE_LIMITED` starts a live cooldown; timeout clears the fields and allows retry with the same key.
  - Stale-form handling: a different invitation link resets the previous attempt's fields and terminal/in-flight state.
  - Accessibility: `PageHeader`, labelled surface, polite live region for outcomes, visible focus, keyboard order (password → confirm → activate), no motion dependency.
- Route added in `auth.routes.ts`; component exported from the feature `index.ts`.
- i18n: added `shell.auth.phase00Activation.*` strings (en/id).

### Round 2 (post-approval refactor, commit `4136375`)

- Replaced the `autofocus` attribute and its lint suppressions with `cdkTrapFocus` + `[cdkTrapFocusAutoCapture]` on the panel and `cdkFocusInitial` on the first input (lock overlay, admin MFA, activation). The trap keeps Tab inside the screen; the attribute-based specs were switched to the `cdkfocusinitial` marker.

### Round 3 (review finding: focus verification)

- Restored deterministic programmatic focus alongside the CDK trap on all three screens (`viewChild` + `effect` focusing the password/code input), so initial focus is guaranteed regardless of when the trap's deferred focus runs.
- Specs now assert both the `cdkfocusinitial` marker and `document.activeElement === <input>`; 48/48 screen specs pass.

### Verification

- `nx typecheck` / `nx lint` @console/feature-auth, @console/data-access, @console/data-access-mock: pass.
- `nx build` those libs plus `@app/console`: pass (42/42 app tasks).
- `pnpm verify`: 4/4 steps; `vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth`: 152/152 pass (19 files).

### Notes for Reviewer

- There is no `Phase00AuthRepo` operation to resolve an invitation token to its bound email, so the invitation link must carry both `token` and `email`; the boundary verifies the binding at consumption and returns the generic invalid proof on mismatch.
- Workspace activation (`PENDING` → `ACTIVE`) is trusted-boundary behavior already implemented by the mock for `INITIAL_WORKSPACE_OWNER`; the frontend only consumes the invitation.
- The `/signin/activate` legacy PIN activation route is untouched.
- Tests are Reviewer-owned (valid invitation → ACTIVE, OWNER workspace activation, expired/reused/revoked terminal, mismatch, offline, duplicate submit, accessibility); no specs were added by the programmer per contract.

Next: Reviewer - re-review Round 3 (focus verification retained alongside the CDK trap).
