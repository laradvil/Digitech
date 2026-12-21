# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-rate-limited`
**Round:** 1

### Contract Compliance

- Reuse order: the surface follows `FRONTEND-SCREENS.md` §3.10, `FRONTEND-STATE-MACHINE.md` §5.10 and `POLICY.md` §6; it reuses the §3.9 unavailable-outcome pattern (shared inline component tied to the triggering control, `StatusBadge`, single polite live-region announcement, deterministic heading focus once per appearance without refocusing while typing) and the existing per-page cooldown machinery (`cooldownSeconds` signal + `startCooldown` honouring `retryAfterSeconds` with the established 60-second fallback) already present on activation/bootstrap/password pages. No new auth abstractions, no Firebase SDK, no locally synthesized codes: the countdown is presentation-only over the boundary's `retryAfterSeconds`, and submits stay disabled until it elapses so a retry cannot bypass the boundary. Distinct from `SERVICE_UNAVAILABLE` (§3.9), `SESSION_EXPIRED` (§3.7), `SESSION_REVOKED` (§3.8) and `INVALID_OR_EXPIRED_PROOF` (unchanged everywhere).
- Tailwind v4 primary: all layout/spacing/typography uses Tailwind v4 utilities; no new custom CSS and no new custom class names.
- Material controls per mapping: the surface itself has no submitting operation; hosts keep their existing Material submit controls, disabled during cooldown. Shared primitive `StatusBadge` reused (the §3.10 mapping lists `StatusBadge` only).
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Created the shared rate-limited outcome (`libs/console/feature/auth/src/lib/rate-limited/rate-limited-outcome.ts|html`, selector `pos-console-feature-auth-rate-limited-outcome`, exported from the feature `index.ts`, plus exported `RATE_LIMITED_FALLBACK_SECONDS = 60`): inline surface tied to the triggering control (`seconds` input; `null` hidden, `0` shows the generic badge with no countdown). Renders generic `StatusBadge` copy honoring the remaining seconds, with heading focus once per appearance and a single polite live-region announcement; the ticking countdown badge is wrapped `aria-hidden` so per-second updates are not announced. No submitting operation, no locally synthesized codes, no cause inference.
- Wiring (badge + separate cooldown badge replaced by the shared surface, existing host cooldown signals/guards retained): activation, bootstrap (both steps), change-password, admin password reset, self-service password reset.
- Sign-in: replaced the static computed cooldown with a real countdown (`cooldownSeconds` signal + timer, `RATE_LIMITED_FALLBACK_SECONDS` when `retryAfterSeconds` is absent); submit is now disabled until the countdown elapses (previously enabled) and re-enabled afterwards. §3.1 offline `retryBlocked` behaviour unchanged and distinct.
- Lock overlay: added cooldown state (submit disabled while counting) for revalidation/session `RATE_LIMITED` outcomes; an unlock-attempt `RATE_LIMITED` is treated as an escalated lockout - password cleared, store cleared, land on sign-in - mirroring admin-MFA verify and the existing five-failure escalation.
- Admin-MFA: enrollment `RATE_LIMITED` now starts a cooldown (`busy` includes it, submit disabled until elapsed); verify `RATE_LIMITED` keeps its existing escalated sign-in navigation.
- i18n: added `shell.auth.phase00RateLimited.*` strings (en/id). Invitation reissue has no Phase 00 frontend surface in this codebase, so nothing to wire there (noted for the Reviewer).

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

### Notes for Reviewer

- Announcement-once mechanics: the shared surface renders its live-region announcement only on appearance, and the ticking countdown badge is wrapped `aria-hidden` so per-second updates inside host live regions are not announced. Focus moves to the outcome once per appearance (same viewChild-availability pattern as the §3.9 fix).
- Behaviour changes to review: sign-in now counts down and disables submit during `RATE_LIMITED` (previously static copy, submit enabled); lock-overlay unlock `RATE_LIMITED` is treated as an escalated lockout (clear + sign-in, mirroring admin-MFA verify and the existing five-failure escalation) rather than a staying-locked badge; admin-MFA enroll `RATE_LIMITED` now starts a cooldown. Existing specs asserting the old behaviours will need updating.
- Invitation reissue has no Phase 00 frontend surface in this codebase (no reissue page/route), so there is nothing to wire for it; the shared surface is the reusable piece for a future surface.

Next: Reviewer - review Round 1.
