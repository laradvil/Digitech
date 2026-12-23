# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/dev-testing-controls`
**Base:** `phase-00/Manual-Testing` (`b574880`)
**Reviewed round:** 4
**Status:** `APPROVED`

## Checks

- [x] Verification matrix `pnpm verify`: typecheck ✔, lint ✔, build ✔ (production configuration, initial total 1.29 MB), tests 263/263 across 35 files. One run showed the known intermittent session-expired specs failing (2 tests); they pass on re-run.
- [x] Production build independently re-run uncached (`nx build @app/console --configuration=production`): 42/42 tasks, initial total **1.29 MB** (under the 1.50 MB maximumError; the 1.00 MB warning budget is still exceeded - the base commit warns too at 1.46 MB).
- [x] Production bundle inspection of `dist/apps/console/browser`: 0 files contain `pos-dev-testing-panel`, `owner@phase00.example.test`, `owner-password`, `admin-password` or `MOCK_PHASE00`; `index.html` loads only `main-*.js`. The only remaining dev-related text is the `devTesting` label block in the i18n JSON assets (plain UI strings, no panel code or credentials).
- [x] Development build still works (`nx build @app/console --configuration=development`): the panel is confined to `chunk-H2NLDUXX.js` and `main.js` has 0 matches, so the production-only replacements did not remove the dev panel.
- [x] Round 3 findings: the initial-bundle regression is resolved by excluding the dev mock layer from production (1.67 MB -> 1.29 MB); production exclusion is now verified in the emitted output, not just claimed.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria: panel appears across routes in the dev mock app and is absent from the production output; offline toggle wired to `MockPhase00AuthRepo.setOnline`; all nine seeded accounts with role labels and admin TOTP hints; transient prefill only; accessibility (labelled Material controls, aria-expanded, live region, collapsible); tests cover gating, toggle wiring and prefill; no landing changes.
- [x] No secrets added (the panel reuses the already-seeded fake dev credentials, now excluded from production); no `apps/landing` or `libs/landing/**` changes.

## Findings

Round 3 findings, both verified fixed:

1. [x] Initial-bundle regression: production total 1.29 MB, build passes.
2. [x] Production exclusion: verified by grep on the emitted production output (panel selector, seeded email and passwords absent; index loads only `main.js`).

Round 4 has no open findings.

## Suggestions / scope notes (non-blocking)

- The `devTesting` translation labels still ship in the production i18n assets; harmless strings, but they could be trimmed if a strictly minimal production asset set is wanted.
- The initial-bundle warning budget (1.00 MB) is still exceeded at 1.29 MB; it was already exceeded on the base commit (1.46 MB), so not caused by this task.
- The intermittent session-expired specs (`does not extend absolute expiry on activity`, `re-schedules for a renewed session and does not expire the old id`) remain flaky; worth stabilising separately.
