# Project Posisu Console

## Document Preface

**Status:** Active product baseline  
**Audience:** Console developers, maintainers, and reviewers  
**Scope:** `@app/console` and its active console/shared dependencies  
**Source of truth:** [CONTRACT.md](./CONTRACT.md) for binding architecture and implementation contracts

This document describes what exists now. Future implementation work, deferred items, and expanding checklists are tracked in [CHECKLIST.md](./CHECKLIST.md). It is not a landing-page, marketing, or workspace-wide implementation specification.

### Planning Rules

- Out-of-scope projects remain excluded unless a future task explicitly expands the console surface.
- Future console work must preserve mobile-first behavior, loose/compact density, semantic accents, localization, mock-backend parity, and the active console route structure.
- English remains the default implementation language. New copy must be localization-ready, while existing translation JSON files remain untouched until a dedicated localization migration is approved.
- Full workspace builds and workspace-wide lint/typecheck runs remain local-developer verification work. Planning entries must record targeted console validation rather than assume automated agent verification.

## Product Summary

Project Posisu is an Angular POS and retail-operations console presented as a cyberpunk, terminal-inspired application. The active console is a touch-friendly and desktop-ready operations surface with:

- an order queue and order-status workflow;
- a product catalog with grid and compact table views;
- product-category management;
- application appearance, locale, currency, density, accent, and route-transition settings;
- an authentication-aware application shell and lock screen;
- mock data and in-browser persistence for local development.

The visual direction is Steam Big Picture Mode plus a cyberpunk terminal aesthetic: loose, spacious controls for 10-foot/touch use and a compact, high-density workstation mode. English is the default language, with existing English and Indonesian resources preserved.

This document describes the current implementation and the active dependency scope of `@app/console`.

## Active Product Surface

The application exposes two top-level route groups:

| Route                          | Purpose                                                                   | Main implementation                       |
| ------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------- |
| `/terminal`                    | Primary POS console                                                       | `apps/console/src/app/terminal.routes.ts` |
| `/terminal/orders`             | Order queue, filtering, pagination, status changes, and order details     | `libs/console/feature/orders`             |
| `/terminal/products`           | Product catalog, filtering, grid/table layouts, and product editing       | `libs/console/feature/products`           |
| `/terminal/product-categories` | Category browsing and category create/edit/delete workflows               | `libs/console/feature/product-categories` |
| `/terminal/settings`           | Theme, density, accents, language, currency, lock screen, and transitions | `libs/console/feature/settings`           |

The terminal route redirects `/terminal` to `/terminal/orders`. An unknown route in `apps/console/src/app/app.routes.ts` redirects to `/terminal`.

The shell navigation contains Orders, Products, Product Categories, and Settings. Its Home entry is currently a navigation key for `/terminal/home`; that route is not defined in the current terminal children, so only the four implemented terminal destinations are active destinations.

## Application Composition

`apps/console/src/main.ts` bootstraps `App` with `appConfig`.

`app.config.ts` supplies:

- HTTP client support;
- Angular Router with component input binding and view transitions;
- native Material date adapter;
- Material Symbols Outlined as the default icon font;
- Transloco with `en` and `id`, English fallback, and HTTP JSON loading;
- browser global error listeners.

The router is lazy where practical:

- the cropper Playground runs in the standalone `apps/image-cropper-demo` application, outside the console route graph;
- the Terminal shell is loaded under `/terminal`;
- each active terminal feature is lazy-loaded beneath the shell.

The terminal shell owns console providers and state. It provides the mock data layer and eagerly makes these stores available to descendant routes:

- `ImagePresetsStore`;
- `OrderStore`;
- `ProductCategoriesStore`;
- `ProductStore`.

Mock data is configured with 250 ms latency and the owner seed user `u-owner-1`.

## Feature Architecture

### Shell

`libs/console/feature/shell` is the application frame. It provides:

- responsive Material sidenav navigation;
- top bar and settings/theme controls;
- scroll ruler;
- route outlet;
- smooth scrolling;
- authentication awareness;
- lock-screen presentation.

