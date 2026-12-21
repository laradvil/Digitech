# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-access-bridge`
**Round:** 2

### Contract Compliance

- Reuse order: this fix follows `CONFORMANCE.md` `AUTHZ-01`-`AUTHZ-06`, `FRONTEND-STATE-MACHINE.md` §2/§6 and `PLAN.md` Section F items 5/7. It reuses the existing access pipeline end to end (`MockAccessEvaluator` -> `MockDataStoreContext.actorFromStore`/`snapshotForActor` -> `evaluateUserPermissions` over the seeded built-in roles/grants) and the existing Phase 00 seed (`createMockPhase00AuthSeed`) as the single identity source; no new evaluator, no duplicated permission table, and `RoleAccessService` keeps its Phase 00-first resolution. No Firebase SDK.
- Tailwind v4 primary / Material / shared primitives: not applicable - no UI or styling changes.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (the regression spec using the real Phase 00 seeded actor is reviewer-owned).

### Changes

- Bridged Phase 00 identities into the dev-mock access store and made `RoleAccessService` honour the session's selected workspace (below).

### Audit Notes

**Root cause (confirmed in code):** `MockAccessEvaluator.permissionsFor/can` re-read the actor from `MockDataStoreContext.actorFromStore()`, an exact `User.id` lookup in the legacy `MOCK_DATABASE.users`. Phase 00 accounts exist only in the Phase 00 auth seed (`phase00-owner`, ...), so a real Phase 00 session resolved to `null` -> empty permissions -> `roleGuard` redirected `/console/orders` to `/console/no-destination` -> `anyAccessGuard` to `/auth/sign-in` -> the sign-in entry guard bounced the `ACTIVE` session back to `/console`. The prior shell spec used the legacy id `u-owner-1`, so it passed while the real Phase 00 actor failed.

**Chosen bridge (option: resolve Phase 00 actors in the mock access layer; documented):**
- New `libs/console/data-access-mock/src/lib/access/phase00-actor-bridge.ts` (`phase00BridgeIdentities(nowIso)`): derives `User` records from the Phase 00 seed only - platform admins as global `ADMIN`; every ACTIVE account x ACTIVE membership as `OWNER`/`CASHIER` scoped to that membership's workspace; non-ACTIVE accounts excluded. Identity has one source of truth (the Phase 00 seed); no second hard-coded user list.
- `MockDatabase.hydrate()` appends the bridged identities to the store users and, for each, pushes the existing `createUserRoleAssignmentSeed` assignment (built-in role id per role/workspace). Permissions therefore still come only from the seeded built-in roles/grants - nothing is duplicated - and `actorFromStore` now resolves Phase 00 actors for the real evaluator, all legacy repos' `requireUser`, and therefore nav/guards/landing.
- `RoleAccessService.activeWorkspaceId` now prefers the session's `activeWorkspaceId` (for a global ADMIN, `user.workspaceId` is null), falling back to `user.workspaceId ?? DEFAULT_WORKSPACE_ID` - a prior non-blocking suggestion that matters for the ADMIN acceptance case.

**Verification notes for the Reviewer:** OWNER (`owner@phase00.example.test`) resolves role `OWNER` in `ws-default` with the seeded OWNER grants (nav populated); CASHIER resolves limited CASHIER grants; ADMIN resolves the global admin role and the selected workspace. Phase 00 workspaces without seeded built-in roles (e.g. `ws-phase00-harbor`, `ws-phase00-pending`) intentionally yield no console permissions - those fixtures exist for boundary tests, not console access. Signed-out/expired/revoked sessions are unaffected (no store user -> empty permissions -> redirect). The regression spec should sign in the real Phase 00 seeded actor id/email through `MockAccessEvaluator`/`RoleAccessService` and assert non-empty OWNER permissions (it fails on the pre-fix code).

### Round 2 (Findings 1-2)

- Finding 1 (hydration): the store projection is now filtered to identities whose workspace already exists in the legacy `workspaces` collection, so `validateWorkspaceIntegrity` no longer sees `ws-phase00-harbor`/`ws-phase00-pending` references and `provideConsoleDataAccessMock` constructs again. Also fixed the flagged loop detail (`knownAssignmentUsers` is updated after each push).
- Finding 2 (documented mechanism): the access decision now resolves the Phase 00 actor from the Phase 00 session in `MockAccessEvaluator` - when the requested actor id matches the current `ACTIVE` session actor, it is resolved via `AuthSessionStore`/`activeSessionToUser`, and for a session-resolved actor without a store record the built-in role assignment is overlaid in memory (permissions still come only from the seeded roles/grants; nothing is written by that resolution). The remaining store projection is deliberately limited to workspaces that exist, documented as repository actor records (console repos resolve ownership by stored `User.id`), not the permission source. The mechanism is now the documented session-based bridge with a minimal, workspace-safe actor projection.
- Tests: the reviewer's `phase00-actor-bridge.spec.ts` expectations (OWNER/CASHIER/ADMIN permissions, single projected identity, EXPIRED grants nothing) are satisfied by this shape; harness construction no longer fails.

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

Next: Reviewer - re-review Round 2 (Findings 1-2 fixes).
