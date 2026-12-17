# Task Board

> Written by the Orchestrator.
> **Developer pause note:** Pause after all of Phase 00 Section B (items 1–10) is finished; remind the developer twice when Section B is complete before starting Section C.

## Active Task

**Branch:** `phase-00/auth-repo-contracts`
**Base:** `phase-00/nx-sync-and-tests`
**Roadmap reference:** [Phase 00 — Auth, Section B items 3–6 (Provider-neutral domain and API contracts)](../../docs/roadmap/00-Auth/PLAN.md#b-provider-neutral-domain-and-api-contracts)

### Goal
Define the provider-neutral Phase 00 auth repository operations, typed failure/result contracts, idempotency/concurrency semantics, trusted actor/workspace resolution contracts, and deny-by-default authorization rules, while keeping existing `AuthRepo` and console behavior intact.

### Scope
- Add additive Phase 00 auth repository contract(s) under `libs/console/data-access/src/lib/repos/` (exported from `libs/console/data-access/src/lib/repos/index.ts`), plus any supporting domain result/authorization/idempotency schemas or evaluators under `libs/console/domain/src/lib/`.
- Cover:
  - Repository operations with Zod-validated inputs/results and typed bounded failures (`AuthFailure` / discriminated `AuthOperationResult<T>`), covering sign-in, `ADMIN` TOTP enrollment & challenge, password change (with current-password reauthentication), lock/unlock (password-only), sign-out, session read/refresh/revocation, first-`ADMIN` bootstrap, invitations (issue/revoke/reissue/consume), password reset, workspace access transfer, `ADMIN` support recovery, and membership suspend/revoke.
  - Idempotency and concurrency behavior (e.g., idempotency key / expected state or version checks, commit-time recheck of actor authority and current state) for enrollment, activation, recovery, membership changes, and session revocation.
  - Trusted actor resolution contract: actor identity resolved solely from a verified session/token at the trusted boundary, never from caller-supplied user ID or role.
  - Workspace resolution and membership checks on every protected operation (`activeWorkspaceId` is context, not authority).
  - Deny-by-default authorization contract keeping platform-wide `ADMIN` privileges separate from selected-workspace permissions (`ADMIN` global write authority with mandatory audit; `OWNER` scoped to owned workspaces only, cannot grant `ADMIN` or affect other workspaces, cannot remove/suspend last active `OWNER`).
- Preserve existing `AuthRepo` (`auth.repo.ts`), `access-evaluator.ts`, and console app compatibility.
- Note: Also ensure any newly added or touched Phase 00 files pass `oxfmt` formatting.

### Acceptance criteria
- Provider-neutral contracts contain zero Firebase SDK types or provider-specific claims.
- All repository operation inputs/outputs and typed failures align with the Phase 00 Zod schemas in `libs/console/domain`, `docs/roadmap/00-Auth/CONTRACT.md`, and `docs/roadmap/00-Auth/POLICY.md`.
- Strict TypeScript (no `any`), clean `nx run @console/domain:typecheck`, `nx run @console/data-access:typecheck` (or `build`), `lint`, and `pnpm test`.
- Approved by Reviewer (including unit tests for the new domain authorization/resolution/idempotency contracts) and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
