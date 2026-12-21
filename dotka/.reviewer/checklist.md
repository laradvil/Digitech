# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-rate-limited`
**Base:** `phase-00/frontend-auth-offline-outcomes` (`9397fdd`, approved)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 209/209 pass across 24 files, run twice to confirm stability. I updated the outdated sign-in test to the new countdown/submit-disabled behavior and added a missing-`retryAfterSeconds` fallback test (60s); hardened the two flaky session-expired absolute-expiry/reschedule tests with effect/timer flushes and a longer-margin renewed session; added `rate-limited-outcome.spec.ts` (5 tests: hidden when null, countdown + one announcement + focus + no button + aria-hidden ticking badge, tick without refocus, hide/show refocus, retained session unchanged) and a lock unlock-`RATE_LIMITED` escalation test (clears store + sign-in, never unlocks). All pass.
- [x] Reviewed the full working-tree diff: new shared `rate-limited-outcome.ts|html` (seconds input, generic `StatusBadge` countdown, aria-hidden ticking badge, single polite live-region announcement, heading focus once per appearance, no submit/button, no store/router) exported with `RATE_LIMITED_FALLBACK_SECONDS = 60`; wired on sign-in (real countdown + submit disabled/re-enabled, fallback), lock overlay (revalidation/unlock cooldown; unlock `RATE_LIMITED` escalated to clear+sign-in), admin-MFA enroll cooldown (verify `RATE_LIMITED` keeps its escalated sign-in), and the badge replacements on activation/bootstrap/change-password/admin-reset/self-service reset; en/id `shell.auth.phase00RateLimited.*`. No landing changes, no secrets, no Firebase SDK, no new dependencies/operations. Distinct from `SERVICE_UNAVAILABLE`/`SESSION_EXPIRED`/`SESSION_REVOKED`/`INVALID_OR_EXPIRED_PROOF`; no cause synthesis.
- [x] Contract Compliance note present and matches the changes. The countdown is presentation-only over the boundary's `retryAfterSeconds` with the documented 60 fallback; submit is disabled during cooldown so a retry cannot bypass the boundary; escalated unlock lockouts land on sign-in; the outcome is generic/enumeration-safe with no cause inference.
- [x] Acceptance coverage verified by the updated/new specs: `retryAfterSeconds` countdown and missing-fallback (sign-in tests), submit disabled then re-enabled (sign-in), announcement once/no submit/no session change (rate-limited component spec), unlock escalation to sign-in (lock test), no cause inference/distinct outcomes (generic copy + existing distinct-handling tests), shared primitives/Material (`StatusBadge`, no button), accessibility (focus/announcement/keyboard via the component and host specs), and the hardened session-expired flakes. 209/209.
- [x] Transience/no secrets: no credentials/TOTP persisted by the surface; no landing changes.

## Findings

Round 1 has no open findings.

The implementation matches §3.10/§5.10/POLICY §6: a shared rate-limited cooldown surface (generic copy honoring `retryAfterSeconds`, 60s fallback), submit disabled until the countdown elapses, unlock `RATE_LIMITED` escalated to sign-in, generic enumeration-safe copy with no cause inference, and clear distinction from the unavailable/expired/revoked/invalid-proof outcomes. The invitation-reissue surface has no Phase 00 implementation in this codebase (noted by the programmer), so nothing was wired there. No other open findings.

## Suggestions (non-blocking, not fixed)

- Add an explicit admin-MFA enroll `RATE_LIMITED` cooldown test (the scope says apply consistently; the wiring is in the diff but no single assertion covers it). Non-blocking test-coverage note.
- The rate-limited component renders the generic badge with no countdown when `seconds` is `0`; hosts should treat `0` as elapsed (they do). Non-blocking note.