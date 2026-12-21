# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/frontend-auth-shell-session-source`
**Base:** `phase-00/frontend-auth-verify-f5` (`b6caceb`, approved)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Verification matrix `pnpm verify`: 4/4 steps passed. Typecheck ✔, lint ✔, build ✔ (incl. `@console/shell` and `@app/console`), Vitest 248/248 across 32 files.
- [x] Shell project typecheck (previously failing): `pnpm exec nx run-many -t typecheck --projects=@console/shell` succeeded; the `idleScheduler` structural type now includes `start()` and `lockNow()`.
- [x] Extended suites for the touched features: `pnpm exec vitest run libs/console/data-access-mock libs/console/data-access libs/console/feature/auth libs/console/shell libs/console/feature/dashboard libs/console/feature/users` = 259/259 across 35 files; `nx run-many -t typecheck --projects=@console/feature-dashboard,@console/feature-users` = 2/2 succeeded.
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria: Phase 00 ACTIVE owner stays on the console (shell spec), signed-out redirects once without a loop, EXPIRED redirects, LOCKED does not redirect (overlay precedence), legacy console still works without a Phase 00 session, manual lock delegates to the boundary scheduler. ADMIN TOTP flow and expired/denied/unavailable panels are covered by the passing existing suites.
- [x] No secrets; no `apps/landing` or `libs/landing/**` changes.

## Findings

Round 1 findings, all verified fixed:

1. [x] `@console/shell` typecheck/build (`TS2339` on `idleScheduler.start`): fixed by the structural type `{ start(): void; lockNow(): Promise<void> }`; typecheck and build pass.
2. [x] `activeSessionToUser` used the opaque session id: fixed to `id: actor.userId`; the access evaluator now resolves the stored actor, Phase 00 permissions are populated, and `session-context.spec.ts` passes (permissions include `orders:read`).
3. [x] Manual lock delegation untested: covered by the reviewer's `shell-layout.session-source.spec.ts` case ("routes a manual lock for an ACTIVE Phase 00 session through the idle scheduler", 6/6 in that file).
4. [x] Remaining legacy-only consumers: `OrderStore` gating, `DashboardPage` role filter/report query and `UsersPage` actor/admin checks now resolve Phase 00-first. Confirmed by reading the diffs and by the extended suite/typecheck above.

Round 2 has no open findings.

## Suggestions / scope notes (non-blocking)

- `scripts/verify.mjs` still omits `@console/shell` from its default projects/tests even though this task's main changes live there; adding it would catch a shell typecheck/build failure without relying on the `@app/console` build.
- `RoleAccessService.activeWorkspaceId` still ignores the session's `activeWorkspaceId` for Phase 00 sessions (`user.workspaceId ?? DEFAULT_WORKSPACE_ID`), so a global ADMIN's selected workspace is discarded. Not in this task's findings.
- `firestore-debug.log` remains untracked in the repo root; ignore or delete it before committing.
- `pnpm verify --projects ...` does not forward the option through pnpm; use `pnpm run verify -- --projects ...` or the `nx`/`vitest` commands directly.
