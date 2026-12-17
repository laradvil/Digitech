# Task Board

> Written by the Orchestrator.

## Active Task

**Branch:** `phase-00/nx-sync-and-tests`
**Base:** `phase-00/auth-domain-schemas`
**Roadmap reference:** Developer-directed maintenance task before continuing [Phase 00 — Auth, Section B](../../docs/roadmap/00-Auth/PLAN.md#b-provider-neutral-domain-and-api-contracts)

### Goal
Resolve the pre-existing Nx TypeScript sync drift and full-suite `pnpm test` failures so `pnpm nx sync --check`, `nx run @console/domain:build`, and `pnpm test` pass cleanly.

### Scope
- Sync Nx TypeScript project references (`tsconfig.json`, `apps/console/tsconfig.app.json`, and any other out-of-sync `tsconfig*.json` files) so `pnpm nx sync --check` passes.
- Update `vitest.config.mts` to:
  - exclude `dist/**` (preventing stale `dist/out-tsc/**/*.spec.js` files from being executed)
  - exclude `libs/shared/ui/popover/**` (unused UI component; do not modify `libs/shared/ui/popover`—revert any edits to it)
  - ensure workspace path aliases (including `@shared/ui-common` used by `users.page.spec.ts` and `order-payment-dialog.spec.ts`) resolve in Vitest.
- Preserve all existing application behavior and Phase 00 auth schemas.

### Acceptance criteria
- `libs/shared/ui/popover/**` is untouched (no changes in `git diff`).
- `pnpm nx sync --check` exits 0 with no missing/stale project references.
- `nx run @console/domain:build` passes.
- `pnpm test` passes with 0 failed test files and 0 failed tests (excluding `dist/**` and `libs/shared/ui/popover/**`).
- Approved by Reviewer and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
