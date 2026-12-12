# ADR 003: Console Refactoring Audit Checklist

Date: 2026-12-12
Status: in progress (first two P1 items verified; task 3 underway)

## Context

This checklist records a read-only audit of `apps/console` and its directly related `libs/console/*` projects. The workspace uses Angular 22.2 and Nx 24.0.6. Findings were checked against the Angular developer guidance and `docs/instructions/CONTRACT.md`, especially its Material-control, Tailwind-first, accessibility, reactivity, validation, and provider-boundary rules.

This is a refactoring backlog, not a claim that every item is a runtime defect. No build, lint, or test task was run as part of the audit.

## Priority checklist

### P1 — Resolve architectural and accessibility risks first

- [x] **Resolve the orphan feature scaffolds with mismatched component file references.** The unused inventory and new-order projects were removed. The user-profile placeholder was replaced with a lazily loaded profile dialog owned by `libs/console/feature/user-profile` and exported through its public entry point. The shell opens it through the `@lib/console-feature-user-profile` alias.
- [x] **Remove the shell-to-feature dependency for shared layout state.** Moved the live preference to `console-core` as `SmoothScrollPreferenceService`, used by both the shell and Settings. Persistence remains in `UserPreferencesRepo` and `UiUxPreferencesSchema`; the core service owns only the in-memory runtime projection. Local checks were reported passing.
- [x] **Repair interactive product-card semantics.** The product card now has a full-card Material button for opening the product and a separate sibling Material button for visibility, preserving the card ripple and providing native keyboard activation. Local checks were reported passing. See `libs/console/feature/products/src/lib/products-grid/products-grid.html`.
- [x] **Bring feature form controls into the required Material patterns.** The initial audit's “about 50 native controls” count was too broad: most text, number, search, selection, and date controls already use Material directives/components. The two plain checkbox attestations in the order payment dialog were migrated to `mat-checkbox` controls bound to the existing Signal Form field. Remaining browser-native controls were reviewed, and local build, lint, and test checks were reported passing.

### P2 — Align console composition and styling with the contract

- [ ] **Remove feature/page-specific CSS class names and migrate layout to Tailwind utilities or shared primitives.** The Products grid, Settings headings/toggle groups/lock-screen rows/accent controls, Orders bulk bar, and fallback heading have been migrated to utilities while preserving behavior; local checks were reported passing. The upload queue styling has been moved to utilities, with local checks reported passing. The image gallery dropzone, breadcrumb, and count styling have now been moved to utilities; the gallery cards, sidebar, and inspector remain to review, and these latest edits await local checks. The shell profile capsule retains its dedicated styling as an intentional exception. Keep custom selectors only for genuine selectors/pseudo-elements/animations/integration hooks that Tailwind cannot express; reusable named treatments belong in shared UI primitives.
- [ ] **Normalize component stylesheet placement and references.** Preserve the established same-base-name grouping for TypeScript, template, and style files. Fix the terminal-feature references above, standardize relative `styleUrl` spelling (some files omit `./`), and move `shell-layout/src/lib/user-profile-dialog.ts` into a dedicated dialogs folder if it remains a shell dialog. Avoid moving business logic into app-global styles.
- [ ] **Standardize project names and import paths against their directories.** Feature and UI aliases use several schemes: legacy dash aliases such as `@lib/console-feature-orders`, slash aliases such as `@lib/console/feature-workspaces`, and slash-based shell aliases. The stale TODO in `shell-console.routes.ts` also mentions `@libs/console/feature-workspaces`, which does not match the configured alias. Choose one convention and update `project.json` names, `tsconfig.base.json` paths, imports, and docs together. Preserve public entry-point imports rather than reaching into another project’s `src/lib`.
- [ ] **Clarify mock collection ownership and encapsulate database mutations consistently.** `MockDatabase` wraps orders, products, categories, presets, and image tags in collection objects, while several other mock repositories mutate/read top-level database arrays and use `MockDataStoreContext` directly. Decide which data sets need collection boundaries, centralize invariants there, and document the intended exception for simple collections. Keep repository contracts as the provider boundary and validate untrusted/persisted values there with the domain Zod schemas.
- [ ] **Document and apply a consistent screen-state loading pattern.** Four shared stores currently cover orders, products, categories, and image presets; other screens load directly from repositories into page-local signals or `resource()` state (for example dashboard/reports/workspaces/settings). This can be appropriate, but write down when state belongs in a feature-local resource versus a shared store, and align loading/error/retry behavior without making all screens global stores by default.
- [ ] **Review UI behavior against touch, responsive, and accessibility needs.** For each screen, verify target sizing, keyboard and visible-focus behavior, semantic labels for icon-only actions, loading/error announcements, empty states, and reduced-motion handling. Reuse the contract’s shared primitives and the Orders page composition where appropriate. Keep deliberate density and cyberpunk/Steam Big Picture direction; do not replace it with generic admin styling.

### P3 — Reduce maintenance noise and improve consistency

- [ ] **Remove stale commented code and dead dependencies.** `OrdersPage` injects `RouteTransitionService` while its only uses are commented out. Delete the injection and commented blocks, or restore a purposeful transition through the established service. Search for similar commented-out implementation remnants during cleanup.
- [ ] **Unify local naming where equivalent concepts differ.** Standardize repeated abbreviations and state names (for example `bp`, `i18n`, `catStore`, `imageStore`, `loading`, `submitting`, and `isSubmitting`) within each boundary; prefer descriptive names for values used across templates and related components. Keep class/file conventions aligned with the surrounding feature instead of performing piecemeal suffix migrations.
- [ ] **Review test placement and behavioral coverage after the refactors.** Only two console specs were found (`users.page.spec.ts` and `order-payment-dialog.spec.ts`) despite many data-backed features and mock repositories. Add focused coverage for changed routing, state transitions, repository boundary validation, and keyboard-accessible interactions as changes are made. Leave execution of build/lint/tests to the local developer per the contract.

## TODO comments found

- [ ] `libs/console/data-access/src/lib/translation/console-translation-catalog.ts:47` — “Can we just merge this with ConsoleTranslationLoader?” Decide whether the two translation services have distinct responsibilities; merge only if their boundaries are actually redundant.
- [ ] `libs/console/shell/init/src/lib/shell-console.routes.ts:87` — refers to a rename fitting `@libs/console/feature-workspaces`; update or remove this stale note as part of the import-path convention decision.

## Audit notes

- `tsconfig.base.json` sets `strict: false`, but app and console library tsconfigs explicitly enable strict mode, so the console projects inspected override that root default. Consider changing the root default only after confirming all workspace projects inherit safely.
- Repository and mock boundaries are generally present: `data-access` defines repository contracts and `data-access-mock` provides implementations through `provideConsoleDataAccessMock`. The refactoring should preserve that separation.
- The audit did not identify a clear naming-only bug in current store APIs. State naming and scope are recorded as consistency work, not as a claim that page-local signals are inherently wrong.
