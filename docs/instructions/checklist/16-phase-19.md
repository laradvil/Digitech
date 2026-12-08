# Phase 19 — Commerce Screen Consistency

Align the high-frequency commerce workflows using the Phase 17 findings and
Phase 18 shared foundations. Candidate routes are Orders, New Order, Products,
and Product Categories.

## Candidate Tasks

- [ ] Align Orders and Products mobile primary actions: use a compact Material
  icon action below `sm` and a labeled button at larger widths; keep accessible
  names and preserve the existing `orders:write` gate.
- [ ] Keep category creation reachable on mobile and tablet when the directory
  already has records, routing the responsive page-header action through the
  existing dialog/editor flow while retaining the desktop inspector.
- [ ] Keep the category create icon aligned in the same mobile header row as
  the icon-only layout switcher.
- [ ] Align page hierarchy, toolbar/filter composition, section spacing, and
  primary/secondary action placement across Orders, Products, and Categories.
- [ ] Place the Products visibility filter beside the search field at desktop
  widths, with category filters on their own full-width row; keep search and
  visibility controls stacked and full-width on mobile/tablet.
- [ ] Align grid/table transitions, pagination, status/visibility treatments,
  and responsive overflow while preserving each feature's existing view modes.
- [ ] Compare category's persistent desktop inspector/mobile dialog with
  product dialogs and New Order composition; align common behavior without
  flattening their distinct workflows.
- [ ] Make New Order's Cancel and Save as Pending actions fill equal-width
  halves of the mobile row while retaining the existing wider-screen layout.
- [ ] Align create/edit forms, inspectors, dialogs, and confirmation surfaces
  where the audit identifies repeated inconsistencies.
- [ ] Check mobile and tablet action reachability, touch targets, compact mode,
  loose mode, theme/accent tokens, keyboard focus, and localized content.
- [ ] Record local build, lint, test, and targeted visual verification results
  after the developer runs them.

## Exit Criteria

- Affected commerce workflows share the audited layout patterns while
  preserving role restrictions, validation, and existing operations.
