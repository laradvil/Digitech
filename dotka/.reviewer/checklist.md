# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-suspended-revoked`
**Base:** `phase-00/frontend-auth-session-expired` (`f4603a6`, approved)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 198/198 pass across 22 files. I updated the three stale specs (lock post-unlock `SESSION_REVOKED`; change-password/admin `SESSION_REVOKED`/`UNAUTHENTICATED` split) and added coverage: a new denied-outcome panel spec (identity REVOKED → clear+sign-in, no overlay/unlock; workspace FORBIDDEN/CONFLICT → terminal generic panel, session retained, no auto redirect, one exit to /console, no submit/retry, generic copy with no cause words, heading focus + single live region), page workspace-denial tables for all four scenarios (cross-workspace/privilege = FORBIDDEN; pending workspace/last-owner = CONFLICT) asserting `deniedCode`, no navigate, session retained, and a blocked re-submit; idle-lock `SESSION_REVOKED` → `REVOKED`; and bootstrap `SESSION_REVOKED` restore via `readSession` / clear when unconfirmed. All 198 pass.
- [x] Reviewed the full working-tree diff: new `denied-outcome.panel.ts|html` (identity mode clears+navigates once on store `REVOKED`; workspace mode renders a terminal overlay for `FORBIDDEN`/`CONFLICT`, session retained, no auto redirect, one exit to `/console`, no submit/retry), shell mounting (`DeniedOutcomePanel` above the lock/expired outlets), lock overlay/idle lock/password pages transitioning `SESSION_REVOKED` to `REVOKED` via shared `toRevokedSessionState()` (or the boundary value) and returning, `UNAUTHENTICATED` unchanged clear+navigate, bootstrap `SESSION_REVOKED` `readSession` fallback restoring `REVOKED` or clearing, en/id `shell.auth.phase00Denied.*` generic copy. No landing changes, no secrets, no Firebase SDK, no new dependencies/operations.
- [x] Contract Compliance note present and matches the changes. The denied surface is distinct from `SESSION_EXPIRED` (separate component/state; the expired panel ignores `REVOKED`), `UNAUTHENTICATED`, and `INVALID_OR_EXPIRED_PROOF`; workspace denials use only the typed `FORBIDDEN`/`CONFLICT` codes with no local synthesis and no cause inference.
- [x] Acceptance coverage verified: identity `SESSION_REVOKED` clears + sign-in (lock/idle/password/bootstrap set `REVOKED`; the shell/embedded denied host clears and navigates; unlock never offered); suspension/cross-workspace/privilege/pending workspace/last-owner via the page tables and panel generic copy; no cause beyond the typed code; terminal (pages block re-submit, panel has one exit only, no retry implying a new decision); not conflated with expired/invalid-proof; shared primitives/Material mapping; accessibility (heading focus, single polite live region, keyboard, no motion); 198/198.
- [x] Transience/no secrets: no passwords/TOTP in this task; the panel captures no extra secrets; no landing changes.

## Findings

Round 1 has no open findings.

The implementation matches the §3.8 contract: identity-level revocation/suspension clears the store and lands on sign-in through the denied host (never unlock), while workspace-scoped `FORBIDDEN`/`CONFLICT` denials render the generic terminal panel on the current surface with the session retained and no automatic redirect. The four authorization scenarios, no-cause inference, terminal/no-retry behavior, distinct handling from expired/invalid-proof/unauthenticated, shared primitives, and accessibility are covered by the updated/new specs (198/198). No other open findings.

## Suggestions (non-blocking, not fixed)

- The lock-overlay class doc comment is stale: it still says "Revoked and unauthenticated sessions keep the direct sign-in redirect (§3.8)", but the code now transitions `SESSION_REVOKED` to `REVOKED` (denied panel) and only `UNAUTHENTICATED` redirects. Update the comment. Non-blocking.
- The denied panel's dialog `aria-labelledby` points to the same sr-only `role="status"` element used for the announcement (same pattern as the session-expired panel); some screen readers may announce it twice. Consider a separate visually hidden heading for the dialog label and keep the live region for the announcement. Non-blocking a11y polish.
- The bootstrap `readSession` fallback assumes a promise (the repo contract); the rejection path clears. If you want defensive coverage for a non-promise/throwing `readSession`, guard it and clear; not required by the contract. Non-blocking.