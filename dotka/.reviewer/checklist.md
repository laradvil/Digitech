# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firestore-rules`
**Base:** `phase-00/firebase-auth-architecture` (`3083f30`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed round-2 changes (rules helper default-database paths, `package.json` devDependencies/`test:rules`, `pnpm-workspace.yaml` allowBuilds, Java 25 note); no application-code changes; the reviewer-owned `firestore.rules.e2e.ts` and `vitest.rules.config.mts` were re-run through the new script.
- [x] firebase.json — Auth (9099) + Firestore (8080) emulators on 127.0.0.1, `singleProjectMode`, and `firestore.rules` wiring match the task board; unchanged in round 2.
- [x] Rules matrix — helpers now use `/databases/(default)/documents/...`; `$(database)` remains only in the `match /databases/{database}/documents` binding. Default deny, zero client writes, TOTP-gated ADMIN, and tenant-constrained reads/queries are intact; no null-value errors.
- [x] Emulator-backed tests — `pnpm test:rules` with JDK 25 on PATH: 23/23 pass against the Firestore emulator (rules-unit-testing token overrides; Auth not started). Java 25 is required by firebase-tools 16 and is documented in the summary/skill config.
- [x] Test integration — `pnpm install --frozen-lockfile` clean; `pnpm test` 145/145; oxfmt/eslint clean on the new files; `@app/console` and `@app/landing` production builds green (56 tasks, 48 cached). devDependencies (`@firebase/rules-unit-testing@^6`, `firebase@^13.5.1`, `firebase-tools@^16`), the `test:rules` script, and allowBuilds entries are present.
- [x] Acceptance — rules matrix, emulator tests, existing builds/`pnpm test`, and reviewer approval are satisfied; no open findings.

## Findings (all resolved)

1. **Resolved — `firestore.rules` helper database path.** Round 1 unbound `$(database)` in the helpers caused 4 allowed-read failures. Round 2 now uses `/databases/(default)/documents/...` in the helpers, with `$(database)` only in the match binding; `pnpm test:rules` passes 23/23.
2. **Resolved — emulator test integration.** Round 2 added the test devDependencies, the `test:rules` script, and the transitive allowBuilds entries; `pnpm install --frozen-lockfile`, `pnpm test`, and the console/landing builds are green.

No other open findings.

## Suggestions (non-blocking, not fixed)

- Add a repo-level Java 25 prerequisite note (README or `test:rules` script comment) for CI reproducibility; the summary and `.agents/skills-config/firebase-emulator/config.json` already document it, but the script itself does not set `JAVA_HOME`.
- Start the Auth emulator too (`--only auth,firestore`) only if end-to-end Auth token issuance is desired; the current rules tests use rules-unit-testing token overrides, so Firestore alone is sufficient for rules coverage.
