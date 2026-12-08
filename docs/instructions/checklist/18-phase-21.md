# Phase 21 — Administration and Settings Screen Consistency

Align the remaining authenticated management experiences using the Phase 17
findings and shared foundations. Candidate routes are Users, Image Gallery,
Workspaces, and Settings, including their nested administration views.

## Candidate Tasks

- [x] Reuse the shared `MetricSummary` in Users for localized account-status
  counts, retaining the workspace-scoped totals and semantic status tones.
- [x] Replace the Users status filter toggle group with the shared `SimpleTabs`
  component, preserving all four status values and localized labels.
- [x] Animate and visually polish the Image Gallery page, including the
  desktop sidebar collapse/expand rail: add deliberate
  feedback for gallery item entry/selection, inspector changes, and upload-queue
  updates where useful; build on its existing transitions and upload pulse,
  reuse shared cascade motion where it fits, and preserve reduced-motion
  behavior and clear touch/desktop interaction.
- [ ] Migrate Gallery's hand-styled text/select controls to the Material control
  conventions; retain native color input only for the browser color-picker.
- [ ] Reduce Gallery's bespoke layout styling in favor of Tailwind utilities,
  preserving only selectors and responsive behavior that utilities cannot
  express cleanly.
- [ ] Align page hierarchy, section navigation, filter/control placement, and
  primary action treatment across management screens.
- [ ] Align editor panels, forms, tables/grids, dialogs, and empty/loading/error
  states where the audit identifies repeated inconsistencies.
- [ ] Align Users, Settings, and Workspaces content widths and repeated section
  heading composition with the Phase 18 patterns.
- [ ] Localize Workspace Management page labels, descriptions, and actions in
  English and Indonesian catalogs.
- [ ] Check mobile inspector/dialog transitions, table overflow, touch targets,
  and keyboard navigation at mobile, tablet, and desktop sizes.
- [ ] Check loose/compact density, themes and accents, localization-safe copy,
  visible focus, and reduced motion.
- [ ] Record local build, lint, test, and targeted visual verification results
  after the developer runs them.

## Exit Criteria

- Affected management workflows follow the accepted console patterns while
  preserving access control and current functionality.
