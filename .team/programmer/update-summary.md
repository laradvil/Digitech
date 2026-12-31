# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the commit description.

## Recent Changes Summary

**Branch:** `p1t4-order-stock-receipt-fixes`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only (`libs/console/**`); no touch/consume of excluded libs; reuse existing mock payment completion, workspace records, Product/Receipt schemas (Zod `parse` on writes), and `LocalizationService.formatDate`; no new dependencies or specs.
- Testing policy `shared`, `reviewer.unitTests=disabled`, task `Unit tests: not required`, standing rule (never new spec files): existing specs only touched if strictly required by a behavior change (flag if so); verification via lint/build/existing specs.

### Changes

- Stock reduction on payment (`libs/console/data-access-mock/src/lib/mock-database.ts`): in `completePaymentsAtomically`, after completions are applied, product stock is reduced once per completed order by aggregating `order.items` quantities per `productId` (duplicate lines summed), clamped at zero (`Math.max(stock - reduction, 0)`), written via `ProductSchema.parse` with `updatedAt = now`; unknown product ids are ignored defensively. Dedupe-safe by existing design: `completePayment` returns the stored completion for a repeated `requestId` before reaching the atomic path, batch duplicate orders are rejected, and a second payment attempt on a paid order conflicts — so retries cannot double-reduce.
- Store name from workspace: generated receipts now use `storeName: this.ctx.must(this.workspaces, order.workspaceId, 'Workspace').name` instead of hardcoded `'Warung Kendari'`; seed receipts (`seeds/receipts.ts`, both entries) aligned to the default workspace name `'Default Workspace'`. No `'Warung Kendari'` remains anywhere in `libs/console`/`apps/console` (grep clean). Receipt schema/provider-neutral shapes unchanged.
- Local-time receipt display: stored `issuedAt` stays ISO; the on-screen receipt panel in `order-payment-dialog.html` now shows an "Issued" row (`console.payment.issued`, existing i18n key) formatted with `i18n.formatDate(result.receipt.issuedAt, 'medium')` (Angular medium = date+time in the runtime local timezone, no UTC override), matching the existing printed-receipt formatting in `order-payment-dialog.ts`.

### Verification

- Lint: `pnpm nx run-many -t lint --projects=@console/data-access-mock,@console/feature-orders` → passed (re-run after oxfmt formatting of `mock-database.ts`).
- Build: ephemeral `pnpm nx sync` (pre-existing workaround, reverted after) + `pnpm nx run @app/console:build:production` → exit 0, initial total **807.53 kB**, no budget warnings.
- Existing targeted tests: `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)` (payment-dialog spec unchanged and still passing with the new Issued row).
- Grep: no `'Warung Kendari'` in console scope; excluded-area check on `git diff --name-only` → no landing/popover/image-cropper-demo files.

### Notes for the Reviewer

- Stock clamp at zero is deliberate per scope ("no negative stock"): if stock was consumed by an earlier payment between order creation and this payment, this completion floors at 0 rather than failing the payment.
- Workspace lookup uses `ctx.must(...)`, consistent with other mock-database lookups; order workspaces are validated at DB hydrate, so a missing workspace would already be inconsistent state.
- No spec files created or edited; no seed stock quantities changed (reduction happens at payment time on live mock data).
