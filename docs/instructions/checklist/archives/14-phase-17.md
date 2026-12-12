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

- [x] Inventory the active screens and recurring compositions: page headers,
      content widths, section spacing, toolbars/filters, cards/panels, tables/grids,
      forms/dialogs, loading/empty/error states, and primary actions.
- [x] Compare the screens with the Orders page composition and the current
      shared primitives, including `PageHeader`, `EmptyState`, `LoadingState`,
      `StatusBadge`, and the cyber surface, tone, interactive-card, and cascade
      directives.
- [x] Review responsive, density, token, motion, and localization rules in
      templates and stylesheets. Rendered behavior at mobile, tablet, and desktop
      still requires the local visual review below.
- [x] Record concrete inconsistencies with affected screens, evidence, user
      impact, recommended shared primitive/token (if any), and a suggested owning
      implementation phase. Avoid creating abstractions for one-off treatments.
- [x] Prioritize findings by cross-screen reuse and workflow impact; define a
      small acceptance checklist for each follow-up phase before implementation.
- [x] Have the local developer visually review representative routes at mobile,
      tablet, and desktop sizes, including loose/compact density and theme changes.
      Do not run build, lint, or tests for this documentation and audit phase.

## Source Audit Findings

This is a source-level audit; it does not claim that the screens have been
rendered or visually verified.

| Priority          | Finding and evidence                                                                                                                                                                                                                                                           | Impact / follow-up                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High              | The shell establishes `max-w-8xl` and `p-page` in `shell.html`, while Settings constrains itself to `56rem` in `settings.page.css`, Workspaces uses `72rem` in `workspace-management-page.css`, and other operational pages generally fill the shell.                          | Define a small set of semantic content-width patterns by workflow, then express them with Tailwind utilities or a shared console primitive only where a real repeated pattern exists. Phase 18.                                 |
| High              | Settings, Users, Workspaces, and Image Gallery retain page/feature-specific classes and scoped presentation systems (`settings-page`, `users-page`, `workspace-page`, and `gallery-*`). Gallery alone has a large bespoke stylesheet with its own responsive and motion rules. | This makes shared refinements harder and conflicts with the Tailwind-first/no feature class-name contract. Migrate incrementally, preserving CSS only for complex selectors and genuine integration behavior. Phases 18 and 21. |
| High              | Dashboard and Reports independently compose near-identical date/filter panels and repeat inline cyber shadow bindings; both already share `MetricSummary`.                                                                                                                     | Align the filter and surface hierarchy and reuse only the repeated treatment. Keep the different data and metric layouts intact. Phase 20.                                                                                      |
| Medium            | Orders, Products, Categories, and Gallery all use `PageHeader`, but action groups wrap and switch to icon-only controls differently. Categories also uses a persistent desktop inspector and a mobile dialog; Gallery has a separate collapsible tag rail and inspector sheet. | Check consistent action reachability and breakpoints while retaining workflows where the inspector is useful. Phases 18, 19, and 21.                                                                                            |
| Medium            | Responsive rules mix Tailwind breakpoint utilities with component CSS breakpoints, including Gallery's `520px` breakpoint and Settings' `420px` breakpoint. Category and Gallery also have distinct mobile editor/inspector patterns.                                          | Audit rendered behavior and align breakpoints to the documented Tailwind/`BreakpointService` tiers unless a measured component constraint justifies a custom threshold. Phases 19 and 21.                                       |
| Medium            | Settings and Workspaces use repeated `section-heading` styling; Workspace Management's page copy and actions are literal English, while the product contract requires English/Indonesian support.                                                                              | Reuse utility composition or an existing primitive if repetition holds up in implementation, and localize Workspace Management copy. Phase 21.                                                                                  |
| Medium            | Image Gallery has existing transitions for tag filters, dropzone, image/card interaction, and upload queue, plus a reduced-motion override. Its animation and styling are implemented in the page stylesheet rather than the shared cascade/surface patterns used elsewhere.   | Gallery polish should focus on intentional entry/selection/inspector/queue feedback, reuse shared motion where it fits, and retain reduced-motion behavior. Do not add motion solely for decoration. Phase 21.                  |
| Medium            | Gallery's tag and image-management forms include hand-styled native text/select controls alongside Material buttons and progress controls.                                                                                                                                     | Bring interactive fields into the Material form/control conventions in the contract; native color inputs can remain where the browser color-picker is the intended control. Phase 21.                                           |
| Positive baseline | Every active routed feature page inspected uses `PageHeader`; `MetricSummary`, empty/loading/status primitives, cyber surface/tone directives, semantic token families, loose/compact density tokens, and global reduced-motion rules are already available.                   | Prefer these existing foundations over introducing parallel components or another visual language in follow-up work.                                                                                                            |

## Exit Criteria

- The active console surface is covered by a screen inventory and findings
  register.
- Follow-up work is split by foundation and feature area, with affected routes,
  acceptance criteria, and local verification ownership recorded.
- No screen is marked visually verified without local developer review.
- The local developer reported that the visual review passed. The source audit
  and follow-up scopes are complete.
