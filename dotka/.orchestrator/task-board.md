# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/firestore-rules`
**Base:** `phase-00/firebase-auth-architecture` (`3083f30`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 6 & 11 (Firestore Security Rules & emulator-backed rules tests)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** required

### Goal
Create the Firebase emulator configuration (`firebase.json`) and Firestore Security Rules (`firestore.rules`) matching [FIREBASE-ARCHITECTURE.md](../../docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md) §3–§4, verified with emulator-backed rules tests.

### Scope
- Add `firebase.json` (Auth + Firestore emulator configuration) and `firestore.rules` at the repository root (note for Programmer: delegate `firestore.rules` authoring to `firestore-rules-author` if available, or follow `firestore-rules-creation`).
- Implement the exact rules matrix from `FIREBASE-ARCHITECTURE.md` §3–§4:
  - Default-deny (`match /{document=**} { allow read, write: if false; }`).
  - Zero client writes to `system/bootstrap`, `accounts`, `workspaces`, `members`, `invitations`, `authSessions`, `authAuditEvents`, `authIdempotency`, and `authRateLimits`.
  - Active platform `ADMIN` helper requiring `request.auth != null`, `request.auth.token.firebase.sign_in_second_factor == 'totp'`, and live `accounts/{uid}` with `platformAdmin == true`, `status == 'ACTIVE'`, and `totpStatus == 'ENROLLED'`.
  - Tenant-constrained reads:
    - `accounts/{uid}`: owner (`uid == request.auth.uid`) or active `ADMIN`.
    - `workspaces/{workspaceId}`: active member of `workspaceId` or active `ADMIN`.
    - `workspaces/{workspaceId}/members/{uid}`: self (`uid == request.auth.uid`), active `OWNER` of `workspaceId`, or active `ADMIN`.
    - `invitations/{invitationId}`: active `ADMIN`, or active `OWNER` of `resource.data.workspaceId` (queries must constrain `workspaceId`).
    - `authSessions/{sessionId}`: owner (`resource.data.uid == request.auth.uid`) or active `ADMIN`.
    - `authAuditEvents/{eventId}`: active `ADMIN`, or active `OWNER` scoped to `resource.data.workspaceId` (queries must constrain `workspaceId`).
    - `system/bootstrap`, `authIdempotency`, `authRateLimits`: denied to all clients.
- Emulator-backed rules tests (written by Reviewer, using `@firebase/rules-unit-testing` or Firebase Emulator Suite) covering allowed reads, cross-workspace query/read denials, un-enrolled/non-TOTP `ADMIN` denials, and client write denials across all auth collections.

### Acceptance criteria
- `firestore.rules` enforces default-deny, zero client writes on all auth/bootstrap/audit/rate-limit/idempotency collections, TOTP-gated `ADMIN` reads, and tenant-constrained query rules.
- Emulator-backed rules tests pass against the Firestore Emulator (or document clearly if emulator binary/Java is unavailable in the local environment).
- Existing console/landing/shared builds and `pnpm test` remain green.
- Approved by Reviewer and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
| `phase-00/mock-auth-adapter` | Implemented `MockPhase00AuthRepo`, isolated fake seeds, connectivity simulation, and 31/31 conformance tests, commit `f48de7e`. |
| `phase-00/firebase-auth-architecture` | Documented Phase 00 Firebase Auth, Firestore, Rules, Cloud Functions, and operational architecture (`FIREBASE-ARCHITECTURE.md`), commit `3083f30`. |
