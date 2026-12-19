# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-admin-mfa`
**Base:** `main` (`a3b8e8c`, after lock/unlock merge)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran verification — `nx typecheck` @console/feature-auth, @console/data-access: pass. `nx lint` @console/feature-auth, @console/data-access: pass (0 errors; warnings only). `nx build` @console/feature-auth and @app/console: pass (42/42 app tasks). `vitest run libs/console/data-access libs/console/feature/auth`: 108/108 pass across 12 files. Round 1's single failing acceptance test now passes.
- [x] Contract Compliance note present and matches the changes: reuse of `AuthSessionStore`/`Phase00AuthRepo` boundaries, `mfaPendingGuard` reuses the store-first guard pattern, `verifyTotpChallenge`/`enrollTotp`/`readSession` are the operation boundaries, no Firebase SDK, no landing changes, no secrets, no test files written by the programmer. Reviewed the full diff (staged/unstaged/untracked), not just the summary.
- [x] Reviewer tests — `admin-mfa-pending.page.spec.ts` (17 tests: render/numeric transient input, valid code → ACTIVE + `/console`, wrong-code counting + local fifth escalation, `RATE_LIMITED` escalation, terminal `INVALID_OR_EXPIRED_PROOF`, offline no-count, `SESSION_EXPIRED`/`SESSION_REVOKED`/`UNAUTHENTICATED` navigation, timeout + retry, stale-form re-open, duplicate submit, loading/disabled/progress, validation, enrollment-then-verify with idempotency key, enrollment failure, accessibility/focus/keyboard/live region/attempt count) and `mfa-pending.guard.spec.ts` (4 guard cases): 21/21 pass; full suite 108/108.
- [x] Screen/guard/route wiring — `mfaPendingGuard` renders for `MFA_PENDING`, sends `ACTIVE` → `/console`, `LOCKED` → `/signin:lock`, else `/auth/sign-in`; wired to the routed `admin-mfa` child of the auth stack, reached from sign-in on `MFA_PENDING` (`/auth/admin-mfa`). Guard spec passes.
- [x] TOTP input and operations — `matFormField` + `matInput`, `inputmode=numeric`, `maxlength=6`, `pattern=[0-9]*`, `autocomplete=one-time-code`, single `code` control (no email field), validators `required` + `/^\d{6}$/`, transient (never persisted; only a non-sensitive sessionStorage stale marker). `verifyTotpChallenge({ sessionId, code })` and `enrollTotp({ sessionId, code, idempotencyKey })` called with validated input. Verified by specs.
- [x] Outcome mapping — `AUTHENTICATED` stores the `ACTIVE` session and navigates to `/console`; `INVALID_OR_EXPIRED_PROOF` is disambiguated (finding 1 fix) — still `MFA_PENDING` stays with generic "Invalid code", clears the code, increments the local counter, and announces remaining attempts, with the fifth wrong code navigating to `/auth/sign-in`; `RATE_LIMITED` navigates immediately without counting; `SERVICE_UNAVAILABLE` stays with the unavailable copy and is not counted; `SESSION_EXPIRED`/`SESSION_REVOKED`/`UNAUTHENTICATED` navigate to `/auth/sign-in`. Verified by specs.
- [x] Transient states — duplicate submit guarded synchronously (in-flight second submit does not re-call); submit disabled and indeterminate progress bar shown while verifying/enrolling, re-enabled after; 15s abort/timeout sets `timedOut`, clears the code, does not count, and allows retry; validation blocks submission and shows the code error; stale-form marker is consumed on re-open and the code is empty. Verified by specs.
- [x] Enrollment flow — toggling to enrollment shows the `EmptyState` guidance, calls `enrollTotp` with a stable per-attempt idempotency key, and on success switches to challenge and verifies with the same code; enrollment failure stays with the failure and is not counted as a wrong code, with the same terminal disambiguation. Verified by specs.
- [x] Accessibility — autofocus/programmatic focus on the code, keyboard order (code → verify → mode toggle → return), `aria-live="polite"` live region with the challenge prompt and remaining-attempt count, `aria-label` on the code, attempt-count badge updates, no motion dependency. Verified by code review and the accessibility spec.
- [x] Presentation/primitives/i18n — full-viewport `PosCyberSurface` panel, `PageHeader`, `StatusBadge`, `EmptyState` for enrollment, retained admin email, recovery help copy; `shell.auth.phase00AdminMfa.*` strings added in en/id with matching keys. Responsive `max-w-md` layout. Verified by code review and specs.
- [x] `INVALID_OR_EXPIRED_PROOF` terminal handling (Round 1 finding 1) — fixed via `resolveProofFailure()`/`readSession`: still `MFA_PENDING` → count as a wrong code; `ACTIVE` → store updated and navigate `/console`; `LOCKED` → store updated and navigate `/signin:lock`; `EXPIRED`/`REVOKED`/`UNAUTHENTICATED`/not-found → store cleared and navigate `/auth/sign-in` with no retry; `readSession` throwing or returning null → counted (never falsely terminates a valid session). The same disambiguation applies to enrollment proof failures. The acceptance test passes; 108/108.

## Findings

Round 2 has no open findings. Round 1 finding 1 (`INVALID_OR_EXPIRED_PROOF` treated as a wrong code instead of being disambiguated) is fixed and verified: `resolveProofFailure()` re-reads the trusted session and routes by state, preserving the 5-failure escalation for genuine wrong codes while navigating for expired/revoked/unauthenticated/terminal sessions. The previously failing acceptance test now passes.

Everything else passed: guard/route wiring, numeric transient input, valid-code success, wrong-code counting and local fifth escalation, `RATE_LIMITED` escalation, offline no-count, session-ended codes navigation, duplicate-submit guard, loading/disabled/progress, validation, timeout/retry, stale-form re-open, enrollment flow/idempotency/enrollment failure, accessibility, primitives/i18n, and typecheck/lint/build.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Consider a distinct read-unavailable state/copy instead of silently counting when `readSession` throws; the current fallback counts to avoid false termination (accepted trade-off, documented by the developer).
- Clarify whether `SERVICE_UNAVAILABLE` must disable the primary action ("blocks verify") or may stay retryable without counting; the current implementation stays retryable and is not counted.
- A production `Phase00AuthRepo` adapter is still mock-only via `provideConsoleDataAccessMock`; pre-existing and outside this task's scope, but required before real use outside dev.
- `docs/roadmap/00-Auth/PLAN.md` item 6 should be ticked only after this task is committed/merged (roadmap/docs are Orchestrator-owned).