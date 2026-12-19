# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/backend-freeze-evidence`
**Base:** `phase-00/totp-harness-cleanup-hardening` (`f77129d`)
**Roadmap reference:** [Phase 00 — Auth, Section E backend freeze gate items 1–5](../../docs/roadmap/00-Auth/PLAN.md#e-backend-freeze-gate)
**Tests:** not required (documentation task; Reviewer verifies cited evidence by inspection and existing suites)
**Authorization:** Documentation-only. No code, cloud operation, deploy, live/emulator rerun, IAM/invoker, Identity Platform, or artifact cleanup-policy change is approved. The missing artifact cleanup policy remains a separate item requiring explicit developer approval. Freeze itself (Section E item 6) is the project owner's decision — this task prepares its evidence, it does not tick or freeze anything.
**Status:** Ready for Programmer — previous task confirmed committed (`f77129d`, clean tree at handoff). Note: the checklist committed in `f77129d` is stale for that branch (still records the prior branch `CHANGES_REQUESTED` for the pre-existing functions lint failure, which `f77129d` fixes); the Reviewer should record the current branch/round/status on the next review.

### Goal
Assemble the Section E backend-freeze evidence pack so the project owner can make the freeze decision (item 6) from one traceable document.

### Scope
- Add one evidence document (e.g. `docs/roadmap/00-Auth/BACKEND-FREEZE.md`) mapping each Section E item 1–5 to its concrete evidence: contract/schema files, commits, test suites and their case counts, emulator coverage, and the live `posisu-dev` TOTP run outcome.
- List open gaps explicitly and honestly, including at least: emulator functions suite not rerun since the `authenticate()` fallback change (no Java executable in the current environment), artifact cleanup policy not created (separate approval), stale checklist state noted above, and any E criterion whose evidence is indirect.
- Do not tick any PLAN.md item, change any code/configuration, or claim freeze/approval. Keep `apps/landing` and `libs/landing/**` excluded; no credentials or secrets in the document.

### Acceptance criteria
- Every Section E item 1–5 has an evidence entry pointing at real files/commits/suites (counts verifiable by the Reviewer), and every gap is listed rather than glossed.
- No PLAN.md checkboxes changed, no code/config/cloud changes, no secrets recorded.
- Reviewer verifies the evidence mapping and gap list, approves, and Programmer commits.

### Pre-frontend gate (developer reminder, 2026-12-19)

Frontend Auth integration must **not** start until cleanup is complete and the backend freeze (Section E item 6) is approved by the project owner. Open cleanup items at this reminder:

- Backend-freeze evidence pack reviewed/approved and committed; Section E items 1–5 evidenced, item 6 decided by the project owner (no PLAN.md ticking before that).
- Checklist corrected for `phase-00/totp-harness-cleanup-hardening` Round 1 (stale `CHANGES_REQUESTED` for the lint finding `f77129d` fixes).
- Emulator functions suite rerun with a Java executable available, regression-testing the `authenticate()` fallback (currently blocked: `/usr/lib/jvm/*/bin/java` absent).
- Artifact cleanup-policy decision made under separate developer approval (currently unchanged; deploy exits 1 on that warning only).
- Task branches merged to `main` by the developer (currently 4 commits ahead of `main` at `f77129d`, plus this task's uncommitted board edit).

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/totp-harness-cleanup-hardening` | Hardened harness cleanup `accounts:lookup` verdict (pass only on 404 or 200-with-empty/absent `users`; fail sanitized on any other status/malformed body) and, per developer instruction, fixed the pre-existing functions Nx lint failures (exclude `functions/lib/**`, add `functions/project.json` tags, remove useless/unused code); commit `f77129d`. Checklist committed in that commit is stale for this branch (records prior branch `CHANGES_REQUESTED` on the lint finding this commit fixes) — see Active Task status. |
| `phase-00/firebase-totp-live-verification` | Verified live TOTP flow against the trusted boundary on `posisu-dev` (Round 2, `APPROVED`); commit `4f22d4e`. Supersedes the first-run Blocked/HTTP 401 status: password-only `MFA_PENDING`, real TOTP enrollment/challenge with second-factor claim, `enrollTotp`/`verifyTotpChallenge`/`establishSession` ACTIVE, automatic cleanup confirmed. **IAM note:** under the developer's fix/redeploy instruction the functions' service account (default Compute SA) holds `roles/cloudbuild.builds.builder` + `roles/datastore.user` + `roles/firebaseauth.admin`, and the callable services (`establishsession`, `enrolltotp`, `verifytotpchallenge`, `consumeinvitation`, `listinvitations`, `readsession`, `updateworkspacetransferpermission`) hold public `roles/run.invoker` (`allUsers`) — token verification remains inside the functions. Artifact cleanup policy intentionally unchanged (separate developer approval). |
| `phase-00/firebase-totp-e2e` | Added an opt-in, fail-closed Identity Platform TOTP verification harness and gated `posisu-dev` runbook; commit `712fe07`. Live verification remains pending developer approval. |
| `phase-00/firebase-dev-project-config` | Added the `posisu-dev` development project alias and Phase 00 Firebase setup/Fish-shell handoff documentation; commit `3220351`. |
| `phase-00/firebase-cloud-functions` | Implemented and reviewed the trusted Cloud Functions boundary, Admin SDK authorization, bootstrap, session/onboarding/recovery handlers, and emulator-backed trusted-operation coverage; commit `e28391f`. |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
| `phase-00/mock-auth-adapter` | Implemented `MockPhase00AuthRepo`, isolated fake seeds, connectivity simulation, and 31/31 conformance tests, commit `f48de7e`. |
| `phase-00/firebase-auth-architecture` | Documented Phase 00 Firebase Auth, Firestore, Rules, Cloud Functions, and operational architecture (`FIREBASE-ARCHITECTURE.md`), commit `3083f30`. |
| `phase-00/firestore-rules` | Added `firebase.json`, `firestore.rules`, and 23/23 emulator-backed Firestore rules tests, commit `ad2df93`. |
