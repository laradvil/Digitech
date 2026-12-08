# Phase 17 — Console Layout and Design-System Consistency Audit

Audit the active Project Posisu console for layout and design-system
inconsistencies, then turn the findings into small, reviewable implementation
phases. This phase is an inventory and planning deliverable; it does not
authorize a broad visual rewrite.

## Scope

- Active console routes and their page-level compositions: Orders (including
  New Order), Reports, Dashboard, Products, Product Categories, Image Gallery,
  Users, Workspaces, and Settings.
- The authenticated shell, sign-in/lock screens, route-level loading and empty
  states, and dialogs/forms that materially affect these workflows.
- Reusable `libs/console/ui` and `libs/shared/ui` primitives and the active
  shared style/token foundation where they influence those screens.
- Exclude `apps/landing`, inactive console feature placeholders, and unrelated
  workspace libraries.

## Audit Tasks

- [ ] Inventory the active screens and recurring compositions: page headers,
  content widths, section spacing, toolbars/filters, cards/panels, tables/grids,
  forms/dialogs, loading/empty/error states, and primary actions.
- [ ] Compare the screens with the Orders page composition and the current
  shared primitives, including `PageHeader`, `EmptyState`, `LoadingState`,
  `StatusBadge`, and the cyber surface, tone, interactive-card, and cascade
  directives.
- [ ] Review responsive behavior at mobile, tablet, and desktop widths,
  including overflow, action wrapping, navigation, and persistent inspectors.
- [ ] Review loose and compact density, theme/accent token use, visual focus,
  keyboard affordances, reduced motion, and localization-safe layouts.
- [ ] Record concrete inconsistencies with affected screens, evidence, user
  impact, recommended shared primitive/token (if any), and a suggested owning
  implementation phase. Avoid creating abstractions for one-off treatments.
- [ ] Prioritize findings by cross-screen reuse and workflow impact; define a
  small acceptance checklist for each follow-up phase before implementation.
- [ ] Have the local developer run the agreed visual/manual review for the
  audit deliverable; do not run build, lint, or tests for this documentation
  and audit phase.

## Exit Criteria

- The active console surface is covered by a screen inventory and findings
  register.
- Follow-up work is split by foundation and feature area, with affected routes,
  acceptance criteria, and local verification ownership recorded.
- No screen is marked visually verified without local developer review.
