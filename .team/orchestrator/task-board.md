# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `none` (P1 complete; P2 checkpoint)
- **Goal:** Await developer go-ahead for P2 (`P2T1` Firebase setup).
- **Scope:**
  - No active implementation task. P0 and P1T1-P1T6 merged locally to `dev/v2` (P1T2-P1T6 merged during P1 execution). P1T7 owner walkthrough passed (developer confirmed, 2026-12-31, mock mode); roadmap/docs updated on branch `p1t7-owner-walkthrough-update`.
- **Acceptance criteria:**
  - Developer confirms P2 start and gives any Firebase/project constraints.
- **Unit tests:** not required
- **Out of scope:**
  - Starting P2 without developer go-ahead.

## Backlog

1. `P2T1` Add `firebase.json`, emulators, dev/prod projects, Firestore `asia-southeast2`.
2. `P2T2` Move to Blaze plan and set budget alert (may require manual developer action).
3. `P2T3` Write Functions: create workspace, create staff, activate, suspend.
4. `P2T4` Write Security Rules with tests (workspace + permissions from custom claims).
5. `P2T5` Build Firebase `AuthRepo`: sign-in, lock, switch user.
6. `P2T6` Register providers in production and choose mock or Firebase per repository.
7. `P3+` First real sale / ready for one store / pilot per `docs/roadmap.md`.

## Known Flakes

| Test | Failure rate | First seen |
| --- | --- | --- |

## Decisions

| Date | Decision |
| --- | --- |
| 2026-12-31 | Developer: focus only on `apps/console/` + its dependencies. Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`; if console/deps depend on them, remove the dependency/usage. No confirmation needed; do not get stuck. |
| 2026-12-31 | Developer: P0T2 (landing lint) is skipped/N-A for console scope. |
| 2026-12-31 | `docs/roadmap-tasks.md` is a reference plan maintained by Orchestrator; active execution remains in `.team/orchestrator/task-board.md`. |
| 2026-12-31 | Developer (P0T1 F1): one-time exception granted for Programmer-created `test/console-data-access.ts` as P0T1 console-test-baseline support shim; Reviewer may proceed with review/approval (no code change required for this finding). |
| 2026-12-31 | Developer: Orchestrator may merge approved task branches into `dev/v2` locally and continue P0 tasks without waiting for per-task developer merge confirmation; stop at P1 checkpoint. Do not push unless explicitly asked. |
| 2026-12-31 | Developer (P0T4 F1): explicitly approved option 1 one-time exception for the exact minimal type-alignment edit in `libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` (`taxRatePercent: 0` literals only). Reviewer may proceed. |
| 2026-12-31 | P0T6 note: Programmer flagged possible follow-up to sync `functions/src` from `main` into `dev/v2` (not done; needs developer decision/scope). |
| 2026-12-31 | P1T1 scope note (Orchestrator): roadmap splits P1T1 (contract/mock) and P1T2 (screens), but active console screens compile against auth contract; P1T1 includes minimal compile-safe consumer/i18n updates so no PIN contract remains in active console auth flow, while P1T2 handles remaining UX polish. |
| 2026-12-31 | Developer (P1T1 F1 / standing rule): if an existing spec file needs adjustment to stay correct with a task change, no developer confirmation is needed to adjust it; Programmer/Reviewer may make the minimal necessary change. **Never introduce any new spec files.** (Applied to P1T1 F1: one-time exception for exact 3-literal rename in `libs/console/feature/users/src/lib/users.page.spec.ts` recorded/approved.) |
| 2026-12-31 | Developer confirmed P1 owner walkthrough passed (mock). Gap noted: kitchen ticket/print flow not available in UI yet (tracked under P4T1). |
