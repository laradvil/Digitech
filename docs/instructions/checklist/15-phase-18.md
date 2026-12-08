# Planned Phase 18 — Shared Console Frame and UI Foundations

Apply Phase 17 findings that affect multiple routes or the authenticated
application frame. Final scope and acceptance criteria are set from the audit
register before implementation begins.

## Candidate Tasks

- [ ] Define and apply content-width patterns for full-width operational work,
  constrained preference forms, and directory/management screens; reconcile
  shell `max-w-8xl` with Settings (`56rem`) and Workspaces (`72rem`).
- [ ] Align shell navigation, top-bar controls, page gutters, and narrow
  viewport behavior across authenticated routes.
- [ ] Remove page-specific layout class names where Tailwind utilities express
  the layout; consolidate a repeated pattern only when the audit confirms it
  recurs beyond one feature.
- [ ] Review shared header action wrapping and retain the existing `PageHeader`
  API unless implementation evidence shows a missing reusable capability.
- [ ] Use semantic `--pos-*` / `--mat-sys-*` tokens and Tailwind v4 utilities
  for shared surface, focus, and interaction treatments.
- [ ] Verify loose/compact density, theme/accent variants, keyboard focus,
  reduced motion, and responsive behavior in all consuming routes.
- [ ] Record local build, lint, test, and targeted visual verification results
  after the developer runs them.

## Exit Criteria

- Shared changes address multiple audited inconsistencies and have no
  feature-specific custom class leakage.
- Consuming routes retain their behavior and satisfy their audit acceptance
  criteria at mobile, tablet, and desktop sizes.
