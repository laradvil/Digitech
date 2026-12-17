# Task Board

> Written by the Orchestrator.

## Active Task

**Branch:** `phase-00/auth-policy`
**Base:** `main`
**Roadmap reference:** [Phase 00 — Auth, Section A (Policy and threat model)](../../docs/roadmap/00-Auth/PLAN.md#a-policy-and-threat-model)

### Goal
Establish and review the Phase 00 Auth policy and threat model document (`docs/roadmap/00-Auth/POLICY.md`) before defining provider-neutral domain schemas and repository contracts.

### Scope
- `docs/roadmap/00-Auth/POLICY.md` (drafted by Orchestrator)
- Verify alignment with `docs/roadmap/00-Auth/CONTRACT.md` and all 11 items in `docs/roadmap/00-Auth/PLAN.md` Section A.
- No application code or test changes in this task.

### Acceptance criteria
- Covers actors & trust boundaries, email + password auth model & reauthentication rule, domain concept distinctions, shared-device threat model, account/workspace/session lifecycle states & legal transitions, anti-enumeration & rate-limit/lockout policy, privileged recovery, platform `ADMIN` TOTP MFA, 15m idle lock / 12h max session age / offline behavior, invite-only onboarding & bootstrap, and core terminology/invariants.
- No contradictions with `docs/roadmap/00-Auth/CONTRACT.md` or `CONTRACT.md`.
- Reviewed and approved by Reviewer, then committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
