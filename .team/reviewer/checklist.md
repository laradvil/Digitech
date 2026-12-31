# Review Checklist

> Written by the Reviewer.

**Branch:** `p1t4-order-stock-receipt-fixes`
**Base:** `dev/v2`
**Reviewed round:** 1
**Status:** `APPROVED`

Status values: `PENDING`, `CHANGES_REQUESTED`, `APPROVED`.

## Checks

- [x] Non-unit-test verification: STATIC ONLY (`PROJECT.md` Verify command is `none`; contract requires static review when `none` — no project verification commands run). Static inspection of diff (`mock-database.ts` payment completion + receipt generation, `seeds/receipts.ts`, `order-payment-dialog.html`). No excluded-area files changed.
- [x] Unit tests: `DISABLED` (`.team/config.json` `reviewer.unitTests=disabled`, task board `Unit tests: not required`) — no unit tests created/changed/run by Reviewer; no spec files created/edited. Programmer-reported (not rerun): lint `@console/data-access-mock` + `@console/feature-orders` passed; prod build exit 0 (807.53 kB, no budget warnings); existing vitest baseline 2 files/4 tests passed (payment-dialog spec unchanged).
- [x] Contract Compliance note present and matches the changes.
- [x] Acceptance criteria met (static evidence): stock reduced once per completed payment in `completePaymentsAtomically` (aggregated by productId, clamped `Math.max(stock-reduction,0)`, `ProductSchema.parse` write, unknown ids ignored); dedupe-safe because existing requestId retry returns stored completion before atomic path and paid-order re-payment conflicts. Receipt `storeName` sourced from workspace name (`ctx.must(workspaces, order.workspaceId).name`), seed receipts aligned to `Default Workspace`, no hardcoded store name remains in console scope. On-screen receipt shows local-time Issued row via `i18n.formatDate(result.receipt.issuedAt, 'medium')`; stored ISO unchanged.
- [x] Project Contract and project rules followed (console-only scope, Zod-validated writes, reuse existing patterns/services, no new deps/spec files).
- [x] No secrets in the diff (static inspection).

## Findings

None.

## Suggestions

- Non-blocking: stock is floored at 0 (intentional/defensive) so an over-sold pre-existing state would silently clamp rather than surface an inventory inconsistency; acceptable for mock mode, but real backend should enforce/record the invariant explicitly.
