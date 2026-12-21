# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-verify-f4`
**Round:** 1

### Contract Compliance

- Reuse order: this is an audit task against `PLAN.md` Section F item 6 and `FRONTEND-SCREENS.md` §2 (keyboard/focus/screen-reader/reduced-motion/mobile-first/loose-compact/localized copy on every screen). Fixes reuse the established patterns from the already-compliant surfaces: CDK `cdkFocusInitial` + deterministic programmatic focus (`viewChild` + effect) from activation/admin-MFA/lock/bootstrap, and the panels' existing heading/live-region structure. No new abstractions; no Firebase SDK.
- Tailwind v4 primary / Material / shared primitives unchanged - no styling or markup-structure changes beyond focus/target attributes described below.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (reviewer-owned verification).

### Changes

- Audit performed; two accessibility fixes applied (below).

### Audit Notes

Files/areas checked: every Phase 00 auth surface in `libs/console/feature/auth` (sign-in, admin-MFA, activation, bootstrap, lock overlay, self-service/change/admin password pages, expired/denied/unavailable/rate-limited/unavailable-service panels), i18n catalogs (`apps/console/public/i18n/shell/en.json|id.json`), global reduced-motion/density styles (`apps/console/src/styles`, `m3.scss`, `ThemeService`), and shell overlay hosting.

**Compliant as-is (no change):**
- Keyboard/focus on activation, admin-MFA, bootstrap, lock overlay (CDK trap + `cdkFocusInitial` + deterministic programmatic focus), and on all outcome panels (trap, heading focus once per appearance, keyboard-operable single actions, `aria-pressed` password reveals, native Material controls in DOM order). Dialog/overlay semantics (`role="dialog"`, `aria-modal`, labelled sections) are present on lock/expired/denied/unavailable-service panels.
- Announcements: exactly one polite live region per outcome surface (status badges themselves are not live regions; ticking rate-limit countdown is `aria-hidden` so it is not re-announced); admin-MFA announces remaining attempts without per-second chatter.
- i18n: script-verified completeness - all 190 `shell.auth.*` keys used in templates/TS (including dynamic `labelKey` strings) exist in BOTH en and id, en/id key sets are identical, no empty values, and no hard-coded user-facing strings in any auth template (grep-verified). Numbers interpolate through Transloco params.
- Reduced motion: auth surfaces define no custom keyframes/transitions; the only motion is Material progress/ripple and shell view transitions, the latter already disabled under `prefers-reduced-motion` in global styles. No motion-dependent state anywhere.
- Responsive/density: all surfaces use the same mobile-first pattern (`min-h-dvh` centered column, `max-w-md`, `px-4 sm:px-8`) with no fixed heights that compact density could clip; density itself is applied globally via `ThemeService` (`data-density` on `<html>`, compact Material spacing in `m3.scss`), which the Material/shared primitives on these surfaces inherit.

**Findings fixed:**
1. **Missing initial focus on four pages.** Sign-in, self-service password reset, change-password, and admin-password-reset had neither `cdkFocusInitial` nor programmatic focus (focus landed on `<body>`), unlike every other auth surface. Fixed with the established pattern: `A11yModule` + `cdkFocusInitial` on the first field plus a `viewChild`+`effect` deterministic focus (email/current-password input).
2. **Dialog label double-announcement risk (expired/denied panels).** Each panel's `aria-labelledby` pointed at the same sr-only element used as the polite live-region announcement, so screen readers could announce the outcome twice (dialog label + live region). Fixed: the label id now sits on the heading container (`#panelHeading`, which contains the `PageHeader` title), and the announcement paragraph carries no id - label and live announcement are distinct, matching the lock overlay's separate heading pattern.

**Residual notes (audited, not changed):** inline unavailable/rate-limited outcomes render their own single polite live region inside hosts' existing live containers; the announcement text is static per appearance (countdown ticks are `aria-hidden`), so no repeated announcements occur. Legacy lockscreen/settings surfaces are outside the Phase 00 audit scope (F1 residual).

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

Next: Reviewer - review Round 1.
