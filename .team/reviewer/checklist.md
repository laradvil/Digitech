# Review Checklist

> Written by the Reviewer.

**Branch:** `p1t1-password-auth-contract`
**Base:** `dev/v2`
**Reviewed round:** 2
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Round 1: static inspection of full diff (domain schema/constants, auth/user-management contracts, mock DB/repos/seeds, QA config, lockscreen/users TS+templates, i18n en/id, spec diff); confirmed no PIN identifiers remain in `libs/console`, `apps/console`, `test`. Round 2: verified template-only fix in 3 lockscreen HTML files (`maxlength="128"`, PIN `pattern` removed, `type="password"`/autocomplete preserved); no leftover `maxlength="6"`/`pattern="[0-9]{6}"`/`inputmode="numeric"` in lockscreen/i18n. No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer. Programmer-reported (not rerun): Round 1 lint 6/6 affected projects passed; vitest `2 files / 4 tests passed`; prod build exit 0 (807.53 kB). Round 2 `@console/feature-lockscreen` lint passed; prod build exit 0 (807.53 kB).
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met: no PIN-based auth contract remains in active console auth flow; mock password sign-in/activation (code + set password) and lock/unlock paths wired; domain/data-access provider-neutral + Zod-validated; affected verification reported; no excluded libs touched.
- [x] Project Contract and project rules followed (console-only, reuse existing patterns, strict TS/Zod, no unrelated refactors). F1 covered by explicit developer decision/standing rule recorded on task board.
- [x] No secrets in the diff (static inspection; seed passwords are documented dev/mock fixtures, hashes only persisted).

## Findings

- [x] **F1 (resolved, developer decision):** `libs/console/feature/users/src/lib/users.page.spec.ts` minimal 3-literal rename (test title, `initiatePinReset`→`initiatePasswordReset`, reason key). Developer explicitly approved and recorded standing rule on task board (2026-12-31, "Developer (P1T1 F1 / standing rule)"): existing specs may be minimally adjusted when required by task changes; never introduce new spec files. No further spec edits.
- [x] **F2 (resolved, Round 2):** PIN-era `maxlength="6"`/`pattern="[0-9]{6}"` removed from password inputs in `libs/console/feature/lockscreen/src/lib/{signin,activate,lockscreen}.page.html`; `maxlength="128"` aligned with `PASSWORD_MAX_LENGTH`; `type="password"` and autocomplete preserved.

## Suggestions

- Non-blocking: persisted mock DB snapshots (`console.mockDb.v1`) may still contain old `pinCredentials` key; fresh/reset snapshot uses `passwordCredentials` (dev/mock-only, as noted by Programmer). Consider QA note/reset if testing against an old local snapshot.
