# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p0t3-fix-product-timestamp-defaults`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version, §2 "MUST preserve existing behavior" removed by developer): console-only scope; no touch/consume of excluded libs; reuse existing `TimeUtil.toUTCNoMs` and Zod schema patterns; strict TypeScript; shared shapes stay in shared domain modules (§5).
- Follows PROJECT.md Rules for the Programmer: reuse order respected (existing util/schema, no new abstraction); Tailwind/custom-CSS rules N/A (domain schema only).
- Testing policy `shared`, but `reviewer.unitTests=disabled` and task `Unit tests: not required`: no new unit tests or test files; verification via scoped typecheck/lint and existing console checks only.

### Changes

- `libs/console/domain/src/lib/schemas/product.ts` (lines 26–27): changed `ISODateSchema.default(TimeUtil.toUTCNoMs(new Date()))` to factory defaults `ISODateSchema.default(() => TimeUtil.toUTCNoMs(new Date()))` for `createdAt`/`updatedAt`, so values are generated at parse/defaulting time instead of module-load time. Format unchanged (ISO UTC, no ms). Schema/type exports (`ProductSchema`, `AddProductSchema`, `PatchProductSchema`, inferred types) untouched.
- Nearby-schema check (no changes): `grep -rn "new Date" libs/console/domain/src/lib/schemas/ libs/shared/domain/src/` matched only the two `product.ts` lines above. Other `.default(...)` values in console domain schemas are static primitives/arrays/objects, not timestamps. `transaction-report-date-window.ts` `now = new Date()` is a function-parameter default evaluated per call, not the same anti-pattern.

### Verification

- Repro (isolated Zod pattern, installed `zod`, no spec file created): static `.default(toUTCNoMs(new Date()))` parsed twice 1.1s apart → identical timestamps (`same=true`), reproducing the module-load freeze. After fix pattern `.default(() => toUTCNoMs(new Date()))` → timestamps differ (`same=false`), both ISO UTC no-ms (`...Z`, no `.mmm`).
- `pnpm nx run @console/domain:typecheck` → succeeded.
- `pnpm nx run @console/domain:lint` → succeeded.
- `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)` (existing console tests, unchanged).
- `pnpm exec oxfmt --check libs/console/domain/src/lib/schemas/product.ts` → correct format.
- No excluded-area files changed; no test files created/edited.

### Notes for the Reviewer

- `AddProductSchema` omits `createdAt`/`updatedAt` and `PatchProductSchema` derives from it, so the timestamp defaults only apply when parsing full `ProductSchema` values.
- Orchestrator bookkeeping files (`history.md`, `task-board.md`, `docs/roadmap-tasks.md`) were already modified in the working tree at task start (carried in per handoff); not changed by Programmer in this task.
