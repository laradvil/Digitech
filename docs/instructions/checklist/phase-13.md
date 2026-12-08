# Checklist: Phase 13 — Role-Aware Dashboard Analysis (P2)

Activate `libs/console/feature/dashboard` as an analytics destination. Use the
same workspace-scoped report definitions as Phase 12 so the dashboard and
transaction reports agree.

- [ ] Define the dashboard metrics, date-window behavior, local-calendar boundaries, and currency treatment before building charts or summary cards.
- [ ] Add a `/terminal/dashboard` route and capability-filtered navigation, revalidating dashboard access and data scope in the repository/provider boundary.
- [ ] CASHIER analytics must be limited to the signed-in cashier's own orders and performance. OWNER analytics must cover the entire active workspace and include comparable per-cashier performance. Global ADMIN analytics must follow the selected active workspace. Custom roles follow explicit grants and cannot bypass these data scopes.
- [ ] Reuse Phase 12 report aggregations and date windows; show workspace totals and cashier comparisons only to authorized workspace-wide viewers.
- [ ] Build a responsive, accessible, localized dashboard using shared console components, design tokens, and the required Steam Big Picture/cyberpunk visual system.
- [ ] Verify cashier isolation, Owner workspace-wide and per-cashier analytics, ADMIN active-workspace switching, custom-role denial, date-window consistency, and empty/loading/error states.

**Depends on:** [Phase 11: Workspace isolation](./archives/08-phase-11.md) and [Phase 12 report definitions](./archives/09-phase-12.md)

**Exit criteria:** Cashiers see only their own analytics; Owners see whole-workspace performance including each cashier; global ADMIN sees the selected workspace; all totals match the corresponding Phase 12 reports.
