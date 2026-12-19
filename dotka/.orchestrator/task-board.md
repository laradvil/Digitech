# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/firebase-totp-live-verification`
**Base:** `phase-00/firebase-totp-e2e` (`712fe07`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 3, 11, and 13 (real-project TOTP verification)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** required (live authentication and authorization behavior)
**Authorization:** Developer approved the runbook operations in chat. A Blaze billing upgrade is not included in that approval.
**Status:** Blocked — deployment completed, but the authenticated callable request was rejected by the Cloud Run front end with HTTP 401 before the TOTP flow could run.

Deployment/run outcome: after developer approval, the default Firestore database was created in `nam5`, Firestore rules were released, and the default Compute service account received `roles/cloudbuild.builds.builder`. The Functions deploy returned an error for six handlers during Cloud Run CPU quota checks and a missing artifact cleanup policy; a later read-only check showed all 26 functions `ACTIVE`. The harness created one disposable user and an `accounts` document, then stopped at `establishSession` with HTTP 401 (`The access token could not be verified`). Its Auth cleanup endpoint returned 404; manual Identity Platform batch deletion and Firestore cleanup succeeded. Verified: the Auth user and account document are absent, with zero session documents remaining. Fix the callable invocation and harness cleanup before rerunning; do not change IAM or cleanup policy without approval.

### Goal
Run the prepared TOTP end-to-end harness against the dedicated non-production project `posisu-dev`, then record the sanitized result and cleanup status for the Phase 00 backend review.

### Scope
- Follow the committed runbook exactly: read-only preflight against `posisu-dev`; deploy only `functions` and Firestore rules to alias `dev`; run `pnpm run verify:totp-e2e` with the API key held in the operator environment; verify password-only denial and TOTP-backed ACTIVE session establishment; confirm automatic cleanup.
- Do not execute any cloud operation until the developer approves the target and operation set. If approval is not given, stop at read-only preparation.
- Do not change Identity Platform settings, use the one-time bootstrap, create persistent identities, deploy to any project other than `posisu-dev`, or modify emulator settings/scripts.
- Record only sanitized pass/fail output and cleanup confirmation in the runbook; never record API keys, passwords, tokens, TOTP secrets/codes, or other credentials.
- Keep production configuration and console UI/Firebase integration out of scope; keep `apps/landing` and `libs/landing/**` excluded.

### Acceptance criteria
- Only `posisu-dev` was read or mutated; preflight confirmed the expected MFA/TOTP configuration before deployment or identity creation.
- The live harness verified password-only ADMIN denial, TOTP enrollment/sign-in, the verified second-factor claim, and trusted ACTIVE session establishment.
- The disposable identity, account, and session documents were removed and cleanup was confirmed; expected audit evidence is retained.
- The runbook records the sanitized outcome; secrets and credentials are absent from repository changes.
- Emulator configuration and scripts are unchanged; no production or landing-scope files are added.
- Reviewer approves the recorded result and Programmer commits it.

## Completed

| Branch | Summary |
| --- | --- |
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
