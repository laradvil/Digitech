# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/firebase-cloud-functions`
**Base:** `phase-00/firestore-rules` (`ad2df93`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 4, 7–11 (Cloud Functions, Admin SDK authorization, first-ADMIN bootstrap & emulator tests)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** required

### Goal
Implement the trusted Firebase Cloud Functions boundary (`functions/`), Admin SDK explicit authorization, one-time first-`ADMIN` bootstrap, rate-limiting/revocation/audit/idempotency enforcement, and emulator-backed trusted-operation tests matching [FIREBASE-ARCHITECTURE.md](../../docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md).

### Scope
- Add Firebase Cloud Functions package under `functions/` and wire `functions` + Functions emulator port in `firebase.json` (keep `apps/landing` and `libs/landing/**` untouched/excluded).
- Implement the trusted boundary handlers per `FIREBASE-ARCHITECTURE.md` §2, §3.2, §5:
  - **Admin SDK authorization guard (D9):** Verify caller ID token with `checkRevoked = true`, resolve live `ActorRef` from Firestore `accounts/{uid}` and `workspaces/{workspaceId}/members/{uid}`, enforce `sign_in_second_factor == 'totp'` when `platformAdmin === true`, run `authorizeAuthAction` / `authorizeAuthTenantQuery`, recheck `expectedStatus`/`expectedUpdatedAt` inside Firestore transactions, record idempotency in `authIdempotency`, and write immutable `authAuditEvents` with `redactAuthAuditMetadata`.
  - **One-time first-`ADMIN` bootstrap (D8):** `bootstrapFirstAdmin` using restricted operator-principal / Secret Manager-protected check (no user ID token required, no public route); verifies email, sets password, requires TOTP enrollment, sets `platformAdmin` claim + `authVersion` + `system/bootstrap = COMPLETED` atomically, then disables bootstrap permanently.
  - **TOTP MFA & Session/Unlock ops (D4, D7, D10):** `enrollTotp`, `verifyTotpChallenge`, `establishSession`, `lockSession`, `unlockPassword` (post-Firebase-reauth revalidation + 5-failed-unlock locked-session-only revocation), `refreshSession`, `revokeSession`, `signOut`, plus server rate-limit counters in `authRateLimits` (`POLICY.md` §6).
  - **Onboarding, Membership, Recovery & Tenant Queries (D7, D10):** `issueInvitation`, `revokeInvitation`, `reissueInvitation`, `consumeInvitation` (7d email-bound one-time + `PENDING` → `ACTIVE` workspace activation), `suspendMembership`, `revokeMembership` (last-active-`OWNER` `CONFLICT`), `initiateAdminPasswordReset`, `transferWorkspaceAccess`, `updateWorkspaceTransferPermission`, `performAdminSupportRecovery` (`approverUid !== actorUid && approverUid !== targetUid`), `revokeAccountAccess` (`revokeRefreshTokens(uid)`), and `listWorkspaceMemberships` / `listInvitations` / `listAuthAuditEvents`.
- Emulator-backed trusted-operation tests (written by Reviewer) covering bootstrap-once, TOTP gating, caller-spoofing rejection, cross-workspace/last-`OWNER` denial, second-person support recovery, 5-failed-unlock locked-session revocation, rate limiting, idempotency, and audit redaction.
- Format new/touched files with `oxfmt` where applicable.

### Acceptance criteria
- Every user-facing callable verifies `verifyIdToken(token, true)` and reads live Firestore `accounts`/`members` (never trusting claims alone).
- `bootstrapFirstAdmin` succeeds only once and is permanently disabled after `system/bootstrap = COMPLETED`.
- All state-changing ops enforce idempotency, commit-time concurrency checks, rate limits, and redacted `authAuditEvents` writes.
- Emulator-backed trusted-operation tests, `pnpm test`, `pnpm test:rules`, typecheck, lint, and `oxfmt --check` pass cleanly.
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
| `phase-00/firestore-rules` | Added `firebase.json`, `firestore.rules`, and 23/23 emulator-backed Firestore rules tests, commit `ad2df93`. |