The shell uses `BreakpointService` to align navigation behavior and layout with Tailwind breakpoints.

### Orders

`libs/console/feature/orders` is the primary operational screen. It manages:

- pending, paid, and canceled tabs;
- date presets and custom date ranges;
- search and cashier-aware filtering;
- grid and compact table layouts;
- pagination and sorting;
- bulk pending-to-paid/canceled transitions;
- order-detail display and status actions.

Cashiers and owners can access Orders; owners have read-only access while
retaining all filters. Cashiers are limited to the Today date filter and may
read or mutate only orders assigned to the signed-in cashier. Only cashiers can
create, pay, or cancel their assigned orders.

The page is composed of a toolbar, grid, table, and order-detail dialog. Query
data is held in `OrderStore` and delegated to `OrderRepo`/the mock database.

### Products

`libs/console/feature/products` manages the product catalog:

- grid and compact table views;
- text and visibility filtering;
- category chip filtering;
- pagination;
- product create, edit, delete, and image-selection workflows.

The product detail dialog coordinates product, category, preset, confirmation, and image-picker concerns. The feature consumes `ProductStore`, `ProductCategoriesStore`, and `ImagePresetsStore`.

### Product Categories

`libs/console/feature/product-categories` manages category entities with:

- grid and table layouts;
- search and visibility/image filters;
- category create/edit forms;
- icon, color, and image selection;
- delete confirmation and notification feedback.

**Responsive editor requirement:** On mobile and tablet widths below `lg` (1024px), category create/edit should open in a dialog so the category list remains the primary view. At desktop widths (`lg` and above), retain the persistent inspector side panel. The dialog must support create and edit states, preserve existing form validation and save behavior, and handle close/cancel accessibly.

### Settings

`libs/console/feature/settings` is the appearance and localization control center. It exposes:

- settings access for CASHIER, ADMIN, and OWNER users;
- light, dark, and system theme modes;
- loose and compact layout density;
- four accent presets plus role-specific custom colors;
- English/Indonesian language selection;
- IDR/USD display-currency selection;
- route-transition enablement;
- Lenis-based smooth-scroll enablement;
- lock-screen controls.

Current personal preferences remain available to every role. Language and currency selection belongs to General.
Phase 10 will organize Settings into five categories:

| Category    | Scope and access                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| General     | Personal preferences, including language and currency, available to every user                        |
| UI/UX       | Personal appearance and interaction preferences, available to every user                              |
| Widgets     | Per-user widget selection and layout, limited to widgets the user is authorized to access             |
| Access      | Workspace role assignments and resource/action grants, limited to authorized ADMIN/OWNER users        |
| Translation | Manage workspace-scoped app catalogs, including draft, publish, reset, and history; global ADMIN-only. Mock mode stores overrides in this browser. |

### Authorization

The shipped mock implementation uses the closed `UserRoleSchema` enum and a
static capability map. Phase 10 replaces this baseline with dynamic role,
resource, action, grant, and user-assignment data. The matrix below is the
initial grant baseline to migrate, not an immutable limitation on workspace
configuration.

| Capability               | CASHIER                   | ADMIN          | OWNER          |
| ------------------------ | ------------------------- | -------------- | -------------- |
| `orders.read`            | Yes; assigned orders only | Yes; read-only | Yes; read-only |
| `orders.write`           | Yes                       | No             | No             |
| `orders.filter.any-date` | No                        | Yes            | Yes            |
| `images.read`            | Yes                       | Yes            | Yes            |
| `catalog.manage`         | No                        | Yes            | Yes            |
| `images.manage`          | No                        | Yes            | Yes            |
| `settings.access`        | Yes                       | Yes            | Yes            |

