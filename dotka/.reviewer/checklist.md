# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-activation`
**Base:** `main` (`e7d2f9c`, after password-reset merge)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify` (`scripts/verify.mjs`): `nx typecheck` / `nx lint` for @console/feature-auth, @console/data-access, @console/data-access-mock: pass. `nx build` those libs plus @app/console: pass (42/42 app tasks). `vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth`: 152/152 pass across 19 files, including the new 12-test activation page spec, the new 1-test OWNER-workspace boundary spec, the existing ONB-02/03 invitation conformance (valid/expired/revoked/wrong-email/reused), and the SESS-05 revocation test.
- [x] Contract Compliance note present and matches the changes: `Phase00AuthRepo.consumeInvitation` and `AuthSessionStore` are the boundaries; the route uses the existing `signedOutOnlyGuard` and `withComponentInputBinding`; no Firebase SDK, no landing changes, no secrets, no test files written by the programmer. Reviewed the full diff (staged/unstaged/untracked), not just the summary.
- [x] Reviewer tests — added `activation.page.spec.ts` (12: render/read-only email/password-confirm or terminal EmptyState without a token, valid → ACTIVE + `/console`, `INVALID_OR_EXPIRED_PROOF`/`FORBIDDEN`/`CONFLICT` terminal no-retry, SERVICE_UNAVAILABLE stays, RATE_LIMITED cooldown + key reuse, mismatch, duplicate guard, timeout/key reuse, different-link reset/stale form, accessibility/focus/reveals/keyboard/live region) and `mock-phase00-auth.activation.spec.ts` (1: OWNER invitation activates the pending workspace and returns an ACTIVE OWNER session). All pass; 152/152.
- [x] Screen/guard/route/input binding — `/auth/activation` routed with `signedOutOnlyGuard` (UNAUTHENTICATED renders; LOCKED → lock; ACTIVE → console), component inputs `token`/`email` bound via `withComponentInputBinding` (provided in shell config), read-only bound email, password/confirm with `minLength(6)` + required + reveal toggles, transient and cleared after every attempt. Verified by specs.
- [x] Operation and outcome mapping — calls `consumeInvitation({ invitationToken, email, password, idempotencyKey })` with a stable per-attempt key (reused after timeout/rate-limit, cleared on success); `SUCCEEDED` stores the ACTIVE session and navigates `/console`; `INVALID_OR_EXPIRED_PROOF`/`FORBIDDEN`/`CONFLICT` set a terminal generic invitation EmptyState with no retry and no partial activation; `SERVICE_UNAVAILABLE` stays with the unavailable copy; `RATE_LIMITED` starts a live cooldown and disables submit; timeout clears fields and allows retry with the same key; duplicate submit guarded synchronously. Verified by specs.
- [x] Transient/stale/accessibility — loading progress, mismatch validation, timeout/retry, stale-form reset when the token/email signature changes (clears fields/terminal/in-flight state and reports stale), keyboard order (password → reveal → confirm → reveal → activate → back), programmatic/autofocus focus on the password, `aria-pressed` reveals, polite live region for outcomes/cooldown/timeout, no motion dependency. Verified by specs and code review.
- [x] Presentation/primitives/i18n — full-viewport `PosCyberSurface` panel, `PageHeader`, `StatusBadge`, `EmptyState` terminal, shared primitives reused; `shell.auth.phase00Activation.*` strings added in en/id with matching keys. Responsive `max-w-md` layout. Verified by code review and specs.
- [x] Boundary coverage — existing ONB-02 (valid invitation consumes/activates account/CONSUMED, replay rejected) and ONB-03 (expired/revoked/wrong-email/reused → INVALID_OR_EXPIRED_PROOF) plus the new OWNER-workspace test (consuming an INITIAL_WORKSPACE_OWNER invitation on a PENDING workspace activates it and returns an ACTIVE OWNER session; a follow-up member invitation is no longer PENDING-blocked). Verified by the mock specs.

## Findings

Round 1 has no open findings. The implementation meets the acceptance: terminal generic handling for expired/reused/revoked/mismatched/forbidden/conflicted invitations, no partial activation, offline stay with unavailable copy, duplicate guard, transient passwords, accessibility, and boundary workspace activation for initial OWNER invitations (covered by the new boundary spec and ONB-02/03).

Everything else passed: route/guard/input binding, read-only bound email, min-6/match validation, consumeInvitation input shape and idempotency, ACTIVE navigation, terminal no-retry, RATE_LIMITED cooldown, timeout/retry, stale-link reset, primitives/i18n, and typecheck/lint/build.

No other open findings.

## Suggestions (non-blocking, not fixed)

- The summary says SERVICE_UNAVAILABLE "keeps the form," but the code clears the transient password/confirm after every attempt (including offline/rate-limit/timeout). Either align the summary or explicitly decide to retain the non-secret form; clearing a password is acceptable.
- The stale-form effect does not stop/reset a running RATE_LIMITED cooldown when the invitation link changes during the cooldown; an edge case where the new link inherits the old cooldown. Consider stopping the cooldown and resetting `cooldownSeconds` on signature change for full stale handling.
- The activation screen requires the link to carry both `token` and `email` (there is no invite-token-to-email resolve operation), so a token-only link shows the terminal EmptyState. Ensure invitation links include both, or add a resolve operation if the spec requires resolving from the token alone.
- A production `Phase00AuthRepo` adapter is still mock-only; pre-existing and outside this task's scope, but required before real use outside dev (the future adapter must enforce the same invitation/expiry/reuse/workspace-activation semantics).