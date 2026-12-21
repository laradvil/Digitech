# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-access-bridge`
**Base:** `main` (`6b882fd`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Verification matrix `pnpm verify`: 4/4 steps passed. Typecheck ✔, lint ✔, build ✔, tests 253/253 across 33 files.
- [x] The three-project suite (`vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth`) was repeated four times: three runs 253/253; one run 252/253 with the pre-existing intermittent session-expired test "re-schedules for a renewed session and does not expire the old id" (see suggestions). Not caused by this diff and not reproducible on re-run.
- [x] Contract Compliance note present and matches: the access decision now resolves the Phase 00 actor from the Phase 00 session (`MockAccessEvaluator.resolveActor` -> `AuthSessionStore`/`activeSessionToUser`), with the in-memory built-in role overlay; permissions still come only from the seeded roles/grants.
- [x] Acceptance criteria: the real seeded OWNER resolves OWNER permissions (`orders:read`, `users:manage`) and a real landing route; CASHIER is limited (`orders:read`, no `users:manage`/`catalog:manage`); global ADMIN resolves `translations:manage` in the selected workspace; each identity is projected once; an EXPIRED session grants nothing (reviewer spec `phase00-actor-bridge.spec.ts`, 5/5). Signed-out/expired/revoked redirect behaviour is unchanged (store-only guards, existing suites pass).
- [x] No duplicate permission source: the bridge derives identity from `createMockPhase00AuthSeed` and reuses `createUserRoleAssignmentSeed`/the seeded grants.
- [x] No secrets; no `apps/landing` or `libs/landing/**` changes.

## Findings

Round 1 findings, all verified fixed:

1. [x] Mock DB hydration (`A tenant record references an unknown workspace`): the store projection is filtered to identities whose workspace exists in the legacy store; `provideConsoleDataAccessMock` constructs again and all mock suites pass.
2. [x] Documented mechanism: the access decision is now session-based in `MockAccessEvaluator` (the documented option), and the remaining projection is limited and documented as repository actor records for existing workspaces.

Round 2 has no open findings.

## Suggestions / scope notes (non-blocking)

- `libs/console/feature/auth/src/lib/session-expired/...` "re-schedules for a renewed session and does not expire the old id" is intermittently failing (1 in 4 runs, green on re-run). Pre-existing flake, unrelated to this branch; worth stabilising separately.
- The store projection still adds all Phase 00 accounts to the legacy `MOCK_DATABASE.users` for existing workspaces, so the preserved legacy console's user list in dev includes them. Acceptable as repository actor records, but note the visible dev side effect.
- Bridged `handle`/`displayName` are raw ids (`phase00-owner`) rather than the email; legacy screens showing those fields will show ids.
- `RoleAccessService.activeWorkspaceId`: the `LOCKED` case of the new ternary is unreachable (`resolvedUser()` is already null for LOCKED); harmless, can be simplified.
- `firestore-debug.log` remains untracked in the repo root; ignore or delete it before committing.
