# Review Checklist

> Written by the Reviewer.

**Branch:** `p1t6-persist-mock-db`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of diff (`console-data-provider.ts` dev flag, `mock-data.config.ts` reset hook/doc, `mock-database.ts` safe hydrate fallback). No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer; no spec files created/edited. Programmer-reported (not rerun): lint `@console/shell` + `@console/data-access-mock` passed; prod build exit 0 (807.53 kB, no budget warnings); existing vitest baseline 4/4 passed.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met (static evidence): dev mock provider enables `persistDb: true` (prod provider unchanged) so existing snapshot write/restore plumbing persists across reloads. Corrupt/old-shape restored snapshots that fail hydrate are caught, removed, and DB falls back to seed (missing/unparseable already return null from `readSnapshot()`); startup remains non-blocking. Dev reset exposed as `__resetMockDb()` only when persistDb enabled.
- [x] Project Contract and project rules followed (console-only scope, reuse existing persistence/reset mechanisms, no new deps/spec files/UX).
- [x] No secrets in the diff (static inspection).

## Findings

None.

## Suggestions

- Non-blocking: if `hydrate()` fails on the seed itself (should not happen), the catch would retry seed hydrate and throw; acceptable since seed validity is a build-time invariant. No change needed.
