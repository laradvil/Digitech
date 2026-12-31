# Review Checklist

> Written by the Reviewer.

**Branch:** `p1t3-lock-screen-switch-user`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of diff (auth contract + mock tablet-user storage, lockscreen page/template + signin prefill, new-order draft persistence/helpers, shell i18n en/id). No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer; no spec files created/edited. Programmer-reported (not rerun): lint 4/4 affected projects passed; prod build exit 0 (807.53 kB, no budget warnings); existing vitest baseline 4/4 passed.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met (static evidence): `AuthRepo.tabletUsers` (public profile only, no secrets) exposed; mock records/validates/dedupes/caps tablet users in localStorage on restore/sign-in/activation. Lock screen lists other tablet users and switch action signs out + routes to `/signin?identifier=` (prefilled); current-user unlock path unchanged. Cart draft persisted (Zod-validated, keyed by userId+workspaceId), restored for same owner (stock-clamped), cleared on different-owner load/mid-page owner change/successful save; `canDeactivate` allows navigation while locked so draft survives lock. Lock screen widget shows order id/item count/status + aggregates only (no customer details). Lock password input uses `autocomplete="off"`.
- [x] Project Contract and project rules followed (console-only scope, provider-neutral contract, Zod validation, reuse existing patterns, no new deps/spec files).
- [x] No secrets in the diff (static inspection; tablet-user record stores id/handle/displayName/avatarUrl only).

## Findings

None.

## Suggestions

- Non-blocking: if products load as empty/unavailable during restore, pending draft lines are dropped and the save effect may overwrite the stored draft with header-only content. Low-risk in mock mode; consider keeping pending lines until a non-empty catalog restore succeeds if this becomes an issue.
- Non-blocking: different-user draft is cleared on next new-order page load (safe, user never sees it) rather than at sign-in time; this meets the stated rule but leaves stale storage briefly until new-order is opened.
