# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-offline-outcomes`
**Base:** `phase-00/frontend-auth-suspended-revoked` (`cd3e6c4`, approved)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-review on re-request (Round 2): the working tree is unchanged since the Round 2 approval; re-ran `pnpm verify` twice — 4/4 steps and 202/202 each. One earlier full-suite run had surfaced the flaky session-expired reschedule test (it passed alone 3/3 and in re-runs); hardened it with an effect/timer flush after the renewed-session store update. No app changes; the Round 2 approval stands.
- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 202/202 pass across 23 files. The new unavailable-component focus test (Round 1 Finding 1) passes, along with the host offline tests (lock/bootstrap/activation, after the i18n fixture updates), the idle-lock offline key-retention test, and the prior denied/session-expired/bootstrap/lock/password suites.
- [x] Reviewed the Round 2 diff: the unavailable component's focus effect no longer uses a transition guard that ran before the `@if`-rendered heading existed. It now reads the `heading` viewChild signal (subscribing to its availability) plus `visible()` and focuses once per appearance via a `focusedForAppearance` flag reset when hidden, so focus lands when the heading renders and does not refocus while the user types in the host form (neither signal changes then). No other behavior changed; the wiring, idle-lock key retention, i18n, and tests from Round 1 are intact.
- [x] Contract Compliance note present and matches the changes. The surface remains inline/tied to the triggering control, with no submit/button, one live region, no store/router access, retained sessions never cleared/locked/promoted, no cached success, and distinct handling from `RATE_LIMITED`/`SESSION_EXPIRED`/`SESSION_REVOKED`/`INVALID_OR_EXPIRED_PROOF`. The idle lock retains the `lockSession` idempotency key on non-terminal failures and clears only on success/terminal.
- [x] Acceptance coverage verified by the 202 passing specs: retained session (unavailable component leaves `ACTIVE` unchanged; lock offline stays `LOCKED`; idle offline retries the same key and stays `ACTIVE`), blocked sign-in/unlock offline with unavailable copy (lock/bootstrap/activation), locked stays locked, retry same operation/stable key (bootstrap key-reuse + idle key-retention), no cached success/session transition, distinct outcomes, shared primitives/Material, announcement once/no submit/no session change, and focus on appearance (the Round 1 finding). 202/202.
- [x] Transience/no secrets: the surface persists no credentials/TOTP; no landing changes.

## Findings

Round 2 has no open findings.

Round 1 Finding 1 (unavailable component did not move focus to the outcome container on first appearance) is fixed and verified: the effect subscribes to the `heading` viewChild and `visible()`, focuses once per appearance via a flag reset when hidden, and does not refocus while the user types. The new focus test passes and the full matrix is 4/4 with 202/202. No other open findings.

## Suggestions (non-blocking, not fixed)

- Future surfaces that add the unavailable outcome must include the `phase00Unavailable` keys in their i18n test fixtures (the lock/bootstrap/activation specs needed them in Round 1). Non-blocking test-maintenance note.