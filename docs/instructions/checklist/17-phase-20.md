# Planned Phase 20 — Dashboard and Reports Consistency

Align the analytics and transaction-history screens using the Phase 17 findings
and shared foundations. Dashboard and Reports are the initial scope; expand only
if the audit identifies a direct shared dependency.

## Candidate Tasks

- [ ] Align page header, metric summary, date-range controls, and filter
  hierarchy while retaining the shared `MetricSummary` component.
- [ ] Align table/panel framing, loading/error/empty states, and responsive
  behavior across dashboard and reports.
- [ ] Check date controls, metric layouts, and comparison content at mobile,
  tablet, and desktop sizes in both density modes.
- [ ] Preserve semantic accent roles, locale/currency formatting, access-aware
  content, keyboard behavior, and reduced-motion support.
- [ ] Record local build, lint, test, and targeted visual verification results
  after the developer runs them.

## Exit Criteria

- Dashboard and Reports have a coherent shared visual hierarchy and retain
  their existing date, authorization, and reporting semantics.