`RoleAccessService` and the `*posAccessFor` structural directive currently
expose this policy to Angular templates, for example
`*posAccessFor="'orders.write'"`. Phase 10 will make these UI helpers consume a
shared dynamic evaluator. Route guards and repository boundaries must continue
to enforce authorization independently; UI visibility does not replace
backend authorization.
ADMIN and OWNER can view and filter all orders, including reporting, but only
CASHIER can create, pay, or cancel orders; cashier access is scoped to their
assigned orders and Today.
The `orders.read` and `orders.write` capabilities do not grant cashiers access
to other cashiers' orders; each order operation must also enforce the
`cashierId` assignment.
All roles can read/resolve image assets used by authorized features, while
only ADMIN and OWNER can manage the image gallery and upload or remove assets.

## Data and State Model

The active data architecture has four layers:

1. Shared domain schemas and types in `libs/shared/domain`;
2. Repository contracts in `libs/console/data-access/src/lib/repos`;
3. Mock implementations backed by a modular seeded database;
4. Signal-based stores that expose Angular resources to features.

### Repository Contracts

`libs/console/data-access` provides contracts for:

- authentication;
- orders;
- products;
- product categories;
- image presets;
- color/icon presets;
- image handling.

The mock configuration is selected through `provideConsoleData({ mode: 'mock', ... })`. This provider swaps abstract repository contracts for mock implementations and is intended to remain the only application-level switch needed if another backend is added later.

Mock configuration currently supports:

- `latencyMs`;
- `failureRate`;
- `persistDb`;
- `initialUserId`;
- `persistUser`.

### Mock Database

The mock database is seed-driven and split into collection modules for orders, products, categories, and presets. The mock runtime also has separate repository adapters, pagination helpers, clock/ID context, and seed fixtures.

List operations filter, sort, then paginate. Orders additionally support status, date, cashier, search, and sort query parameters, and calculate active, completed, canceled, and total-volume statistics. The shared `Paginated<T>` contract includes the matching total record count.

Mock state can be initialized with fixtures and optionally persisted through the configured mock options.

Products, categories, and image presets use provider-neutral `imagePath` values as their source reference. The mock image repository stores processed image variants in browser storage and resolves them to display URLs; `imageUrl` remains as a compatibility/display field while existing seeds and forms migrate.

### Signal Stores

Stores expose reactive data and resource state:

- `items`;
- `total`;
- `isLoading`;
- `error`;
- `hasValue`;
- `reload()` or feature-specific reload methods.

`ItemsStore` provides debounced query replacement and computed resource projections. Feature stores extend it for product, category, order, and image-preset mutations and maintain local resource state after create/update/remove operations.

## Shared Domain and Utilities

`libs/shared/domain` is the canonical model and Zod schema source for:

- users and roles;
- products and categories;
- orders, order items, totals, status, and creation inputs;
- payments and transactions;
- receipts;
- image, icon, and color presets;
- paging and query types;
- IDs and dates.

Console-only dialog and view-model contracts live in `libs/console/domain`.

`libs/shared/utils` supplies common object copying, string/hex formatting, time, and type utilities. `libs/shared/data-access` supplies shared repository options and typed repository errors.

## Shared UI and Console UI

`libs/shared/ui` provides reusable design-system primitives:

- `PosToneDirective`;
- `PosCyberSurfaceDirective`;
- `PosInteractiveCardDirective`;
- `PosCascadeItemDirective`;
- `StatusBadge`;
- `PageHeader`;
- `EmptyState`;
- `LoadingState`;
- cyber globe and cyber-grid primitives.

`libs/console/ui` provides console-specific form and dialog primitives used by active features:

- confirmation and dialog shells;
- simple tabs, search, and filter pills;
- product and category form controls;
- color/icon/image picker dialogs;
- image selection and presets;
- lock screen;
- simple item cards;
- single-input dialogs.

The receipt UI library is present but has no active route or feature dependency and is not part of the current console execution path.

## Presentation and Styling

The console uses Angular 22 standalone components, Angular Material M3, Tailwind CSS v4, and mobile-first responsive classes.

### Styling Requirements

These requirements apply to new and refactored components across the active console and its shared dependencies:

