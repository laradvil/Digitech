# Planned Phase 18 — Shared Console Frame and UI Foundations

Apply Phase 17 findings that affect multiple routes or the authenticated
application frame. Final scope and acceptance criteria are set from the audit
register before implementation begins.

## Candidate Tasks

- [ ] Align shell content frame, navigation spacing, page gutters, and narrow
  viewport behavior across authenticated routes.
- [ ] Consolidate only demonstrably repeated page-level composition through
  existing shared primitives or a narrowly scoped reusable console UI
  component.
- [ ] Align shared page header, surface, focus, and interaction treatments with
  semantic `--pos-*` / `--mat-sys-*` tokens and Tailwind v4 utilities.
- [ ] Verify loose/compact density, theme/accent variants, keyboard focus,
  reduced motion, and responsive behavior in all consuming routes.
- [ ] Record local build, lint, test, and targeted visual verification results
  after the developer runs them.

## Exit Criteria

- Shared changes address multiple audited inconsistencies and have no
  feature-specific custom class leakage.
- Consuming routes retain their behavior and satisfy their audit acceptance
  criteria at mobile, tablet, and desktop sizes.
