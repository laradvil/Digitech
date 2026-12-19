# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-lock-unlock`
**Base:** `main` (`f919c95`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Re-ran verification — `nx typecheck` @console/feature-auth, @console/data-access, @console/shell: pass. `nx build` @console/feature-auth and @app/console: pass (42/42 app tasks). `nx lint` @console/feature-auth, @console/shell, @app/console, @console/data-access: pass (0 errors; warnings only). `vitest run libs/console/data-access libs/console/feature/auth`: 87/87 pass across 10 files. The Round 1 typecheck/build blocker is gone: `auth-idle-lock.ts:86-89` sends a stable `idempotencyKey`, and the overlay is lazily mounted from the shell so the app build is green.
- [x] Contract Compliance note present and matches the changes: shared `AuthSessionStore`/`Phase00AuthRepo` boundaries, `evaluateAuthIdleLock`/`evaluateAuthSessionAge` reuse, Material controls, Tailwind v4 with the one shell rule for the locked outlet, no Firebase SDK, no landing changes, no secrets. Reviewed the full diff (staged/unstaged/untracked), not just the summary.
- [x] Reviewer tests — fixed `lock-overlay.page.spec.ts:382` (undefined `page`; now uses the fixture instance) and added 4 tests: loading/disabled submit, timeout + retry without escalation, stale-password clearing on re-open, and offline `SERVICE_UNAVAILABLE` showing the unavailable copy while staying locked. Added `order.store.spec.ts` covering order list/stats pause while locked and resume on unlock. Lock specs: 19/19; full auth/data-access suite: 87/87.
- [x] Overlay architecture — renders only while the store session is `LOCKED`, shows the retained email, password-only `matFormField`+`matInput` (no email), no dismiss, unlock/sign-out, blurs/fades the mounted route content via `pos-route-outlet-locked`, and is mounted by the shell layout (`ngComponentOutlet`, lazy import, not a route). Verified by code review and passing specs.
- [x] Idle timer — `AuthIdleLockScheduler` polls every 15s, passes a stable `idempotencyKey` to `lockSession`, stores the `LOCKED` result at the 15-minute threshold, stops locking when not `ACTIVE`, and retains `ACTIVE` on lock failure. Fresh/non-ACTIVE/failure paths and the idempotency key pass.
- [x] Password-only unlock — calls `unlockPassword({ sessionId, password })`, has only a password control, clears the password after failure/success/timeout, and never persists it. Verified.
- [x] 5-failure escalation — only `INVALID_CREDENTIALS` increments; four wrong passwords stay locked and the fifth navigates to `/auth/sign-in` after clearing the store. Offline `SERVICE_UNAVAILABLE` never increments (5 offline attempts stay locked). Verified.
- [x] Session expiry — the local 12-hour check runs on the periodic timer and pre/post-unlock `refreshSession` terminal handling navigates to sign-in; remote revocation while locked is handled by the 15s `readSession` check. Expired/revoked sessions clear the store and navigate. Verified.
- [x] Offline — a single `SERVICE_UNAVAILABLE` stays locked with the "Service unavailable" copy; repeated offline attempts do not escalate; a pending unlocked session can be retried with the same refresh idempotency key. Verified.
- [x] Pre/post-unlock revalidation — `refreshSession` runs before the credential attempt (advisory) and after `UNLOCKED` before restoring content; a terminal post-unlock result clears the store and navigates. Verified (call-order and revoked-post-unlock tests).
- [x] Accessibility — autofocus/programmatic focus on the password, keyboard order (password → reveal → unlock → sign out), `aria-live` for the lock event/reason/email and every outcome, toggle `aria-pressed`/labels, and reduced motion (no transition; N/A). Verified by code review and the accessibility spec.
- [x] Scope gaps — background order list/stats polling pauses while locked and resumes on unlock (`OrderStore` enabled/params gated on `backgroundRefreshEnabled`); stale-form detection clears a leftover password on re-open and reports it. Both covered by new specs. Manual "Lock terminal" is optional per scope and not implemented (accepted).

## Findings

Round 2 has no open findings. Round 1 findings 1–6 are fixed and verified:
1. Build/typecheck blocker (missing `idempotencyKey`, workspace out of sync) — fixed with a stable key and lazy overlay mount; typecheck/build/lint green.
2. Offline attempts escalating — fixed (only `INVALID_CREDENTIALS` counts; offline stays locked and shows unavailable).
3. No pre-unlock trusted revalidation — fixed (`refreshSession` before the credential attempt).
4. Post-unlock terminal revalidation ignored — fixed (terminal result clears the store and navigates to sign-in).
5. No lock-event announcement — fixed (polite live region with reason and retained email on render, plus outcomes).
6. Background refresh pause / stale form not implemented — fixed (`OrderStore` gating; stale-password clear/report on re-open).

Everything else passed: overlay architecture/state retention, password-only transient password, wrong-password escalation, local/remote expiry, sign-out, duplicate-submit guard, idle fresh/non-ACTIVE/failure paths, and lint/typecheck status.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Consider asserting the reduced-motion/no-transition status explicitly if a transition is added later.
- A production `Phase00AuthRepo` adapter is still absent (mock only via `provideConsoleDataAccessMock`); pre-existing and outside this task's scope, but required before real use outside dev.
- `docs/roadmap/00-Auth/PLAN.md` item 5 is ticked in the working tree before this task is committed/merged; the Orchestrator should tick it only after merge (roadmap/docs are Orchestrator-owned).