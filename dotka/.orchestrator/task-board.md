# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).
> **Archive rule:** completed tasks live in [`archive/task-board-completed.md`](./archive/task-board-completed.md). Programmer and Reviewer must ignore the archive; only the Active Task (plus the latest completed entry below as context) is current.

## Active Task

None. Merge confirmed by the developer (2026-12-24); `PLAN.md` Section F is fully ticked. Awaiting the final Phase 00 end-to-end Auth sign-off.

---

---

## Latest Completed (context only)

**Branch:** `phase-00/frontend-auth-activation-param-mapping` (commit `c66bd33`; `APPROVED` Round 1)
**Summary:** Malformed activation params now render the generic terminal invalid/expired `EmptyState` (pre-validated with the domain email schema; boundary `RepoError('VALIDATION')` maps to the same state) instead of `SERVICE_UNAVAILABLE`; transport errors and aborts keep their existing mappings, and the valid-link path is unchanged. `pnpm verify --no-build` 3/3, 266/266 tests.
**Full history:** [`archive/task-board-completed.md`](./archive/task-board-completed.md).
