# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/firebase-totp-e2e`
**Base:** `phase-00/firebase-dev-project-config` (`3220351`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 2, 3, 11, and 13 (TOTP enforcement and Firebase adapter verification)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** required (authentication and authorization behavior)

### Goal
Prepare and run a repeatable end-to-end check that Firebase Identity Platform TOTP sign-in produces a token accepted by the trusted Phase 00 boundary, and that password-only platform ADMIN sign-in cannot establish an active session.

### Scope
- Add an opt-in, isolated verification harness and runbook for the dedicated `posisu-dev` project; do not wire Firebase Auth into the console UI.
- Cover password-only ADMIN denial, TOTP enrollment, TOTP challenge sign-in, verification of the resulting Firebase token's second-factor claim, and successful trusted session establishment.
- Keep project selection explicit and fail closed unless the target is `posisu-dev`; preserve `demo-phase00` for all existing emulator scripts.
- Use only disposable non-production test identities and document cleanup. Never commit API credentials, passwords, TOTP secrets/codes, service-account credentials, or bootstrap secrets.
- Do not deploy rules or functions, create/delete cloud identities, or change Identity Platform settings until the developer approves the concrete target and operations. Prepare the harness and exact execution plan first.
- Keep `apps/landing` and `libs/landing/**` excluded. Production configuration and frontend Auth integration remain out of scope.

### Acceptance criteria
- The harness uses real Identity Platform TOTP enrollment/sign-in and invokes the trusted boundary with the resulting verified ID token.
- It proves password-only ADMIN authentication is insufficient and a verified TOTP sign-in can establish an active platform ADMIN session.
- The runbook records prerequisites, exact target checks, execution, and cleanup without credentials.
- Existing emulator project IDs, ports, scripts, and `.firebaserc` alias remain unchanged.
- No production project identifiers, secrets, or landing-scope files are added.
- Any required cloud deployment or project mutation is staged as a specific plan and waits for developer approval before execution.
- Reviewer approves the task and Programmer commits it.

## Completed

| Branch | Summary |
| --- | --- |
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
