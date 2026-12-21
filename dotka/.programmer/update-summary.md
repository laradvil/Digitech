# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-offline-outcomes`
**Round:** 2

### Contract Compliance

- Reuse order: the surface follows `FRONTEND-SCREENS.md` §3.9 and `FRONTEND-STATE-MACHINE.md` §5.9; it reuses the established auth-screen outcome pattern (`StatusBadge` + `EmptyState` + `PosCyberSurfaceDirective` surfaces, single polite live region, deterministic programmatic focus alongside the existing form flow) as a shared inline component tied to each triggering control, replacing the duplicated per-page `SERVICE_UNAVAILABLE` badges. No new auth abstractions, no Firebase SDK, no locally synthesized failure codes, and no local credential verification: every retry re-submits the host surface's existing operation through `Phase00AuthRepo` with its existing stable idempotency key. Retained sessions are never cleared, locked, or promoted by local state.
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS and no new custom class names.
- Material controls per mapping: the surface itself has no submitting operation and no button of its own - retry stays on the host surface's existing Material submit control, re-submitting the same operation; shared primitives `StatusBadge`/`EmptyState` reused.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Created the shared unavailable outcome (`libs/console/feature/auth/src/lib/unavailable/unavailable-outcome.ts|html`, selector `pos-console-feature-auth-unavailable-outcome`, exported from the feature `index.ts`): inline surface tied to the triggering control (`visible` input) rendering `StatusBadge` + `EmptyState` ("Service unavailable... Your session is unchanged.") with a single polite live-region announcement and deterministic focus to the outcome container on appearance. It has no submitting operation and no button of its own - retry stays on the host surface's existing Material submit control, re-submitting the same operation with the host's stable idempotency key. It never clears, locks, or promotes a retained session and implies no cached success.
- Wiring: replaced the duplicated per-page `SERVICE_UNAVAILABLE` status badges with the shared surface on all credential/live-check surfaces - sign-in (fresh sign-in blocked offline per §3.1 `retryBlocked`, session never stored), lock overlay unlock/revalidation (locked session stays locked, session retained), admin-MFA challenge/enrollment, activation, bootstrap (both steps), change-password, admin password reset, and self-service password reset. Each host retains its existing retry semantics (same operation, stable key) and distinct handling for `RATE_LIMITED`/`SESSION_EXPIRED`/`SESSION_REVOKED`/`INVALID_OR_EXPIRED_PROOF`.
- Idle-lock retry stability (`auth-idle-lock.ts`): the `lockSession` idempotency key is no longer reset on non-terminal failures (e.g. offline `SERVICE_UNAVAILABLE`); it is cleared only on success or terminal session-state transitions, so the next check retries the same operation safely while the `ACTIVE` session is retained (no forced logout/lock).
- i18n: added `shell.auth.phase00Unavailable.*` strings (en/id). No change to `AuthSessionBootstrap` offline snapshot retention or guards (retained sessions are never treated as a fresh trusted check by these surfaces).

### Round 2 (Finding 1 fix)

- Focus effect (`unavailable-outcome.ts`): removed the `wasVisible` transition guard, which marked the appearance handled before the `@if`-rendered heading existed and never retried. The effect now reads the `heading` viewChild signal (subscribing to its availability) plus `visible()`, and focuses once per appearance via a `focusedForAppearance` flag reset when hidden - so focus lands when the heading appears, and does not refocus while the user types in the host form (neither signal changes then). No other behaviour changed; suggestions left untouched.

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

### Notes for Reviewer

- Sign-in keeps its §3.1 behaviour: offline blocks fresh credential retry (`retryBlocked`) with the unavailable surface shown; protected operations (change/admin password, lock revalidation/unlock, idle-lock) instead retain the session and retry by re-submitting the same operation with the stable key.
- The idle-lock scheduler no longer resets its `lockSession` idempotency key on non-terminal failures (e.g. offline): the key is retained so the next check replays the same operation, and cleared only on success or terminal session-state transitions.
- Existing per-page specs mock i18n without the new `phase00Unavailable` keys; rendered outcome text in component tests will need those mock strings added (copy starts "Service unavailable..." like the badges it replaces).

Next: Reviewer - re-review Round 2 (Finding 1 focus fix).
