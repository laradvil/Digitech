# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/totp-harness-cleanup-hardening`
**Base:** `phase-00/firebase-totp-live-verification` (`4f22d4e`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 11 and 13 and Section E backend freeze gate (verification evidence integrity)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** required (harness verification logic; Reviewer-run dry-run/lint only — no live run in this task)
**Authorization:** Code-only task. No new cloud operation, deploy, live rerun, IAM/invoker change, Identity Platform setting change, or artifact cleanup-policy change is approved. The missing artifact cleanup policy (deploy exits 1 on that warning only) remains a separate item requiring explicit developer approval. A Blaze billing upgrade is not included.
**Status:** Ready for Programmer — previous task confirmed committed (`4f22d4e`, Round 2 `APPROVED`, clean tree at handoff).

### Goal
Close the Reviewer's non-blocking suggestion from the live-verification review: the harness cleanup `accounts:lookup` check must not report clean removal when the lookup itself errors.

### Scope
- Modify only the cleanup-verification logic in `scripts/firebase-totp-e2e.mjs` (and the matching runbook note in `docs/roadmap/00-Auth/FIREBASE-TOTP-E2E.md` if wording changes): after `batchDelete`, deletion is confirmed only on HTTP 404 (not found) or HTTP 200 with empty/absent `users`. Any other non-OK lookup response (e.g. 401/403/5xx) or malformed 200 body must fail cleanup with a sanitized message (HTTP status only — no tokens, headers, or response secrets).
- Preserve existing behavior otherwise: v1 `accounts:batchDelete` with `force: true`, per-id `errors` check, Firestore `accounts`/`authSessions` deletion, and audit-evidence retention.
- Do not change IAM/invoker bindings, deployment, functions/handlers, emulator configuration/scripts, Identity Platform settings, or production configuration. Keep `apps/landing` and `libs/landing/**` excluded.

### Acceptance criteria
- A lookup error (non-404/non-200, or malformed 200) makes cleanup fail; a 404 or 200-with-no-users lookup passes, and a 200 still listing the user fails as before.
- Failure output is sanitized (status/name only; no credentials, tokens, or TOTP material).
- No other harness flow, cloud state, or landing-scope file changes; no IAM/cleanup-policy changes.
- Reviewer verifies by inspection plus dry-run/lint/`node --check` (no live rerun without separate developer approval), approves, and Programmer commits.

## Completed

| Branch | Summary |
| --- | --- |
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
