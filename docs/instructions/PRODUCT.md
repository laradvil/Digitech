# Project Posisu Console

## Document Preface

**Status:** Active product baseline  
**Audience:** Console developers, maintainers, and reviewers  
**Scope:** `@app/console` and its active console/shared dependencies  
**Source of truth:** [CONTRACT.md](./CONTRACT.md) for binding architecture and implementation contracts

This document describes what exists now. Future implementation work, deferred items, and expanding checklists are tracked in the [development checklist](./checklist/README.md). It is not a landing-page, marketing, or workspace-wide implementation specification.

For the instruction map and contributor workflows, see
[docs/instructions/README.md](./README.md) and the
[development guides](./guides/README.md). Workspace setup and translation
catalog procedures are documented in the
[Workspace Onboarding Guide](./guides/WORKSPACE-ONBOARDING.md) and
[Translation Catalog Guide](./guides/TRANSLATION-CATALOGS.md).
Authentication and sign-out behavior are documented in the
[Authentication Guide](./guides/AUTHENTICATION.md) and
[sign-out flowchart](./flowcharts/sign-out.md).

### Planning Rules

- Out-of-scope projects remain excluded unless a future task explicitly expands the console surface.
- Future console work must preserve mobile-first behavior, loose/compact density, semantic accents, localization, mock-backend parity, and the active console route structure.
- English remains the default implementation language. Add new localized UI copy to the matching English and Indonesian feature catalogs.
- Full workspace builds and workspace-wide lint/typecheck runs remain local-developer verification work. Planning entries must record targeted console validation rather than assume automated agent verification.

## Product Summary

Project Posisu is an Angular POS and retail-operations console presented as a cyberpunk, terminal-inspired application. The active console is a touch-friendly and desktop-ready operations surface with:

- an order queue and order-status workflow;
- a product catalog with grid and compact table views;
- product-category management;
- workspace-scoped transaction history and date-filtered report summaries;
- role-aware workspace analytics and cashier comparisons;
- routed new-order creation, image gallery, and workspace user administration;
- global ADMIN workspace management and selection;
- workspace-scoped roles, grants, audit history, and translation catalogs;
- application appearance, locale, currency, density, accent, and route-transition settings;
- an authentication-aware application shell and lock screen;
- mock data and in-browser persistence for local development.

The visual direction is Steam Big Picture Mode plus a cyberpunk terminal aesthetic: loose, spacious controls for 10-foot/touch use and a compact, high-density workstation mode. English is the default language, with existing English and Indonesian resources preserved.

This document describes the current implementation and the active dependency scope of `@app/console`.

## Active Product Surface

The application exposes a public lock/sign-in route and the authenticated
terminal route group:

| Route                          | Purpose                                                                                  | Main implementation                       |
| ------------------------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------- |
| `/signin`                      | Signed-out PIN sign-in and account activation                                            | `libs/console/feature/shell`              |
| `/signin:lock`                 | Same-user PIN reauthentication for a locked session                                      | `libs/console/feature/shell`              |
| `/lock`                        | Redirects according to signed-out, locked, or unlocked session state                     | `apps/console/src/app/app.routes.ts`      |
| `/terminal`                    | Authenticated POS console shell                                                          | `apps/console/src/app/terminal.routes.ts` |
| `/terminal/orders`             | Workspace-scoped order queue, filters, status changes, and details                        | `libs/console/feature/orders`             |
| `/terminal/orders/new`         | Routed cashier workflow for creating a pending order                                      | `libs/console/feature/orders`             |
| `/terminal/reports`            | Workspace-scoped completed and canceled history with date-scoped summaries                | `libs/console/feature/reports`            |
| `/terminal/dashboard`          | Role-aware date-scoped operations metrics and authorized cashier comparisons               | `libs/console/feature/dashboard`          |
| `/terminal/products`           | Workspace-scoped product catalog and editing                                             | `libs/console/feature/products`           |
| `/terminal/product-categories` | Workspace-scoped category browsing and create/edit/delete                                | `libs/console/feature/product-categories` |
| `/terminal/image-gallery`      | Image gallery management                                                                 | `libs/console/feature/image-gallery`      |
| `/terminal/users`              | Workspace user lifecycle and role assignment                                             | `libs/console/feature/users`              |
| `/terminal/workspaces`         | Global ADMIN workspace directory, setup, editing, and active-workspace selection         | `libs/console/feature/shell`              |
| `/terminal/settings`           | Personal preferences, widgets, access administration, and translation catalogs            | `libs/console/feature/settings`           |

The terminal route redirects `/terminal` to `/terminal/orders`. An unknown route in `apps/console/src/app/app.routes.ts` redirects to `/terminal`.

The shell navigation is capability-filtered. It exposes Orders, Reports,
Dashboard, Products, Product Categories, Image Gallery, Users, Settings, and
(for global ADMIN) Workspaces as authorized. Workspace selection lives on the
Workspaces page; changing it re-evaluates access and refreshes workspace-scoped
data.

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

