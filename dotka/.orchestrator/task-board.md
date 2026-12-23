# Task Board

> Written by the Orchestrator.
> **Scope exclusion:** `apps/landing` and `libs/landing/**` are excluded from current Phase 00 scope (to be done later).
> **Archive rule:** completed tasks live in [`archive/task-board-completed.md`](./archive/task-board-completed.md). Programmer and Reviewer must ignore the archive; only the Active Task (plus the latest completed entry below as context) is current.

## Active Task

None. All implementation tasks are approved; awaiting the developer's manual testing with the new dev panel, merge confirmation and Phase 00 sign-off.

---

---

## Latest Completed (context only)

**Branch:** `phase-00/dev-testing-controls` (commits `ff69aa7`, `1716239`, `11c4345`; `APPROVED` Round 4)
**Summary:** Dev-only floating testing panel: offline toggle wired to `MockPhase00AuthRepo.setOnline`, quick-login dropdown for all nine seeded Phase 00 accounts with role labels and admin TOTP hints, prefilled sign-in (transient). Production exclusion verified in the emitted bundle (1.29 MB, no panel code or credentials); the dev build still includes it. `pnpm verify` 263/263 tests.
**Full history:** [`archive/task-board-completed.md`](./archive/task-board-completed.md).
