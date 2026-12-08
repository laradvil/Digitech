# Checklist: Phase 12 — Transaction History and Reports (P1)

Add a workspace-scoped reporting page with a paginated transaction history.
Make its access rules and aggregation boundaries provider-neutral and enforce
them in the trusted data layer as well as the UI.

**Status:** Complete. The local developer reports that build, lint, and tests
pass.

- [x] Define the report/history row contract over Orders, Payments, Transactions, and TransactionHistories so paid records are not double-counted and canceled orders remain identifiable; define totals that separate paid revenue from canceled amounts and aggregate across the selected date range independently of history status and pagination.
- [x] Add a closed `reports:read` permission (or an explicitly approved equivalent) and seed the built-in grant policy: CASHIER sees only their own cashier-assigned records; OWNER sees the full active workspace, including all cashiers; global ADMIN sees only the selected active workspace. Revalidate actor, workspace, and cashier scope at repository boundaries.
- [x] Add a dedicated `/terminal/reports` route/navigation destination for transaction history and report summaries; keep payment and cancellation mutation flows on the Orders page.
- [x] Provide date filters for a selected date, Today, This week, This month, and Last 12 months, using consistent local-calendar boundaries and time zone. OWNER, global ADMIN, and explicitly granted workspace-wide custom roles can use all ranges; CASHIER and custom roles without `orders:filter-any-date` remain limited to Today and their own records.
- [x] Filter history by `CANCELED` and `PAID` (display the paid/completed state as **Completed / Paid**); exclude pending orders from the completed/canceled history unless an explicit later requirement adds them.
- [x] Add pagination with a default page size of 10 and exactly 10, 25, 50, and 100 as choices; preserve correct totals and reset/clamp the page when filters change.
- [x] Show loading, empty, error, and populated states with responsive, accessible, localized console patterns.
- [x] Verify date boundaries, status filtering, totals, pagination, workspace isolation, Owner/Cashier/Admin visibility, and denied cross-cashier access at repository and route boundaries.

**Depends on:** [Phase 11: Workspace isolation](./08-phase-11.md) and the existing [Phase 10: Authorization foundation](./07-phase-10.md)

**Exit criteria:** authorized users see correct paginated, date-filtered completed and canceled history and trustworthy date-scoped report totals for only their permitted workspace/cashier scope. Status and pagination filters do not change summary totals.