Mock data is configured with 250 ms latency and, without a remembered session,
starts signed out (`initialUserId: null`); local users authenticate through
`/signin`.
The development build exposes seeded QA sign-in shortcuts on `/signin`; the
production build replaces that configuration with a disabled, empty list.
When `persistUser` is enabled, reload restores the remembered mock user's last
unlocked or explicitly locked state. Manual and inactivity locks stay locked
across reloads; a reload by itself does not require another PIN. The inactivity
window is in memory and starts fresh when the terminal shell is created after
each reload. Older identity-only storage entries restore as unlocked.

## Feature Architecture

### Shell

`libs/console/feature/shell` is the application frame. It provides:

- responsive Material sidenav navigation;
- top bar and settings/theme controls;
- scroll ruler;
- route outlet;
- smooth scrolling;
- authentication awareness;
- PIN lock-screen presentation and same-user reauthentication;
- active-workspace change handling, including scoped data refresh and catalog
  reloads.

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

Order creation is a separate routed page at `/terminal/orders/new`. It saves a
pending order and returns to the active Orders list; payment and cancellation
remain on that list. Route-leave and abandoned-lock flows guard unsaved drafts.

### Reports

`libs/console/feature/reports` provides `/terminal/reports`, a read-only,
workspace-scoped history of completed/paid and canceled orders. ADMIN and
OWNER can select a date, Today, This week, This month, or Last 12 months;
CASHIER and custom roles without `orders:filter-any-date` are limited to Today
and their own cashier-assigned records. History status filters and pagination
affect the displayed rows, while summary cards remain scoped to the selected
date range and authorized actor/workspace, independent of status and page
selection. Paid revenue and canceled amounts are reported separately. Payment
and cancellation mutations remain on Orders.

### Dashboard

`libs/console/feature/dashboard` provides `/terminal/dashboard`, gated by
`reports:read` and backed by the trusted transaction report repository.
Dashboard totals use the same one-row-per-order aggregation and local date
windows as Reports. Metrics include completed and canceled counts, paid
revenue, canceled amount, average paid ticket, and canceled share. The selected
date window is interpreted in the browser's local time zone. CASHIER and roles
without `orders:filter-any-date` receive only their own Today scope; workspace
wide viewers see per-cashier comparisons in the active workspace. Monetary
values keep their stored amount and use the user's configured currency and
locale for display without conversion. Custom roles granted
`orders:filter-any-date` see workspace comparisons. Global ADMIN metrics follow
the selected active workspace.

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

On mobile and tablet widths below `lg` (1024px), category create/edit opens in a
dialog so the category list remains the primary view. At desktop widths (`lg`
and above), the editor uses the persistent inspector side panel.

### Settings

`libs/console/feature/settings` is the appearance and localization control center. It exposes:

- permission-guarded settings access, with personal categories available to all authorized users;
- light, dark, and system theme modes;
- loose and compact layout density;
- four accent presets plus role-specific custom colors;
- English/Indonesian language selection;
- IDR/USD display-currency selection;
- route-transition enablement;
- Lenis-based smooth-scroll enablement;
- per-user **Glass View**, which applies a token-based translucent aurora and
  backdrop blur to the authenticated shell top bar regardless of scroll
  position;
- lock-screen controls.

Current personal preferences remain available to every role. Language and currency selection belongs to General.
Settings is organized into five categories:

| Category    | Scope and access                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| General     | Personal preferences, including language and currency, available to every user                        |
| UI/UX       | Personal appearance and interaction preferences, available to every user                              |
| Widgets     | Per-user widget selection and layout, limited to widgets the user is authorized to access             |
| Access      | Workspace custom roles, resource/action grants, and access audit history for authorized administrators |
| Translation | Manage workspace-scoped app catalogs, including draft, publish, reset, and history; global ADMIN-only. Mock mode stores overrides in this browser. |

General, UI/UX, and Widgets preferences are stored per user. The active
workspace scopes role/access data, widget eligibility, and translation
overrides. When signed out, `/signin` uses fixed guest/device defaults and hides
user/workspace widgets.

### Identity, Workspaces, and Authorization

The mock console uses workspace-scoped roles, allow-only grants over the
validated resource/action catalog, and one workspace role assignment per
workspace user. Built-in ADMIN, OWNER, and CASHIER roles are locked; custom
workspace roles can be managed within the actor's privilege boundary.
`RoleAccessService`, `*posAccessFor`, navigation, and route guards consume the
shared workspace-aware evaluator. Mock repositories independently revalidate
the actor, active workspace, and grants at their trusted data boundary.

ADMIN accounts are global and default to `ws-default`; workspace users belong
to one workspace. Global ADMINs select the active workspace at
`/terminal/workspaces`. Changing workspaces refreshes scoped feature data.
Orders, products, categories, images, access audit events, widgets, and
translation overrides are scoped by `workspaceId`. See
[CONTRACT.md](./CONTRACT.md) for the closed permission catalog, invariants, and
administrative safeguards.

