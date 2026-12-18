# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.

## Recent Changes Summary

**Branch:** `phase-00/firestore-rules`
**Round:** 2

### Contract Compliance

- Reuse order: implement the exact rules matrix already specified in `FIREBASE-ARCHITECTURE.md` §3–§4 and the task board, reusing the existing domain/mock field names and status/role values (`platformAdmin`, `totpStatus`, `ACTIVE`, `OWNER`) and the tenant-scope concepts from `auth-query.ts`/`authorizeAuthTenantQuery`; no parallel authorization concepts, collections, or field names invented. The task board suggests delegating to a `firestore-rules-author` agent/skill if available — neither is available in this session, so the rules are authored directly against the spec.
- Tailwind CSS v4 remains the primary styling method; this task adds only `firebase.json`/`firestore.rules` configuration with no UI, so no Tailwind utilities are used and no custom CSS is added. All new/touched files will be formatted with `oxfmt` where applicable.

### Changes

- Added `firestore.rules` (repository root) implementing the exact `FIREBASE-ARCHITECTURE.md` §3–§4 matrix: default-deny catch-all (`match /{document=**}`); zero client writes on `system/bootstrap`, `accounts`, `workspaces`, `members`, `invitations`, `authSessions`, `authAuditEvents`, `authIdempotency`, and `authRateLimits` (explicit `allow write: if false` per collection plus the default deny); `isActivePlatformAdmin()` helper requiring `request.auth != null`, `request.auth.token.firebase.sign_in_second_factor == 'totp'`, and a live `accounts/{uid}` with `platformAdmin == true`, `status == 'ACTIVE'`, `totpStatus == 'ENROLLED'`; tenant-constrained reads — `accounts/{uid}` self-or-admin, `workspaces/{workspaceId}` active-member-or-admin, `workspaces/{workspaceId}/members/{uid}` self/active-`OWNER`/admin, `invitations/{invitationId}` admin or `OWNER` of `resource.data.workspaceId`, `authSessions/{sessionId}` owner (`resource.data.uid`) or admin, `authAuditEvents/{eventId}` admin or `OWNER` scoped to `resource.data.workspaceId`; `system/bootstrap`, `authIdempotency`, and `authRateLimits` denied to all clients. Helpers (`isActiveWorkspaceMember`/`isActiveWorkspaceOwner`) check live membership `status`/`role` via `exists()`/`get()`, so query rules rely on callers constraining `workspaceId` exactly as the architecture spec requires (rules do not filter).
- Added `firebase.json` (repository root) wiring `firestore.rules` and configuring the Auth (9099) and Firestore (8080) emulators on `127.0.0.1` with `singleProjectMode`, so the Reviewer's emulator-backed rules tests can run against the standard emulator ports.
- No application-code changes; existing console behavior untouched. Touched files formatted with `oxfmt` where applicable (`firestore.rules` is not an oxfmt-targeted format; `firebase.json` formatted).

### Review fixes

- Round 2, Finding 1 (helper database paths): verified all helper `exists()`/`get()` paths in `firestore.rules` use the bound-by-literal default database — `/databases/(default)/documents/accounts/$(request.auth.uid)` and `/databases/(default)/documents/workspaces/$(workspaceId)/members/$(request.auth.uid)` — with `$(database)` remaining only in the `match /databases/{database}/documents` binding itself, so allowed reads no longer fail with "Null value error. for 'get'". No other rules changes.
- Round 2, Finding 2 (emulator test integration): added devDependencies via pnpm (`@firebase/rules-unit-testing@^6.0.0`, `firebase@^13.5.1`, `firebase-tools@^16.0.0` — the CLI the emulator script invokes), the `test:rules` package.json script (`firebase emulators:exec --only firestore --project demo-phase00 -- "pnpm exec vitest run --config vitest.rules.config.mts"`, matching the spec's `demo-phase00` project and the 127.0.0.1:8080 emulator in `firebase.json`), and recorded the three new transitive build scripts (`@firebase/util`, `protobufjs`, `re2`) as `false` in `pnpm-workspace.yaml` `allowBuilds` (same pattern as existing `esbuild`/`lmdb` entries) so `pnpm install` completes cleanly. Java 25 requirement documented: firebase-tools 16 requires JDK 25 on PATH for the Firestore emulator (this environment had no JDK; reviewer used a portable JDK 25 — see `.agents/skills-config/firebase-emulator/config.json` quirks). Checklist items not ticked by the Programmer; awaiting Reviewer re-run.

### Notes for Reviewer

- Programmer contract forbids running tests/builds/linters here — please run the emulator-backed rules tests (written by you, using `@firebase/rules-unit-testing` or the Emulator Suite against `firebase.json` ports 8080/9099): allowed reads (self account, active member workspace/members, owner invitations/audit scoped by `workspaceId`, session owner), cross-workspace read/query denials, un-enrolled/non-TOTP `ADMIN` denials (missing/wrong `sign_in_second_factor`, `totpStatus != 'ENROLLED'`, non-ACTIVE or non-`platformAdmin` account), unauthenticated denials, and client write denials across all auth collections. If the emulator binary/Java is unavailable locally, document that clearly per the acceptance criteria instead of silently skipping.
- Design choices to confirm: (0) round-2 integration supersedes the temporary harness — please re-run the rules spec via `pnpm test:rules` (needs JDK 25 on PATH for firebase-tools 16; Firestore emulator only, using rules-unit-testing token overrides for TOTP as in round 1) and confirm `pnpm install`/`pnpm test` remain green; (1) no `firestore-rules-author` agent/skill was available when the rules were authored, so they were written directly against the §3–§4 spec as the task board fallback allows; (2) member/owner helpers key solely off the live membership document (no workspace `onboardingStatus` condition), matching the task board's exact matrix wording; (3) `authSessions` owner field is `uid` per §3.1; (4) self-reads (`accounts/{uid}`, own membership) do not require `ACTIVE` status, per the same exact wording; (5) `firebase.json` is emulator-only config (no project/alias committed) so emulator tests can use demo/non-prod projects without shared credentials.
