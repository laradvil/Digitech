# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-unavailable-service`
**Base:** `phase-00/frontend-auth-rate-limited` (`aef00e8`, approved)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 219/219 pass across 25 files, run twice to confirm stability. Added `unavailable-service.panel.spec.ts` (9 tests: initial `SERVICE_UNAVAILABLE` overlay with retained session/no auto-retry; retry with the same idempotency key stores only the boundary state and hides; repeated `SERVICE_UNAVAILABLE` retains session/key; duplicate retry guarded in flight; transport failure retains session/key; terminal delegation `SESSION_EXPIRED`→`EXPIRED`, `SESSION_REVOKED`→`REVOKED`, `UNAUTHENTICATED`→clear; focus/announce-once/keyboard-operable retry) and an unavailable-outcome retry test (`showRetry` opt-in, emits `retry`, respects `retryDisabled`, default no button). All pass.
- [x] Reviewed the full working-tree diff: extended the shared unavailable outcome with opt-in `showRetry`/`retryDisabled`/`retry` (default no button for credential surfaces); new shell-hosted `unavailable-service.panel` runs `refreshSession` once per retained `ACTIVE`/`LOCKED` session id (15s timeout), shows a retryable overlay (CDK trap, PageHeader, progress, unavailable outcome with retry) on `SERVICE_UNAVAILABLE`/transport, retains the session (no clear/lock/promote), retries with the same stable idempotency key (cleared only on a boundary outcome yielding a session state), and delegates `SESSION_EXPIRED`/`SESSION_REVOKED`/`UNAUTHENTICATED` to the existing §3.7/§3.8/§3.6 outcomes; `ShellLayout` mounts it after the denied outlet; en/id `phase00Unavailable.retry` and `phase00UnavailableService.*`. No landing changes, no secrets, no Firebase SDK, no new dependencies/operations. Distinct from `RATE_LIMITED`/`SESSION_EXPIRED`/`SESSION_REVOKED`/`INVALID_OR_EXPIRED_PROOF`; no local success.
- [x] Contract Compliance note present and matches the changes. The panel is shell-hosted for the shell-driven `refreshSession` revalidation; retry re-submits the same operation/key and never signs in/unlocks/transitions locally; unavailability retains the session; terminal outcomes delegate; the shared surface's retry is opt-in so credential surfaces keep their blocked/no-button behavior.
- [x] Acceptance coverage verified by the updated/new specs: retry same operation/idempotency (panel tests), retained session never cleared/locked/promoted on unavailability (panel tests + assertions), no cached success (only boundary state stored; overlay until the boundary), no local transition on unavailability (store retained; terminal delegates), distinct outcomes (terminal delegation; default fail-safe for non-terminal refreshSession, which does not return `RATE_LIMITED`), shared primitives/Material (`StatusBadge`/`EmptyState`, `matButton` retry), accessibility (focus/announce-once/keyboard retry/CDK trap/`aria-modal`; panel spec), and the opt-in retry behavior. 219/219.
- [x] Transience/no secrets: no credentials/TOTP persisted; no landing changes.

## Findings

Round 1 has no open findings.

The implementation matches §3.11/§5.11: the shared unavailable surface gained an opt-in retry for protected operations (credential surfaces unchanged), and a shell-hosted panel runs the shell-driven `refreshSession` revalidation with retry/idempotency, retains the session on `SERVICE_UNAVAILABLE`/transport, never implies cached success, and delegates terminal outcomes to the existing §3.7/§3.8/§3.6 handling. Shell wiring and en/id i18n are in place; the new panel and opt-in retry are covered by 10 new tests (219/219 total). No other open findings.

## Suggestions (non-blocking, not fixed)

- The panel's default branch treats any non-terminal `refreshSession` failure as unavailable; `refreshSession` does not return `RATE_LIMITED` per the contract, so there is no conflation in practice, but an explicit branch would make that contract assumption obvious. Non-blocking note.
- There is no shell-layout spec yet; the wiring is verified by the diff and the panel spec. If a shell spec is introduced, add an assertion that `unavailableServiceComponent` is mounted. Non-blocking test-coverage note.