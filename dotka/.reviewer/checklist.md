# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-verify-f4`
**Base:** `phase-00/frontend-auth-verify-f3` (`0905926`, approved)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Re-ran the verification matrix via `pnpm verify`: 4/4 steps passed. Typecheck pass, lint pass, build pass (42/42 app tasks incl. `@app/console`), Vitest 246/246 pass across 31 files. Ran three times: two consecutive green runs; one run had an intermittent 2-test flake in the hardened session-expired absolute/reschedule tests (they pass in isolation and in subsequent full runs). Added boundary tests: initial focus on the four previously unfocused pages (sign-in email, password-reset email, change-password currentPassword, admin-password-reset email), dialog label/live-region separation in the expired/denied panels (`aria-labelledby` → `#panelHeading`; the live region has no id), i18n completeness (en/id key parity, no empty values, no hard-coded sentences in the fixed pages), and density/responsive (pages use `min-h-dvh`/`max-w-md`, no fixed heights; global `data-density` hook in `m3.scss`/`index.html`). All pass.
- [x] Reviewed the diff: the four pages got `A11yModule` + `cdkFocusInitial` on the first field plus a `viewChild`/`effect` deterministic focus (sign-in email, password-reset email, change-password currentPassword, admin-password-reset email); the expired/denied panel dialog `aria-labelledby` now points to `#panelHeading` (the id moved from the sr-only live-region `<p>`, which has no id), so the dialog label and the polite announcement are distinct. No other app changes; the compliant-as-is areas (keyboard/focus on activation/admin-MFA/bootstrap/lock, one live region per outcome with `aria-hidden` ticking, no custom motion, global density via `ThemeService`/`data-density`, mobile-first templates) were audited and confirmed. No landing changes, no secrets, no Firebase SDK, no new dependencies.
- [x] Contract Compliance note present and matches. The fixes reuse the established focus patterns; the label/announcement separation and initial focus are correct; the i18n parity/no-empty/hard-coded scan and responsive/density scans pass.
- [x] Acceptance coverage: keyboard/focus (initial focus on the four fixed pages; existing keyboard/announcement tests), announcements not duplicated (panel label/live-region separation tests; one live region per outcome), reduced motion (no custom motion; global `prefers-reduced-motion`), responsive/density (scans; global density), i18n en/id completeness (parity/no-empty/hard-coded scan). 246/246 (with the intermittent flake re-run green).
- [x] Transience/no secrets: no secrets/landing changes.

## Findings

Round 1 has no open findings.

Both accessibility fixes are verified: the four pages focus their first field on init, and the expired/denied dialogs label via the heading while the live announcement is a distinct element (no double announcement). The new boundary tests (focus, label separation, i18n completeness, density/responsive) pass; the hardened session-expired flake re-ran green. The residual inline-outcome live regions/legacy lockscreen are scope notes, not findings.

## Suggestions / scope notes (non-blocking)

- The intermittent session-expired full-suite flake (2 tests) re-ran green; if it recurs, further harden the effect flushes. Non-blocking test-stability note.
- Inline unavailable/rate-limited outcomes render their own live region inside hosts' containers; legacy lockscreen/settings are outside the Phase 00 scope (F1 residual). Non-blocking scope notes.