Users are pending activation, active, or suspended. ADMIN/OWNER provision users
through `/terminal/users`; activation codes are single-use and expire after 24
hours. Authentication uses an exact six-digit PIN stored only as a salted,
asynchronously generated hash. Five consecutive failures trigger a five-minute
cooldown. In-session lock requires the same user's PIN and preserves that
session's workspace. Suspending a user, resetting a PIN, or revoking membership
invalidates active sessions.

## Data and State Model

The active data architecture has four layers:

1. Shared domain schemas and types in `libs/shared/domain`;
2. Repository contracts in `libs/console/data-access/src/lib/repos`;
3. Mock implementations backed by a modular seeded database;
4. Signal-based stores that expose Angular resources to features.

### Repository Contracts

`libs/console/data-access` provides contracts for:

- authentication;
- user management and activation;
- workspace management and active-workspace session resolution;
- access roles, grants, and audit events;
- user-owned preferences and lock-screen widgets;
- orders;
- products;
- product categories;
- image presets;
- color/icon presets;
- image handling;
- workspace-scoped translation catalogs;
- workspace-scoped transaction reports and cashier summaries.

The mock configuration is selected through `provideConsoleData({ mode: 'mock', ... })`. This provider swaps abstract repository contracts for mock implementations and is intended to remain the only application-level switch needed if another backend is added later.

Mock configuration currently supports:

- `latencyMs`;
- `failureRate`;
- `persistDb`;
- `initialUserId`;
- `persistUser`.

### Mock Database

The mock database is seed-driven and split into collection modules for
workspaces, users and access, orders, products, categories, presets, and
translation catalogs. The mock runtime also has separate repository adapters,
pagination helpers, clock/ID context, and seed fixtures. It includes a default
and a secondary workspace for local isolation checks.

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

- workspace identity, users, account status, roles, grants, and assignments;
- activation proofs, PIN credential metadata, access audit events, and personal preferences;
- products and categories;
- orders, order items, totals, status, and creation inputs;
- payments and transactions;
- receipts;
- image, icon, and color presets;
- paging and query types;
- IDs and dates.

Console-only dialog and view-model contracts live in `libs/console/domain`.
Workspace user-role assignment is managed from `/terminal/users`; custom role
and grant administration is managed from Settings → Access.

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

- `MetricSummary` for Dashboard, Reports, and Users metric summaries;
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

Glass View is stored with the current user's UI/UX preferences. Its reusable
`PosGlassViewDirective` only applies the enabled visual state; the shell owns
the preference and provides it to the top bar. The top bar uses the current
primary and Sange accent tokens for its subtle aurora, with a solid-surface
fallback when backdrop filtering is unavailable. The treatment does not depend
on scroll position and has no motion that needs to be reduced.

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

- feature-area catalogs for common, shell, orders, products, categories,
  reports, dashboard, gallery, users, settings, and access administration in
  English and Indonesian.

Workspace translation overrides merge over bundled defaults at runtime.
Authorized global ADMIN users manage drafts, publishing, reset, and history in
Settings; the policy and validation rules are in
[TRANSLATION-CATALOG.md](./TRANSLATION-CATALOG.md) and the
[Translation Catalog Guide](./guides/TRANSLATION-CATALOGS.md).

Keep English and Indonesian feature catalogs in sync when adding localized
copy. Workspace overrides remain layered over these bundled catalogs and follow
the ADMIN-only policy described above.

## Active Libraries

The active console dependency graph is:

- `@app/console`;
- `libs/console/core`;
- `libs/console/data-access`;
- `libs/console/domain`;
- `libs/console/feature/shell`;
- `libs/console/feature/orders`;
- `libs/console/feature/image-gallery`;
- `libs/console/feature/products`;
- `libs/console/feature/product-categories`;
- `libs/console/feature/users`;
- `libs/console/feature/settings`;
- `libs/console/feature/dashboard`;
- `libs/console/ui/metric-summary`;
- active `libs/console/ui` libraries reached by those features;
- `libs/shared/domain`;
- `libs/shared/data-access`;
- `libs/shared/ui`;
- `libs/shared/utils`;
- `libs/shared/styles`.

## Explicit Out-of-Scope Modules

The following modules do not affect the current console execution path and must
not be included in active implementation or verification until an explicit
checklist phase activates them:

- `apps/landing` and all `libs/landing/*`;
- `libs/console/feature/inventory`;
- `libs/console/feature/new-order`;
- `libs/console/feature/user-profile`;
- unused/empty console UI libraries and the receipt library unless explicitly added to an active route or feature.

Dashboard activation and verification are recorded in [Phase 13](./checklist/archives/10-phase-13.md).

The baseline phases are recorded in the [development checklist](./checklist/README.md). Future phases and the expandable implementation checklist are maintained there; this document should remain product/context documentation rather than a task tracker.
