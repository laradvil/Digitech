# Review Checklist

> Written by the Reviewer.

**Branch:** `p0t7-console-ci-baseline`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of `.github/workflows/console-ci.yml`: valid YAML structure, triggers push/PR to `dev/v2`, `permissions: contents: read`, pnpm setup (packageManager present), Node 22 cache, frozen lockfile install, console-scoped lint (`@app/console,tag:scope:console`), explicit console spec files only, ephemeral `pnpm nx sync` workaround documented, production build only. No deploy/release steps; no excluded libs touched.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer. Programmer-reported (not rerun): lint 37 tasks passed; vitest `2 files / 4 tests passed`; production build exit 0, initial 807.53 kB, no budget warnings.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met: console-scoped CI workflow exists for push/PR to `dev/v2` with lint/test/build via pnpm/Nx; commands avoid excluded landing/popover/image-cropper; exact commands documented in summary; no unrelated refactors/excluded libs touched.
- [x] Project Contract and project rules followed (console-only scope, reuse existing targets/scripts, minimal deterministic workflow).
- [x] No secrets in the diff (static inspection).

## Findings

None.

## Suggestions

- Remove the ephemeral `pnpm nx sync` CI step once committed tsconfig project references are repaired (pre-existing issue; workflow comment already notes this).
- CI test step is intentionally explicit (2 console specs) to avoid picking up excluded popover specs; when console test surface grows, consider a console-scoped Vitest project/config or script to keep scope deterministic.
