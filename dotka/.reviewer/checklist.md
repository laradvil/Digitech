# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-session-expired`
**Base:** `phase-00/frontend-auth-bootstrap` (`2086574`, approved)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 183/183 pass across 21 files. All three Round 1 gap tests now pass (idle lock, change-password, admin-password-reset), along with the 9/9 panel spec, the updated bootstrap startup-fallback tests, and the updated lock-overlay 12h-expiry test.
- [x] Reviewed the Round 2 diff: shared `toExpiredSessionState()` derivation (ACTIVE/LOCKED → EXPIRED, EXPIRED passes through, else null) reused by the idle lock and both password pages; `auth-idle-lock.ts` sets the store `EXPIRED` from the session captured at check entry on `SESSION_EXPIRED` and still clears for `SESSION_REVOKED`/`UNAUTHENTICATED`; `change-password.page.ts`/`admin-password-reset.page.ts` set `EXPIRED` and return (no clear+navigate) with the panel embedded per-surface in their templates (these routes are outside `ShellLayout`, which only wraps `/console/**`). `SESSION_REVOKED`/`UNAUTHENTICATED` behavior unchanged on both pages. No other behavior changed; suggestions left untouched.
- [x] Contract Compliance note present and matches the changes. The panel remains store-driven and presentation-only (`evaluateAuthSessionAge`/`AUTH_SESSION_MAX_AGE_MS`, same-session-id re-check); the idle lock and password pages now feed it the `EXPIRED` state instead of clearing/navigating. The shell-hosted panel still handles `/console/**` and the lock overlay; the two embedded panels handle the outside-shell password pages.
- [x] Acceptance coverage verified by the updated/new specs: idle lock `SESSION_EXPIRED` → `EXPIRED` (not cleared); change-password/admin-password-reset `SESSION_EXPIRED` → `EXPIRED` with no silent navigation, while `SESSION_REVOKED`/`UNAUTHENTICATED` still clear+navigate; panel 9/9 (EXPIRED latch/capture email/clear store/one sign-in action/no unlock; offline absolute 12h; LOCKED expiry; no latch on REVOKED/UNAUTHENTICATED/MFA_PENDING; heading focus + single live region; absolute not extended by activity; reschedule for a renewed session); lock overlay 12h → EXPIRED/no navigate; bootstrap startup EXPIRED restore / clear when readSession cannot confirm / clear on rejection. 183/183 pass.
- [x] Shared primitives/Material mapping unchanged and correct (`PageHeader`, `StatusBadge`, `EmptyState`, `PosCyberSurfaceDirective`; single `matButton` action); accessibility (CDK trap, heading focus, single polite live region, keyboard, no motion) verified by the panel spec. No landing changes, no secrets, no Firebase SDK, no new dependencies.
- [x] Transience/no secrets: the panel captures the expired email only for display and clears the store/persisted id on latch; the password pages do not persist passwords/TOTP; the embedded panels clear the store on latch.

## Findings

Round 2 has no open findings.

Round 1 Findings 1-3 are fixed and verified: the idle-lock scheduler and both password-reset pages now transition `SESSION_EXPIRED` to the store `EXPIRED` state (via the shared `toExpiredSessionState` derivation) and render the session-expired panel (shell-hosted for `/console`/lock overlay; per-surface embedded for `/auth/change-password` and `/auth/admin-password-reset`, which are outside `ShellLayout`) instead of clearing/navigating. `SESSION_REVOKED`/`UNAUTHENTICATED` retain the clear+sign-in behavior. No other open findings.

## Suggestions (non-blocking, not fixed)

- The panel's dialog `aria-labelledby` points to the same sr-only `role="status"` element used for the announcement, which some screen readers may announce twice (dialog label + live region). Consider a separate visually hidden heading for the dialog label and keep the live region for the announcement. Non-blocking a11y polish.
- The presentation-only timer uses `setTimeout`; background-tab throttling can delay the panel past the absolute instant. This is a browser limitation; the boundary remains authoritative. Non-blocking.
- The bootstrap `readSession` fallback assumes a promise (the repo contract); the original spec's bare `vi.fn()` returned undefined and bypassed the inner catch. I updated that test to resolve a non-EXPIRED result and added EXPIRED-restore and rejection cases. If you want defensive coverage for a non-promise/throwing `readSession`, guard it and clear; not required by the contract.