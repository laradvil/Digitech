# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/frontend-auth-shell-session-source`
**Round:** 2

### Contract Compliance

- Reuse order: the fix follows the F1-established Phase 00-first resolution already used by the guards (`resolveSessionContext`: `AuthSessionStore` state first, legacy `AuthRepo` only when no Phase 00 session exists) by extracting that exact resolver into a shared provider-neutral helper in `@console/data-access` and consuming it from the remaining legacy-auth consumers on the Phase 00 path (shell redirect effect, `RoleAccessService`, topbar identity, lock entry). The idle scheduler remains the single owner of `lockSession` calls (manual lock delegates to it). No Firebase SDK, no new operations, no behaviour change for legacy-only contexts.
- Tailwind v4 primary / Material / shared primitives: not applicable - no markup or styling changes.
- No secrets, `apps/landing`/`libs/landing/**` untouched. No test files written by the programmer; no tests/builds/linters run, per the Programmer contract (the shell-level reproduction/boundary specs are reviewer-owned; reproduction here is by code trace, recorded below).

### Changes

- Reproduced (by trace) and fixed the post-sign-in shell drop; details below.

### Audit Notes

**Reproduction (code trace, pre-fix):** `ShellLayout`'s redirect effect resolved identity solely from the legacy `AuthRepo.currentUser()`. A Phase 00 sign-in populates only `AuthSessionStore`, so the effect saw `user === null` and navigated to `/auth/sign-in`; `signInEntryGuard` then saw the `ACTIVE` Phase 00 session and redirected back to `/console` - the observed drop/loop (seeded OWNER sign-in never stays on the console). The same dual-source mismatch existed in `RoleAccessService` (permissions/role/workspace from legacy user only, which also starved `anyAccessGuard`'s permission check and shell nav filtering for Phase 00 users), the topbar identity/menu (legacy user only - profile menu invisible and initials blank for Phase 00-only users), the topbar lock entry (legacy reauthentication path only), and the shell nav admin filter (legacy role only).

**Fix (Phase 00-first resolution everywhere on the Phase 00 path):**
- Extracted the guards' existing resolver into `libs/console/data-access/src/lib/access/session-context.ts` (`resolveSessionContext()` + `activeSessionToUser()`, exported from `@console/data-access`); `role.guard.ts` now imports it (behaviour identical, established by existing guard specs).
- `ShellLayout` redirect effect: resolves Phase 00-first from `sessionStore` (ACTIVE -> mapped user, LOCKED -> return without redirecting so overlay precedence is intact, other Phase 00 states -> signed-out redirect), falling back to the legacy user/`requiresReauthentication` only when no Phase 00 session exists. Genuinely signed-out sessions still redirect to sign-in once; no loop is possible because an ACTIVE Phase 00 session no longer resolves to null.
- `RoleAccessService`: role/workspace/permissions/landing now resolve Phase 00-first (legacy fallback only with no Phase 00 session), reactivating on both the Phase 00 store and the legacy revision signal.
- Lock entry: `ShellLayout.lockCurrentSession()` now delegates to `AuthIdleLockScheduler.lockNow()` (new public method reusing the scheduler's single boundary `lockSession` path, stable key, in-flight guard and late-result protections) for ACTIVE Phase 00 sessions; the legacy reauthentication path is unchanged when no Phase 00 session exists.
- Topbar: display identity (`displayUser`) is Phase 00-first, so the profile menu/initials render for Phase 00 users; shell nav admin filter now reads `access.role()` (Phase 00-aware).

**Audited, unchanged:** preferences loading and translation-catalog refresh in `ShellLayout` remain keyed on the legacy user (they degrade to guest defaults / no-op user-id for Phase 00-only sessions and make no authentication or permission decision; Phase 00 context clearing on sign-out is via store clear + shell unmount + route-scoped store destruction, per F2/F3). Legacy-only console behaviour is preserved throughout.

### Round 2 (Findings 1-4)

- Finding 1 (build/typecheck): `ShellLayout.idleScheduler` is now structurally typed with both `start(): void` and `lockNow(): Promise<void>` (the shape of the lazily imported `AuthIdleLockScheduler`), so the `start()` call typechecks without adding a static dependency edge into the shell's lazy feature-auth import.
- Finding 2 (actor id): `activeSessionToUser()` now maps `User.id` from `actor.userId` instead of the opaque session id, so access evaluators/providers resolve the stored actor and Phase 00 permissions/nav are populated. No consumer compared the mapped id to a session id (verified by grep); the identity/email display fields are unchanged.
- Finding 3 (manual lock test): no code change - the Reviewer's added `shell-layout.session-source.spec.ts` case covers the `lockNow()` delegation.
- Finding 4 (remaining legacy-only consumers): routed Phase 00-first with the same store-first/legacy-fallback rule:
  - `OrderStore`: list + stats gating now uses a Phase 00-first `currentUser` computed (legacy `AuthRepo` fallback only when no Phase 00 session exists) instead of `auth.currentUser() !== null`.
  - `DashboardPage`: new Phase 00-first `currentUser` computed drives `canViewWorkspace` and the report `query` (workspace id via `RoleAccessService.activeWorkspaceId()`).
  - `UsersPage`: `activeWorkspaceId` and `canCreateGlobalAdmin` now read `RoleAccessService` (Phase 00-aware), and a Phase 00-first `currentActor` computed replaces the legacy user in the assignable-roles and self checks.
- Suggestion 4 (`activeWorkspaceId` ignoring the session's selected workspace) left untouched as a non-blocking suggestion (not in Findings 1-4); the Phase 00 branch keeps `user.workspaceId ?? DEFAULT_WORKSPACE_ID`.

### Verification

- Not run by the programmer (contract: tests/builds/linters are reviewer-owned).

Next: Reviewer - re-review Round 2 (Findings 1-4 fixes).
