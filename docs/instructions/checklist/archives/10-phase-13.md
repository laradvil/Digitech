# Checklist: Phase 13 — Role-Aware Dashboard Analysis (P2)

Activate `libs/console/feature/dashboard` as an analytics destination. Use the
same workspace-scoped report definitions as Phase 12 so the dashboard and
transaction reports agree.

## Dashboard metric contract

- Use one report row per completed/paid or canceled order. Show completed
  count, canceled count, paid revenue, canceled amount, average paid ticket
  (paid revenue divided by completed count, or zero when there are none), and
  canceled share (canceled count divided by all completed/canceled rows, or
  zero when there are none).
- Use the Phase 12 local-calendar windows: selected date, Today, This week
  (Monday through today), This month (month start through today), and Last 12
  months (from the first of the month eleven months earlier through today).
  Boundaries use the browser's local time zone. CASHIER is restricted to Today.
- Workspace-wide viewers (ADMIN in the selected active workspace, OWNER, and
  custom roles granted `orders:filter-any-date`) see per-cashier comparisons.
  Other actors see only their own aggregate and no peer comparison.
- Preserve the stored monetary value and format it using the user's configured
  display currency and locale. Display formatting does not convert the amount.

- [x] Define and implement the dashboard metric contract, date-window behavior, local-calendar boundaries, and currency treatment before building charts or summary cards.
- [x] Add a `/terminal/dashboard` route gated by `reports:read` and capability-filtered navigation, revalidating dashboard access and data scope in the transaction report repository/provider boundary.
- [x] CASHIER analytics must be limited to the signed-in cashier's own orders and performance. OWNER analytics must cover the entire active workspace and include comparable per-cashier performance. Global ADMIN analytics must follow the selected active workspace. Custom roles follow explicit grants and cannot bypass these data scopes.
- [x] Reuse Phase 12 report aggregations and date windows; show workspace totals and cashier comparisons only to authorized workspace-wide viewers.
- [x] Build a responsive, accessible, localized dashboard using shared console components, design tokens, and the required Steam Big Picture/cyberpunk visual system.
- [x] Verify cashier isolation, Owner workspace-wide and per-cashier analytics, ADMIN active-workspace switching, custom-role denial, date-window consistency, and empty/loading/error states.

**Depends on:** [Phase 11: Workspace isolation](./archives/08-phase-11.md) and [Phase 12 report definitions](./archives/09-phase-12.md)

**Exit criteria:** Cashiers see only their own analytics; Owners see whole-workspace performance including each cashier; global ADMIN sees the selected workspace; all totals match the corresponding Phase 12 reports.
