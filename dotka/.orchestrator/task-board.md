# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).

## Active Task

**Branch:** `phase-00/firebase-dev-project-config`
**Base:** `main` (`e28391f`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 1–3 (Firebase Auth, TOTP MFA, non-production project)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** not required (configuration and documentation only)

### Goal
Record and wire the dedicated non-production Firebase project `posisu-dev` for Phase 00 Auth work, while keeping emulator use isolated and production configuration out of scope.

### Scope
- Keep `.firebaserc` mapped as `dev` → `posisu-dev`; do not set a production/default project.
- Add a concise Phase 00 setup note documenting the registered web app, Email/Password provider, and verified project MFA/TOTP configuration (`mfa.state = ENABLED`, TOTP provider `state = ENABLED`, `adjacentIntervals = 5`).
- Include `dotka/developer-lessons.md` as the Fish-shell setup and handoff reference requested by the developer.
- Preserve the developer-authored changes already present in `dotka/DEVELOPER.md`; do not edit or revert that file.
- Treat Firebase web app config as client configuration, not an authorization secret. Do not commit service-account credentials, bootstrap secrets, or local environment files.
- Keep emulator project ID `demo-phase00` and existing emulator ports/scripts unchanged; do not deploy rules or functions to `posisu-dev` in this task.
- Keep `apps/landing` and `libs/landing/**` excluded. Do not add Firebase SDK integration to the console UI in this task; frontend Auth work remains gated by backend freeze.

### Acceptance criteria
- `.firebaserc` maps alias `dev` to `posisu-dev` without adding credentials.
- Documentation matches the project's current Email/Password and TOTP configuration and explains how to inspect it.
- `dotka/developer-lessons.md` records the commands, corrections, current configuration, and deployment boundary without including credentials.
- Emulator scripts still explicitly target `demo-phase00`; no cloud deployment is part of this task.
- No production project identifiers, secrets, or landing-scope files are added.
- Approved by Reviewer and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/firebase-cloud-functions` | Implemented and reviewed the trusted Cloud Functions boundary, Admin SDK authorization, bootstrap, session/onboarding/recovery handlers, and emulator-backed trusted-operation coverage; commit `e28391f`. |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
| `phase-00/mock-auth-adapter` | Implemented `MockPhase00AuthRepo`, isolated fake seeds, connectivity simulation, and 31/31 conformance tests, commit `f48de7e`. |
| `phase-00/firebase-auth-architecture` | Documented Phase 00 Firebase Auth, Firestore, Rules, Cloud Functions, and operational architecture (`FIREBASE-ARCHITECTURE.md`), commit `3083f30`. |
| `phase-00/firestore-rules` | Added `firebase.json`, `firestore.rules`, and 23/23 emulator-backed Firestore rules tests, commit `ad2df93`. |
