# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/auth-domain-schemas`
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Plan B item 1 — schemas and inferred types exist for identity references, account/workspace/membership status, credential/TOTP metadata, session states, auth challenges/results, password-only lock/unlock, activation/bootstrap, recovery, revocation, and audit events across the five new modules.
- [x] Plan B item 2 — persisted/public result schemas are strict and reject password, activation code, TOTP secret/code, bearer token, Firebase SDK object, and provider-claim fields; secrets appear only in explicitly transient `*Input` schemas (19 persisted/result schemas covered by the regression suite).
- [x] Acceptance — Zod v4 conventions, `<Name>Schema` plus inferred `<Name>` exports, strict TypeScript/no `any`, 6-character-only password rule, password-only unlock, and existing `auth-credential.ts`/legacy workspace status/domain exports remain intact.
- [x] `nx run @console/domain:typecheck` — passes clean (`--skip-nx-cache`), including the new spec.
- [x] `nx run @console/domain:lint` — passes clean (`--skip-nx-cache`).
- [x] Email normalization regression — fixed to `.trim().toLowerCase()` before `.pipe(z.email())`; targeted spec 30/30 pass.

## Findings
- **Finding 1 — email schema did not normalize case (RESOLVED in round 2).** `auth-identity.ts` previously used `.lowercase()`, a Zod 4 validation check that rejected uppercase input such as `'  User@Example.COM '`; `EmailPasswordSignInInputSchema` therefore rejected valid mixed-case emails. The Programmer changed it to `.trim().toLowerCase()` before `.pipe(z.email())`. Re-verified with the regression assertions (30/30) and clean typecheck/lint; no residual issue.

## Suggestions
- Add chronological invariants for invitation timestamps (`issuedAt < expiresAt`; `consumedAt`/`revokedAt` after `issuedAt`) and membership/session timestamps; the current schemas enforce status/timestamp consistency but not ordering.
- Enforce `activeWorkspaceId === actor.workspaceId` for WORKSPACE actors in `ActiveSessionStateSchema`/`LockedSessionStateSchema` (only `ActorContextSchema` currently does), or document that the trusted boundary must revalidate.
- Consider rejecting `currentPassword === newPassword` in `PasswordChangeInputSchema` if the product requires an actual credential change.
- Audit metadata redaction is key-based only; values under benign keys are not inspected. Document writer responsibility or add value-level redaction at the trusted boundary.
- Confirm `AuthAuditOperationSchema` covers every membership role/grant change (the enum has transfer/permission operations but not explicit role/grant changes; `access-audit.ts` covers some).

## Verification / environment notes
- Targeted: `pnpm vitest run libs/console/domain/src/lib/schemas/auth-schemas.spec.ts` — 30/30 pass.
- Full `pnpm test` — 7 failed files / 6 failed tests; all pre-existing and unrelated to the auth schemas (missing `@shared/ui-common` aliases in users/orders specs, stale `dist/out-tsc` specs, popover TestBed instantiation error). The auth spec passes within the full run.
- `nx run @console/domain:build` is blocked by the pre-existing workspace-wide Nx TypeScript-sync guard (missing project references across many libs), not by the new schemas; the underlying `pnpm exec tsc --build tsconfig.lib.json --force` passes. The Orchestrator/developer should resolve the Nx sync separately.
