# Task Board

> Written by the Orchestrator.

## Active Task

**Branch:** `phase-00/firebase-auth-architecture`
**Base:** `phase-00/mock-auth-adapter` (`f48de7e`)
**Roadmap reference:** [Phase 00 — Auth, Section D items 1–2, 4–7, 9–10, 12 (Firebase adapter and trusted operations)](../../docs/roadmap/00-Auth/PLAN.md#d-firebase-adapter-and-trusted-operations)
**Tests:** not required

### Goal
Establish and review the Firebase Auth, Identity Platform TOTP MFA, Firestore data layout, security rules matrix, custom claims vs. Firestore authorization, Cloud Functions / Admin SDK boundary, and operational controls specification (`docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md`) before implementing the Firebase adapter, Firestore rules, and Cloud Functions.

### Scope
- `docs/roadmap/00-Auth/FIREBASE-ARCHITECTURE.md` (drafted by Orchestrator)
- Verify alignment with `docs/roadmap/00-Auth/CONTRACT.md`, `POLICY.md`, `CONFORMANCE.md`, and `Phase00AuthRepo` (`libs/console/data-access/src/lib/repos/phase00-auth.repo.ts`).
- No application code or test changes in this task.

### Acceptance criteria
- Covers Firebase Auth native email/password & 6-char min policy, Identity Platform TOTP MFA for `ADMIN`, dedicated non-prod project separation, online-only credential verification, rate-limit/revocation handling, Firestore collection layout & server-controlled roles, custom claims vs. live Firestore checks, tenant-constrained Security Rules matrix, callable Cloud Functions + Admin SDK explicit authorization, one-time `ADMIN` bootstrap, and observability/secrets/backup/environment separation.
- No contradictions with `docs/roadmap/00-Auth/CONTRACT.md`, `POLICY.md`, or `CONTRACT.md`.
- Reviewed and approved by Reviewer, then committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
| `phase-00/mock-auth-adapter` | Implemented `MockPhase00AuthRepo`, isolated fake seeds, connectivity simulation, and 31/31 conformance tests, commit `f48de7e`. |
