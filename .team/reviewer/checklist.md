# Review Checklist

> Written by the Reviewer.

**Branch:** `p1t2-password-auth-ui`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of diff (3 lockscreen TS pages, 3 templates, 2 shell i18n files): password model intact (no PIN remnants), visibility toggle added consistently on sign-in/activation/lock screens, activation still code+set-password, unlock still password for current user. No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer; no spec files created/edited. Programmer-reported (not rerun): `@console/feature-lockscreen` lint passed; prod build exit 0 (807.53 kB, no budget warnings); existing vitest baseline 4/4 passed.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met: sign-in/activation/lock screens use password model with no PIN UI; password fields have accessible show/hide toggle (`type="button"`, `matIconButton`+`matIconSuffix`, `aria-pressed`, action `aria-label` via i18n, visibility icon state, disabled with form); default hidden, autocomplete/maxlength preserved; keyboard/focus native button semantics preserved.
- [x] Project Contract and project rules followed (console-only scope, reuse existing Material/Transloco/signal patterns, no new abstractions/deps/spec files).
- [x] No secrets in the diff (static inspection).

## Findings

None.

## Suggestions

- Non-blocking: `aria-pressed` + action-named `aria-label` is acceptable here (label announces action, pressed state exposed); if future a11y audit prefers, could switch to a static label + pressed-only state, but no change required now.
