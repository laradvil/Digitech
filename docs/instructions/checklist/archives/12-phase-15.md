# Checklist: Phase 15 — Reusable Console Metrics Summary

Extract the repeated summary heading and metric-card presentation from the
Dashboard and Reports pages into a focused reusable component in
`libs/console/ui/`. Reuse the component from both features while keeping each
feature responsible for its own data, permissions, calculations, and localized
copy.

## Component contract

- Add a console UI library for the metrics summary and expose it through the
  library index and a stable `@lib/console-ui-*` path alias.
- Keep the component presentation-only. It receives a translated summary
  heading, a translated date-window label, and an immutable list of metric
  items. Each item carries a translated label and formatted value, an icon, and
  a semantic `PosTone`.
- Do not inject report repositories, localization services, or feature state
  into the shared component. Dashboard and Reports retain their respective
  metric calculations, amount/number formatting, loading/error/access states,
  and date-window logic.
- Support both page metric sets: six dashboard metrics (completed count,
  average ticket, paid revenue, canceled amount, canceled count, and canceled
  share) and four Reports metrics (completed count, canceled count, paid
  revenue, and canceled amount).
- Keep the summary heading and date label in the component so the two pages
  share the same hierarchy. The period label remains supplied by its page and
  continues to reflect that page's authorized date scope.
- Give the summary a named semantic region with a heading, readable labels and
  values, and decorative icons hidden from assistive technology. The metric
  cards are informational and must not look or behave like controls.

## Design and responsive behavior

- Follow the cyberpunk / Steam Big Picture visual language established by the
  Orders page and existing shared primitives: use `PosCyberSurfaceDirective`,
  `PosToneDirective`, and `PosCascadeItemDirective` where appropriate.
- Use Tailwind CSS v4 utilities for card layout, spacing, typography, and
  responsive behavior. Do not add custom page/feature class names or
  component-specific CSS when utilities and shared primitives express the
  treatment.
- Preserve semantic `--pos-*` / `--mat-sys-*` tokens, density behavior,
  light/dark themes, semantic accent tones, readable long currency values, and
  reduced-motion behavior from the cascade primitive.
- Choose a responsive grid that works with both four and six metrics across
  mobile, tablet, and desktop widths, without leaving cramped cards or an
  awkwardly sparse final row. If the two screens need different desktop column
  counts, expose a small typed layout input with explicit static utility
  variants; do not construct Tailwind classes dynamically.
- Preserve the existing visual meaning of each metric's tone and icon while
  aligning card padding, value hierarchy, icon treatment, and date-label
  placement between the pages.

## Integration and documentation

- Replace the duplicated summary sections in
  `libs/console/feature/dashboard/src/lib/dashboard.page.html` and
  `libs/console/feature/reports/src/lib/reports.page.html` with the reusable
  component.
- Remove metric-card-only imports and obsolete local metric view-model types
  from the page classes after the templates no longer need them. Keep any
  shared `PosTone` type at the component boundary.
- Add the UI library to the active dependency list and describe the shared
  summary primitive in `docs/instructions/PRODUCT.md`.
- Keep all existing English and Indonesian labels in their feature catalogs;
  the new component must not introduce its own duplicate catalog scope.

## Verification and exit criteria

- [x] Confirm both pages render the correct metric set, values, labels, tones,
      icons, heading, and date-window label for their existing data and access
      scopes.
- [x] Confirm dashboard totals and Reports summary values remain independent
      of the selected history status filter and pagination.
- [x] Confirm responsive layout, loose/compact density, light/dark themes,
      visible contrast, semantic region/heading structure, and reduced-motion
      behavior.
- [x] Run targeted local build, lint, unit/component tests, and console E2E
      checks; leave verification to the local developer.
- [x] Update active product documentation and archive this phase only after
      the local developer reports passing build, lint, tests, and E2E checks.

**Scope:** Dashboard and Reports summary presentation plus the new reusable
console UI library. Do not change report aggregation, authorization, filters,
or other dashboard/report sections.

**Verification:** The local developer reported that styling is complete and
build, lint, tests, and E2E checks passed.
