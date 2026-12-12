# Phase 21 — Administration and Settings Screen Consistency

Align the remaining authenticated management experiences using the Phase 17
findings and shared foundations. Candidate routes are Users, Image Gallery,
Workspaces, and Settings, including their nested administration views.

Phase 22 is complete, and the deferred Phase 21 audit work has now been
completed as well.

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
- [x] Migrate Gallery's hand-styled text/select controls to the Material control
      conventions; retain native color input only for the browser color-picker.
- [x] Reduce Gallery's bespoke layout styling in favor of Tailwind utilities,
      preserving only selectors and responsive behavior that utilities cannot
      express cleanly.
- [x] Align page hierarchy, section navigation, filter/control placement, and
      primary action treatment across management screens.
- [x] Align editor panels, forms, tables/grids, dialogs, and empty/loading/error
      states where the audit identifies repeated inconsistencies.
- [x] Align Users, Settings, and Workspaces content widths and repeated section
      heading composition with the Phase 18 patterns.
- [x] Localize Workspace Management page labels, descriptions, and actions in
      English and Indonesian catalogs.
- [x] Check mobile inspector/dialog transitions, table overflow, touch targets,
      and keyboard navigation at mobile, tablet, and desktop sizes.
- [x] Check loose/compact density, themes and accents, localization-safe copy,
      visible focus, and reduced motion.
- [x] Record local build, lint, typecheck, test, and targeted visual
      verification results after the authorized local checks.

## Exit Criteria

- Affected management workflows follow the accepted console patterns while
  preserving access control and current functionality.

## Completion Record

- Completed 2026-12-08 after the user authorized local self-verification.
- `pnpm exec nx build @app/console --configuration=development` passed (33/33
  Nx tasks); targeted lint and typecheck each passed (4/4 tasks); the Users,
  preference schema, and theme service specs passed (8/8 tests).
- Fresh-build browser inspection covered Image Gallery, Users, Workspaces, and
  Settings at 390px, 800px, and 1440px without horizontal page overflow. The
  Workspace create dialog scrolls within a 390×844 viewport and exposes its
  submit action. Keyboard focus remained inside the dialog with a visible 3px
  focus outline; reduced-motion mode disabled gallery transitions and
  animations. English/Indonesian workspace copy and theme/density behavior were
  also checked. No E2E runner is configured in this workspace
  (`e2eTestRunner: none`).
