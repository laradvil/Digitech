# Task Board

> Written by the Orchestrator.
> **Developer pause note:** Paused after `phase-00/auth-repo-contracts` (`2742c5a`, Section B items 1–6) due to Programmer unavailability. `phase-00/auth-audit-query-conformance` (Section B items 7–10) is scoped and waiting to resume when the Programmer returns.

## Active Task

**Branch:** `phase-00/auth-audit-query-conformance`
**Base:** `phase-00/auth-repo-contracts`
**Roadmap reference:** [Phase 00 — Auth, Section B items 7–10 (Provider-neutral domain and API contracts)](../../docs/roadmap/00-Auth/PLAN.md#b-provider-neutral-domain-and-api-contracts)

### Goal
Complete the remaining Phase 00 Section B contracts in `libs/console/domain` and `libs/console/data-access` (audit coverage/redaction/retention, tenant-safe pagination/query contracts, clock/expiry/time-skew rules, and typed conformance scenario definitions) alongside [CONFORMANCE.md](../../docs/roadmap/00-Auth/CONFORMANCE.md).

### Scope
- **Audit coverage, redaction, retention & trusted write ownership (item 7):**
  - Extend `libs/console/domain/src/lib/schemas/auth-audit.ts` (or add a focused companion module) with:
    - Required audited operations map/check (every privileged, lifecycle, membership, invitation, recovery, and revocation transition) and trusted-write-only ownership rule
    - Value-level + key-level redaction helper (`redactAuthAuditMetadata`) so secret-bearing values/keys cannot leak even under benign keys
    - Retention policy metadata/constants (e.g., minimum audit retention days, immutable `serverTimestamp`, `DELETED` identity reference retention)
- **Tenant-safe pagination / query contracts (item 8):**
  - Add cursor/limit-bounded query & page result schemas in `libs/console/domain` (e.g., `auth-query.ts` exported from `schemas/index.ts`) for workspace memberships, invitations, and auth audit events, requiring explicit tenant scope (`workspaceId` for workspace-scoped callers; `null`/global only for `ADMIN`) so Firestore rules / trusted functions can enforce them without leaking cross-workspace data.
  - Add the corresponding read/list query methods on `Phase00AuthRepo` (`libs/console/data-access/src/lib/repos/phase00-auth.repo.ts`).
- **Clock ownership, expiry semantics & time-skew tolerance (item 9):**
  - Add server-clock & expiry evaluation helpers/constants in `libs/console/domain` (e.g., `auth-clock.ts`): server-generated timestamp ownership, bounded clock-skew tolerance constant, and pure deterministic evaluators for 15m idle lock, 12h max session age, and 7-day invitation expiry.
- **Conformance scenarios (item 10):**
  - `docs/roadmap/00-Auth/CONFORMANCE.md` (drafted by Orchestrator) defines the 24 scenario IDs; verify alignment with `Phase00AuthRepo` and domain contracts (no code duplication).
- Preserve all existing console app behavior and format all new/touched files with `oxfmt`.

### Acceptance criteria
- All new schemas export `<Name>Schema` + inferred `<Name>` type, strict TypeScript (no `any`), zero Firebase SDK types.
- Tenant-scoped queries cannot omit or bypass `workspaceId` for non-`ADMIN` callers.
- Clock/expiry evaluators deterministically enforce 15m idle lock, 12h max session age, 7d invitation expiry, and bounded time-skew tolerance.
- Audit redaction strips/rejects both secret-bearing keys and secret-like values.
- `nx run @console/domain:typecheck`, `nx run @console/data-access:typecheck`, lint, `oxfmt --check`, and `pnpm test` (with Reviewer unit tests for audit redaction, query tenant scoping, and clock/expiry helpers) pass cleanly.
- Approved by Reviewer and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
| `phase-00/auth-domain-schemas` | Added Phase 00 provider-neutral auth domain Zod schemas & inferred types in `libs/console/domain`, commit `0aa9378`. |
| `phase-00/nx-sync-and-tests` | Resolved Nx TS sync drift and Vitest config/full-suite failures (`dist/**` and unused `popover/**` excluded), commit `d13b988`. |
| `phase-00/auth-repo-contracts` | Added Phase 00 `Phase00AuthRepo`, operation/idempotency schemas, and `auth-authorization` evaluator, commit `2742c5a`. |
