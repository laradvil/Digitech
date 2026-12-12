# Phase 18 — Shared Console Frame and UI Foundations

Apply Phase 17 findings that affect multiple routes or the authenticated
application frame. Final scope and acceptance criteria are set from the audit
register before implementation begins.

## Candidate Tasks

- [x] Define and apply content-width patterns for full-width operational work,
      constrained preference forms, and directory/management screens; reconcile
      shell `max-w-8xl` with Settings (`56rem`) and Workspaces (`72rem`).
- [x] Improve top-bar spacing and allow the title to shrink and truncate at
      narrow widths, leaving the existing profile trigger and styling unchanged.
- [x] Replace page-specific content-width wrapper classes in Settings and
      Workspaces with Tailwind utilities; remove the unused Users page wrapper
      class.
- [x] Review shell navigation and shared page-action wrapping at narrow widths;
      change them only where the local visual review identifies an inconsistency.
- [x] Review shared header action wrapping and retain the existing `PageHeader`
      API unless implementation evidence shows a missing reusable capability.
- [x] Express the new layout and spacing choices with Tailwind v4 utilities and
      existing spacing tokens; preserve Angular Material behavior for controls.
- [x] Verify loose/compact density, theme/accent variants, keyboard focus,
      reduced motion, and responsive behavior in all consuming routes.
- [x] Record local build, lint, test, and targeted visual verification results
      after the developer runs them.

## Exit Criteria

- Shared changes address multiple audited inconsistencies and have no
  feature-specific custom class leakage.
- Consuming routes retain their behavior and satisfy their audit acceptance
  criteria at mobile, tablet, and desktop sizes.

**Verification:** The local developer reported that all Phase 18 checks passed.
