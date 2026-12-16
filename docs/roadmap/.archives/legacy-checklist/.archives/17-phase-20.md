# Phase 20 — Dashboard and Reports Consistency

Align the analytics and transaction-history screens using the Phase 17 findings
and shared foundations. Dashboard and Reports are the initial scope; expand only
if the audit identifies a direct shared dependency.

## Candidate Tasks

- [x] Match Reports date-range menu selection visuals and `aria-pressed` state
      to Dashboard, using shared semantic utilities rather than the Orders-scoped
      `active-menu-option` class.
- [x] Match Dashboard cashier-table headers to Reports' semantic surface and
      label typography while keeping the dashboard's five-column data layout.
- [x] Align the duplicated date-range/filter panel composition and repeated
      cyber surface/shadow treatment while retaining the shared `MetricSummary`
      component.
- [x] Align table/panel framing, loading/error/empty states, and responsive
      behavior across dashboard and reports without forcing their distinct metric
      counts or comparison content into identical layouts.
- [x] Check date controls, metric layouts, and comparison content at mobile,
      tablet, and desktop sizes in both density modes.
- [x] Preserve semantic accent roles, locale/currency formatting, access-aware
      content, keyboard behavior, and reduced-motion support.
- [x] Record local build, lint, test, and targeted visual verification results
      after the developer runs them.

## Exit Criteria

- Dashboard and Reports have a coherent shared visual hierarchy and retain
  their existing date, authorization, and reporting semantics.

**Verification:** The local developer reported that all Phase 20 checks passed.
