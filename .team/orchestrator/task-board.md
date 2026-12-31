# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p1t3-lock-screen-switch-user`
- **Goal:** Add lock-screen switch-user flow and session/cart rules for shared-tablet mock mode (console scope).
- **Scope:**
  - Console scope only (`apps/console/`, `libs/console/**` as needed). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Track staff who have signed in on this tablet (mock/local source, no secrets; e.g. localStorage list of id/handle/displayName/avatarUrl). Expose via console data-access/mock auth (or small focused service) so lock screen can render them.
  - Update lock screen UI (`libs/console/feature/lockscreen`) to show known tablet users and support:
    - same person unlocks with password (existing path kept),
    - selecting a different person goes to sign-in flow for that person (prefill identifier) and signing in replaces the session.
  - Enforce session/cart rules: unfinished cart survives lock; cart is cleared when a different user signs in (including activation path). Persist new-order cart in local storage keyed by user/workspace (minimal, safe JSON/Zod-validated parse) and clear on user change / successful submit as appropriate.
  - Lock screen must reveal no customer details in widgets/visible content (verify active-orders widget shows no customer name/details; adjust only if needed).
  - Apply "turn off password saving in tablet browser" for lock-screen password entry (e.g. `autocomplete="off"` / appropriate attributes) without breaking current password-manager-unfriendly mock QA where unnecessary.
  - Keep Material/a11y/mobile-first/cyberpunk styling rules and existing notification patterns.
  - Run affected typecheck/lint/build (and existing targeted tests if impacted); record commands/results.
- **Acceptance criteria:**
  - Lock screen lists staff who signed in on this tablet and supports switch-user flow in mock mode.
  - Same user unlocks with password; different user sign-in replaces session.
  - Unfinished cart survives lock and is cleared when a different user signs in.
  - Lock screen reveals no customer details.
  - Affected console checks pass with commands recorded.
  - No files under excluded libs changed.
- **Unit tests:** not required
- **Out of scope:**
  - Real Firebase auth/device management (P2+).
  - Full offline/multi-device sync.
  - New spec files.
  - Editing excluded landing/popover/image-cropper-demo areas.

## Backlog

1. `P1T4` Reduce stock on payment, use local time on receipts, take store name from settings.
2. `P1T5` Make orders live and page them with "Load more".
3. `P1T6` Keep mock data after a reload (`persistDb`).
4. `P1T7` Walk through the day with an owner and update roadmap.
5. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