- Prefer Tailwind v4 utilities for standard layout, spacing, sizing, typography, responsive behavior, and interaction states. This is Tailwind-first, not Tailwind-only; avoid component CSS when utilities clearly express the design.
- Use shared `--pos-*` and `--mat-sys-*` tokens for semantic colors, surfaces, typography roles, density-aware spacing, radii, focus, and effects. Do not scatter raw brand/status colors or duplicate token values; extend the shared token system when a reusable design value is missing.
- Reuse existing design-system directives and shared UI primitives for recurring tone, surface, interactive-card, and cascade behavior. Add shared abstractions only when a pattern genuinely recurs.
- Keep custom CSS component-scoped and limited to complex selectors, pseudo-elements, specialized animations, integrations, or other behavior that utilities do not express well. Keep global styling in the categorized shared foundation and required overlay styles.
- Maintain mobile-first responsive behavior, theme and density compatibility, visible keyboard focus, reduced-motion support, and safe Angular bindings for dynamic styles. Do not construct class names through string interpolation.

Global assets are loaded in this order:

1. `libs/shared/styles/tokens.css`;
2. `libs/shared/styles/accents.css`;
3. `apps/console/src/m3.scss`;
4. `apps/console/src/tw4.css`;
5. `apps/console/src/styles.css`.

The style manifest imports shared density, reset, animation, cyber-effect, and overlay categories plus the console route-transition stylesheet. Component styles remain scoped to components; CDK dialogs/snackbars use shared overlay selectors.

Fonts loaded for the console are Google Sans, Space Grotesk, JetBrains Mono, and Material Symbols Outlined.

### Appearance Tokens

The shared token system provides semantic accents:

- `kaya`: information and telemetry;
- `sange`: secondary accent and preparation states;
- `yasha`: success and active states;
- `radiance`: warnings;
- `dagon`: danger and destructive states.

`ThemeService` is the source of truth for appearance. It applies:

- `.dark` for light/dark/system mode;
- `data-density="loose|compact"` for layout density;
- runtime seed CSS variables for accent presets and custom colors;
- persisted values in `localStorage`.

The settings page is the current user-facing control surface for these preferences.

### Responsive Behavior

`BreakpointService` follows Tailwind v4 breakpoints:

- `sm`: 640 px;
- `md`: 768 px;
- `lg`: 1024 px;
- `xl`: 1280 px;
- `xxl`: 1536 px.

Derived tiers are `isMobile`, `isTablet`, and `isDesktop`. Shell navigation and feature layouts use these signals instead of conflicting Angular/CDK or desktop-first breakpoints.

## Localization and Formatting

`LocalizationService` coordinates Transloco, Angular Material's date adapter, document language, and formatters.

Supported language values are English (`en`, `en-US`) and Indonesian (`id`, `id-ID`). Currency display is independent of language and supports IDR and USD. Language and currency preferences persist in `localStorage`.

Existing JSON resources remain in `apps/console/public/i18n`:

- root and shell/Settings scopes for English and Indonesian.

New UI copy should remain localization-ready; the refactoring contract defers creation of additional JSON translation files while preserving the existing Transloco machinery.

## Active Libraries

The active console dependency graph is:

- `@app/console`;
- `libs/console/core`;
- `libs/console/data-access`;
- `libs/console/domain`;
- `libs/console/feature/shell`;
- `libs/console/feature/orders`;
- `libs/console/feature/products`;
- `libs/console/feature/product-categories`;
- `libs/console/feature/settings`;
- active `libs/console/ui` libraries reached by those features;
- `libs/shared/domain`;
- `libs/shared/data-access`;
- `libs/shared/ui`;
- `libs/shared/utils`;
- `libs/shared/styles`.

## Explicit Out-of-Scope Modules

The following modules do not affect the current console execution path and must not be included in console planning or verification:

- `apps/landing` and all `libs/landing/*`;
- `libs/console/feature/dashboard`;
- `libs/console/feature/inventory`;
- `libs/console/feature/new-order`;
- `libs/console/feature/user-profile`;
- unused/empty console UI libraries and the receipt library unless explicitly added to an active route or feature.

The baseline phases are recorded in [CHECKLIST.md](./CHECKLIST.md). Future phases and the expandable implementation checklist are maintained there; this document should remain product/context documentation rather than a task tracker.
