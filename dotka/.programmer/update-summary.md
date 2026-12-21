# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-unavailable-service`
**Round:** 1

### Contract Compliance

- Reuse order: the surface follows `FRONTEND-SCREENS.md` §3.11 and `FRONTEND-STATE-MACHINE.md` §5.11; it extends the §3.9 shared unavailable outcome (inline `StatusBadge` + `EmptyState`, single polite live region, heading focus once per appearance) with an optional retry action, and reuses the §3.7/§3.8 shell-hosting pattern (lazy `NgComponentOutlet` mount in `ShellLayout`, fixed overlay `PageHeader`/`PosCyberSurfaceDirective` presentation, CDK focus trap) for the protected-console host. The only boundary is the existing `Phase00AuthRepo.refreshSession` operation plus `AuthSessionStore` state transitions via the existing `toExpiredSessionState()`/`toRevokedSessionState()` derivations. No Firebase SDK, no new operations, no locally synthesized failure codes, and no session transition is ever made locally: success is taken only from the boundary result, and unavailability retains the session untouched.
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS and no new custom class names.
- Material controls per mapping: the retry affordance is a filled `matButton` (rendered only for protected operations via the new opt-in on the shared surface); credential surfaces keep their existing blocked/no-button behaviour. Shared primitives `StatusBadge`/`EmptyState` reused.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Extended the shared unavailable outcome (`unavailable-outcome.ts|html`) with an opt-in retry for protected operations only: new `showRetry` input renders a filled `matButton` "Retry" emitting `retry`, and `retryDisabled` disables it while the host's retry is in flight. Default (all credential surfaces) is unchanged - no button.
- Created the shell-hosted unavailable-service panel (`libs/console/feature/auth/src/lib/unavailable-service/unavailable-service.panel.ts|html`, selector `pos-console-feature-auth-unavailable-service-panel`, exported from the feature `index.ts`): on entry it runs the shell-driven protected operation `Phase00AuthRepo.refreshSession` once per retained `ACTIVE`/`LOCKED` session id (15s timeout, optional repo injection like `AuthSessionBootstrap`).
  - `SERVICE_UNAVAILABLE`/transport failure: renders the retryable unavailable outcome as a fixed overlay panel (CDK trap, `PageHeader`, progress while checking) instead of failing silently; the retained session is untouched (no clear, lock, or promotion) and no cached success is implied.
  - Retry re-submits the same `refreshSession` with the same stable idempotency key (key cleared only on a boundary outcome yielding a session state); duplicate retry while in flight is guarded. Success stores only the boundary-returned state.
  - Terminal failures delegate to the existing outcomes: `SESSION_EXPIRED`/`SESSION_REVOKED` transition the store via `toExpiredSessionState()`/`toRevokedSessionState()` for the §3.7/§3.8 panels, `UNAUTHENTICATED` clears - never conflated with the unavailable outcome.
- Shell wiring (`libs/console/shell`): `ShellLayout` mounts `UnavailableServicePanel` through the same lazy `NgComponentOutlet` pattern, rendered after (above) the lock/expired/denied outlets.
- i18n: added `shell.auth.phase00Unavailable.retry` and `shell.auth.phase00UnavailableService.*` strings (en/id).

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

### Notes for Reviewer

- Adoption is deliberately limited to the shell-driven protected operation (session revalidation via `refreshSession`) per the task board; per-feature business screens adopt the shared retryable surface later. The shell's legacy local-data loads (preferences, translation catalog, console stores) carry no Phase 00 trusted-check outcome codes, so they are not routed through this surface.
- Retry semantics: one stable idempotency key per revalidation series, cleared only on a boundary outcome that yields a session state (success or terminal transition); transport failure/timeout surfaces the same unavailable outcome for manual retry. No automatic retry loop and no logout/lock/promotion on unavailability.
- Credential surfaces are unchanged and do not opt into retry (sign-in keeps §3.1 blocked retry; the shared surface renders no button unless `showRetry` is set).

Next: Reviewer - review Round 1.
