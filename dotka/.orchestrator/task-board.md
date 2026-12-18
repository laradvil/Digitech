# Task Board

> Written by the Orchestrator.

## Active Task

**Branch:** `phase-00/mock-auth-adapter`
**Base:** `main` (`92b5ac8`)
**Roadmap reference:** [Phase 00 — Auth, Section C items 1–5 (Mock and connectivity-loss behavior)](../../docs/roadmap/00-Auth/PLAN.md#c-mock-and-connectivity-loss-behavior)
**Tests:** required

### Goal
Implement the isolated Phase 00 mock auth adapter (`MockPhase00AuthRepo`) behind `Phase00AuthRepo` in `libs/console/data-access-mock`, supporting fake seeded email/password credentials, mock `ADMIN` TOTP challenges, simulated connectivity-loss behavior, and full conformance verification against [CONFORMANCE.md](../../docs/roadmap/00-Auth/CONFORMANCE.md), while preserving existing `MockAuthRepo` and console app behavior.

### Scope
- Add additive Phase 00 mock implementation under `libs/console/data-access-mock/src/lib/` (e.g., `repos/mock-phase00-auth.repo.ts`, isolated fake seeded credentials/TOTP fixtures under `seeds/` or dedicated mock-only fixture module, exported from `libs/console/data-access-mock/src/index.ts`), leaving existing `MockAuthRepo` (`mock-auth.repo.ts`) and console app DI providers intact.
- Implement all `Phase00AuthRepo` operations using the Phase 00 domain schemas, `auth-authorization.ts`, `auth-clock.ts`, and `auth-audit.ts` redaction/coverage rules:
  - Fake seeded email/password verification (PBKDF2/hash via existing mock crypto helper—never real account credentials or production factors, isolated from production builds/data paths).
  - Mock TOTP challenge & enrollment for platform `ADMIN` (fake seeded TOTP codes/secrets isolated to mock only).
  - Rate limiting & cooldowns per `POLICY.md` §6 (5 failed sign-ins → cooldown; 5 failed unlocks → session revoked to `UNAUTHENTICATED`; 5 failed TOTP → terminate `MFA_PENDING` + cooldown).
  - Idempotency key tracking & commit-time expected-status/timestamp concurrency checks.
  - Connectivity-loss simulation (e.g., injectable/configurable mock online/offline state) matching `CONTRACT.md` & `PLAN.md` Section C:
    - Retain already-authenticated `ACTIVE` session until normal expiry when offline (do not force logout/lock solely on connectivity loss).
    - Block fresh `signIn`, `unlockPassword`, and any operation requiring a live trusted authorization check while offline (`SERVICE_UNAVAILABLE`), without falling back to cached UI state.
    - No offline production credential verifier or fallback anywhere in `libs/console/data-access` or `libs/console/domain`.
- Updated `docs/roadmap/00-Auth/PLAN.md` (ticked Section B items 7–10 after merge to `main`) and aligned `docs/roadmap/00-Auth/CONFORMANCE.md` naming/error-code mappings.
- Format all new/touched files with `oxfmt`.

### Acceptance criteria
- `MockPhase00AuthRepo` implements `Phase00AuthRepo` cleanly with strict TypeScript (no `any`) and zero Firebase SDK imports.
- All 24 scenarios in `docs/roadmap/00-Auth/CONFORMANCE.md` (including wrong credentials, duplicate/idempotent requests, rate limiting, lock/unlock, 12h expiry, cross-workspace/last-owner denial, and connectivity loss during auth vs active session) are covered by unit/conformance tests.
- Existing `MockAuthRepo`, `libs/console/data-access-mock`, and console app behavior remain intact.
- `nx run @console/data-access-mock:typecheck`, `lint`, `oxfmt --check`, and `pnpm test` pass cleanly.
- Approved by Reviewer and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
| `phase-00/auth-audit-query-conformance` | Added Phase 00 audit coverage/redaction/retention, tenant-safe query contracts, clock/expiry evaluators, and `CONFORMANCE.md`, commit `8cb3b70`. |
