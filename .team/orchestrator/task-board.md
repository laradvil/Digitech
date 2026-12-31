# Task Board

> Written by the Orchestrator.

## Active Task

- **Branch:** `p1t1-password-auth-contract`
- **Goal:** Replace PIN-based auth with password-based auth in console domain schemas, `AuthRepo` contract, mock data-access, and compile-safe console consumers (console scope only).
- **Scope:**
  - Console scope only (`apps/console/` + `libs/console/**` + console-shared deps as needed). Do not touch/consume `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`.
  - Inventory PIN contract/usages in console auth flow: `libs/console/domain/src/lib/schemas/auth-credential.ts` (+ exports/index), `libs/console/data-access/src/lib/repos/auth.repo.ts` and `user-management.repo.ts` (+ indexes), mock auth/user-management repos, mock DB, mock seeds/seed wiring, QA accounts config, lockscreen feature pages (signin/activate/lockscreen), users feature reset action/labels wiring, and console i18n strings under `apps/console/public/i18n/**` that reference PIN for these flows.
  - Replace PIN with password in domain schemas/types: remove/replace PIN-specific schemas/constants with password-based equivalents (Zod-validated). Keep provider-neutral names/shapes. Use a sensible password policy (trimmed string, min 8 chars, max 128 chars unless an existing constraint suggests otherwise); document via schema validation/messages. Keep activation code as single-use activation proof (not a password).
  - Update `AuthRepo` contract to password-based methods/inputs (sign-in, activate+set-password, unlock/reauthenticate, enroll/change password, cooldown/state naming as appropriate). Remove PIN-named methods/inputs from active contract.
  - Update `UserManagementRepo` reset method naming/semantics to password terminology (e.g. initiate password reset / reset credential to pending activation) and update mock implementation accordingly.
  - Update mock DB/seeds: `pinCredentials` -> password credential metadata naming/storage, reset/record/failure methods, audit actions/messages (`PIN_*` -> password equivalent), QA accounts config field (`pin` -> `password`) and seed fixtures.
  - Update console consumers for compile safety and contract consistency: lockscreen signin/activate/lockscreen pages + templates, users page/spec references to reset method/labels, any other console code importing PIN types/methods. Keep UI changes minimal/functional (P1T2 will refine UX), but no PIN wording/contract remains in active console auth flow.
  - Update affected console i18n JSON keys/values (en/id) for touched auth/user-management flows so UI text matches password model.
  - Run affected typecheck/lint/tests (per repo rules / testing policy `shared`; no new unit tests). Record commands/results.
- **Acceptance criteria:**
  - No PIN-based auth contract remains in active console auth flow (domain schemas/repos, mock repos/db/seeds, QA config, console lockscreen/users consumers, touched i18n).
  - Mock auth supports password-based sign-in and activation (activation code + set password) path; lock/unlock uses password.
  - Domain/data-access interfaces remain provider-neutral and validate inputs with Zod.
  - Affected console projects typecheck/lint pass (and existing targeted tests still pass) with commands recorded.
  - No files under `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/` changed.
- **Unit tests:** not required
- **Out of scope:**
  - P1T2/P1T3 UX polish beyond compile-safe/minimal functional password flow (switch-user UI, broader redesign).
  - Firebase/Auth emulator/real auth provider (P2+).
  - Changing business permissions/roles unrelated to password auth.
  - Editing excluded landing/popover/image-cropper-demo areas.
- **Review status (Round 1):** `CHANGES_REQUESTED` (see `.team/reviewer/checklist.md`).
  - F1 (resolved by developer decision): existing-spec edit allowed for this exact minimal rename in `libs/console/feature/users/src/lib/users.page.spec.ts` (3 literals). No further spec edits unless required.
  - F2 (blocking, Programmer-fixable, Round 2): lockscreen password inputs still enforce PIN-era `maxlength="6"` / `pattern="[0-9]{6}"` in signin/activate/lockscreen templates, blocking >=8-char passwords.

## Backlog

1. `P1T2` Update sign-in, activation and lock screens.
2. `P1T3` Add switch user to the lock screen.
3. `P1T4` Reduce stock on payment, use local time on receipts, take store name from settings.
4. `P1T5` Make orders live and page them with "Load more".
5. `P1T6` Keep mock data after a reload (`persistDb`).
6. `P1T7` Walk through the day with an owner and update roadmap.
7. `P2+` Firebase/real sale/ready/pilot per `docs/roadmap.md`.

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
