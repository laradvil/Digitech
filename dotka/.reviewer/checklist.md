# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/auth-repo-contracts`
**Base:** `phase-00/nx-sync-and-tests`
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — all staged, unstaged and untracked changes reviewed; reviewer changed no application code (added one test file only).
- [x] Domain typecheck — `pnpm exec nx run @console/domain:typecheck --skip-nx-cache` passes cleanly.
- [x] Data-access typecheck — `pnpm exec nx run @console/data-access:typecheck --skip-nx-cache` passes cleanly (through the `@console/domain` dependency).
- [x] Lint — `@console/domain:lint` and `@console/data-access:lint` pass.
- [x] Formatting — `oxfmt --check` passes on all new/touched Phase 00 files; `git diff --check` clean.
- [x] Tests — full `pnpm test`: 5 test files, 67/67 tests pass.
- [x] Reviewer unit tests — `libs/console/domain/src/lib/auth-authorization.spec.ts` (30 tests) passes in-tree, covering `resolveTrustedActor`, `authorizeAuthAction`, `evaluateStateExpectation`, `isLastActiveOwner`, operation-input strictness/bounded failures, and the result factory.
- [x] Scope coverage — 23 provider-neutral operations; idempotency keys on state-changing operations; trusted actor resolution; workspace context revalidation; deny-by-default; last-owner `CONFLICT`; second-person support recovery; transfer-permission gate; `ADMIN` write audit flag. No Firebase SDK types in new contracts (grep confirms only doc-comment mentions).
- [x] Acceptance — clean typechecks, lint/format, 67/67 tests, and reviewer approval met.

## Findings (round 1 — both resolved and re-verified in round 2)

1. **`libs/console/domain/src/lib/schemas/auth-operation.ts` — wrong schema module for invitation enums (RESOLVED).**
   - Fix: `InvitationPurposeSchema`/`InvitationStatusSchema` are now imported from `./auth-invitation`; the remaining imports still come from `./auth-identity`.
   - Verification: domain and data-access typechecks pass; `IssueInvitationOperationInputSchema` builds with a real `purpose` schema and its strictness tests pass.

2. **`libs/console/domain/src/lib/auth-authorization.ts` — `REVOKE_SESSION` did not bind `targetMembership` to `targetUserId` (RESOLVED).**
   - Fix: before the owner/admin branches, the evaluator denies `FORBIDDEN` when both `targetMembership` and `targetUserId` are present and `targetMembership.userId !== targetUserId`.
   - Verification: the previously failing regression test now passes; full suite is 67/67.

No open findings.

## Suggestions (non-blocking, not fixed)

- Consider adding expected status/`updatedAt` to enrollment, bootstrap, support-recovery, and invitation-consumption inputs so commit-time state conflicts are explicit; idempotency keys cover replays, but concurrent first-use guards are delegated to adapter atomicity. Accepted as adapter-enforced for this contract task.
- `makeAuthOperationResultSchema` is a `z.union` rather than a schema-level discriminated union (documented design choice); the exported `AuthOperationResult<T>` type remains discriminated. No action needed unless consumers require a discriminated schema.
- Ensure adapters never emit `SESSION_LOCKED` for credential-verification attempts; it is reserved for locked-session resolution.