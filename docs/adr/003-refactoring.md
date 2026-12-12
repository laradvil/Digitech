# Project Posisu — Refactoring Masterplan & Contract

Status: **Active Baseline Contract**  
Target Stack: **Angular 22.2 · Angular Material M3 (22.2) · Tailwind CSS v4.3 · Nx 24 · Zod 4**  
Aesthetic Direction: **Steam Big Picture Mode + Cyberpunk Terminal**  
Responsive Baseline: **Mobile-First → Tablet → Desktop**  
Density Modes: **`loose` (Steam Big Picture / Touch / 10-foot) & `compact` (High-Density POS Terminal)**  
Localization Policy: **English-first (`en` / `en-US`) — keep existing `apps/console/public/i18n/*.json` as-is; defer new JSON translation files while enforcing localization best practices**

This document is the binding refactoring contract for `@app/console` and its active `libs/console/*` and `libs/shared/*` dependencies. All refactoring work must follow the contracts below.

### Mandatory Agent Pre-Flight Gate (Every Fresh Session & Before Edits)

Before creating or editing files, the agent must:

1. Read this contract (and any active workspace rule/skill for the current tool).
2. State a brief **Contract Compliance** check confirming:
   - All pages and features use **Tailwind v4 utilities as their main class styling** with **no custom class names** on pages or features.
   - Custom class names are restricted **only** to reusable shared UI components/primitives (and global overlay/foundation definitions in Section 2.1).
   - No `build`, `lint`, or `test` commands are executed unless explicitly requested.

### Ignored / Out-of-Scope Projects (Do Not Affect `@app/console`)

Do not spend agent turns inspecting, refactoring, linting, or building these unless explicitly requested:

- `@app/landing` and `libs/landing/*` (`landing-data-access`, `landing-ui`, `landing-feature-home`, `landing-feature-about`)
- Unwired placeholder console features: `console-feature-dashboard`, `console-feature-inventory`, `console-feature-new-order`, `console-feature-user-profile`
- Unused/empty console libs: `console-ui-receipt`, `console-ui-image-presets`, `console-domain` (until Phase 4)

---

## 1. Current-State Audit (Verified Gaps)

### 1.1 Styles, Tokens, & Tailwind v4 + Angular Material M3 Integration

1. **Fragmented themes & orphaned CSS variables**:

- `apps/console/src/m3.scss` defines Material M3 (`theme-type: color-scheme`, `mat.$violet-palette`, `light-dark(...)` `--mat-sys-*` overrides, `Google Sans`).
- `libs/console/feature/product-categories/src/lib/product-categories.page.css` defines a separate `.cyber-light`/`.cyber-dark` dual theme (`--cyber-border-tech`, `--cyber-glow`, `--grid-color`, `--scanline-opacity`, `.font-display`, `.font-mono`).
- `libs/console/ui/dialog-shell/src/lib/dialog-shell.css`, `libs/console/ui/simple-tabs/src/lib/simple-tabs.css`, and `apps/console/src/styles.css` reference `var(--cyber-glow)` and `var(--cyber-border-tech)`, which are **not defined globally**.

1. **Monolithic global `styles.css` mixing unrelated concerns**:

- `apps/console/src/styles.css` (233 lines) mixes Material sizing overrides, `body` resets, `:focus-visible`, gradient headlines, `@keyframes` animations, card surfaces, `.cyber-grid-bg`, `.pos-corner-bracket`, danger/warning fill helpers, and `.pos-snack-bar-panel` overlay styles in a single file.

1. **Hardcoded colors & non-semantic Tailwind palette leakage**:

- `apps/console/src/styles.css` hardcodes `#f43f5e`, `#f59e0b`, `#090d16`, `#ffffff`, and mixes `var(--color-on-surface)`/`var(--color-on-primary)` inside raw CSS.
- `libs/console/feature/orders/src/lib/orders.page.ts` (`getStatusClasses`) hardcodes `emerald-500`, `blue-500`, `rose-500`; `orders.page.html` hardcodes `hover:border-cyan-500/60`.
- `libs/console/ui/lockscreen/src/lib/lockscreen.css` & `lockscreen-theme.css` hardcode standalone palettes (`#101729`, `#172033`, `#315b9a`, `#c2e5ff`, `#73e5b2`).
- `libs/console/ui/simple-item-card/src/lib/simple-item-card.ts` hardcodes `#00F0FF` and `#101320`.

1. **No layout density support (`loose` vs `compact`) or custom user accent support**:

- Spacing, hit targets, card radii, and Material density are static; users cannot switch between Big Picture (`loose`) and dense terminal (`compact`) modes or customize accent colors at runtime.

1. **Desktop-first / mismatched breakpoints & font loading**:

- `BreakpointService` (`libs/console/core/src/lib/breakpoint.service.ts`) observes `@angular/cdk/layout` `Breakpoints` (`600px`, `960px`, `1280px`, `1920px`), which disagree with Tailwind v4 breakpoints (`640px`, `768px`, `1024px`, `1280px`, `1536px`).
- `orders.page.css` and `lockscreen.css` still use desktop-first `@media (max-width: 640px)` overrides instead of mobile-first authoring.
- `apps/console/src/index.html` loads `Google Sans` and `Material Symbols Outlined`, while CSS references unloaded `'Plus Jakarta Sans'`, `'Space Grotesk'`, and `'JetBrains Mono'`.

1. **Orphaned stylesheets, typos, & `ViewEncapsulation.None` sprawl**:

- `apps/console/src/styles/route-transitions.css` is not imported in `apps/console/project.json` or `styles.css`.
- `apps/landing/src/styles.css` is empty and shares no tokens with `console`.
- `dialog-shell.html` has broken utility classes (`text--on-surface`, `hover:text-sys-on-surface`); `styles.css` has `.pos.card-raised`.
- Many pages/UI components (`OrdersPage`, `ProductsPage`, `ProductCategoriesPage`, `ProductDetailDialog`, `ImagePickerDialog`, `CategoryForm`, `DialogShell`, `ConfirmationDialog`, `IconSelectInput`, `SimpleItemCard`) use `ViewEncapsulation.None`.

### 1.2 Monolithic Components & Missing Design-System Primitives

- `libs/console/feature/orders/src/lib/orders.page.html` is **804 lines** and `orders.page.ts` is **557 lines** (unlike `products` and `product-categories`, which split grid/table/form/dialog subcomponents).
- Status badges, cyber card frames, tone styling (`tone-badge-{{tone()}}` string interpolation), staggered cascade animations, and notification triggers are duplicated across templates instead of encapsulated in design-system directives and reusable UI components.

### 1.3 Data Mocking & Data-Access Layer

1. **Mock latency & `AbortSignal` bypassed**:

- `MockBase.respondInPromise` (`libs/console/data-access/src/lib/mock-data/mock-base.ts`) comments out `await wait(LATENCY_MS, signal)`, ignores `MOCK_OPTIONS.latencyMs`, and ignores `AbortSignal` from Angular `resource()` loaders.
- `ProductDetailDialog` and `OrdersPage` compensate with `setTimeout(...)` delays in UI components.

1. **Mock pagination, sorting, and filtering bugs**:

- `MockDatabase.getOrders`, `getProducts`, `getProductCategories`, and `getImagePresets` run `.slice(start, start + q.pageSize).sort(...)` (**slicing before sorting**).
- `Paginated<T>` lacks `total` (total matching count prior to pagination).
- `MockDatabase.getOrders` comments out `q.status` filtering and ignores date ranges/sorting, forcing `OrdersPage` to filter/sort/paginate client-side and hardcode `getCashierName`.

1. **Output validation overhead & inconsistent timestamps/IDs**:

- `MockDatabase` parses mock read responses with Zod (`Paginated*Schema.parse(...)`), conflicting with `docs/adr/000-Note.md` ("No need to validate API response, just make sure to validate all input").
- Mixes `TimeUtil.toUTCNoMs(this.clock())` and `new Date().toISOString()`, and mixes ID generators (`nextId`, `ord-001`, `crypto.randomUUID()`).

1. **Non-deterministic seeds & repo/store contract leaks**:

- `seeds/orders.ts` uses `ObjectUtil.randomFrom` / `randomFromList` on module load.
- `AuthRepo.signOut()` returns `Observable<void>` while other repos return `Promise<T>`.
- `ProductCategoryRepo` mixes CRUD with icon/color presets; `MockProductCategoryRepo` defines an uncontracted `getImagePresets()`; `ImagePresetRepo.remove(id)` passes `url` into `MockDatabase.removeImagePreset(url)`.
- `ProductStore` injects `MatSnackBar` directly inside `data-access`; `ProductDetailDialog`, `ImagePickerDialog`, `CategoryForm`, and `ProductCategoriesPage` duplicate `private notify(...)`.
- `ItemsStore` has unused `_debounceTime = 100`, drops `abortSignal`, and appends created items to the end of `items` regardless of sort order.
- `FAILURE_RATE = 0` is hardcoded rather than configurable via `ConsoleDataConfig`, and `MockDatabase` lacks optional persistence.

### 1.4 Angular 22, Localization & Monorepo Hygiene

- `SimpleItemCard` injects `HexToRgbaPipe` into TS instead of calling `StringUtil.hexToRgba(...)` directly.
- `PosCurrencyPipe` (`libs/console/core/src/lib/pipes/pos-currency.pipe.ts`) is `pure: false` and instantiates `new CurrencyPipe('en-US')` instead of using `@angular/common`'s standalone `formatCurrency(...)`.
- `OrdersPage.formatDateDisplay` hardcodes `locale = 'en-US'` instead of reading `LocalizationService.locale()` or using `DatePipe` / `formatDate`.
- `app.config.ts` hardcodes `idrMaskConfig` (`Rp`) while `PosCurrencyPipe` switches between `USD` and `IDR` by active language.
- Feature naming is inconsistent (`terminal-feature-dashboard.ts` / `PosisuFeatureDashboard` vs `orders.page.ts` / `OrdersPage`).
- `libs/console/domain` is empty; `tools/eslint/boundaries.mjs` allows `type:feature -> type:feature`.

---

## 2. Contract 1 — Design System, Categorized Styles, Tailwind v4 & Material M3

### 2.1 Categorized Stylesheet Architecture (Strict Separation of Concerns)

Global and shared styles **must** be separated by category into a shareable styles folder/library (e.g., `libs/shared/styles/src/` imported by both `@app/console` and `@app/landing`, with app-specific overrides only if needed). Monolithic `styles.css` becomes a clean ordered manifest (`@import` entry) with zero raw component rules:

| Order | File Category           | Responsibility                                                                                                                                                                                                             |
| ----- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `tokens.css`            | Canonical CSS custom properties: base palette seeds, surfaces, semantic accents (`kaya`, `sange`, `yasha`, `radiance`, `dagon`), typography roles, radii, z-index scale, and cyber effect variables via `light-dark(...)`. |
| 2     | `density.css`           | `[data-density='loose']` (Steam Big Picture default/mode) vs `[data-density='compact']` (Dense POS mode) spacing, hit-target, radius, typography scale, and Material density tokens.                                       |
| 3     | `accents.css`           | Runtime custom-accent derivation rules (deriving `-container`, `on-*-container`, `-border`, `-glow`, and `--mat-sys-primary` from mutable seed tokens so users can customize colors live).                                 |
| 4     | `m3.scss`               | Angular Material M3 `@include mat.theme(...)`, `@include mat.theme-overrides(...)`, density integration, and Material component token defaults.                                                                            |
| 5     | `tw4.css`               | Tailwind v4 `@import 'tailwindcss'`, `@custom-variant` rules (`dark`, `loose`, `compact`), `@theme inline` bridge to `--mat-sys-*` & `--pos-sys-*`, and `@utility` type roles.                                             |
| 6     | `base.css`              | Resets, `body` defaults, Steam Big Picture `:focus-visible` halo, `touch-action`, scrollbar styling.                                                                                                                       |
| 7     | `animations.css`        | All `@keyframes` (`posAnimViewSwitch`, `posAnimCardCascade`, `posAnimPulse`, etc.), animation helper classes, and `@media (prefers-reduced-motion: reduce)` guards.                                                        |
| 8     | `route-transitions.css` | Scoped View Transitions API presets (`cyber-slide`, `matrix-fade`, `holo-zoom`) controlled by `RouteTransitionService`.                                                                                                    |
| 9     | `cyber-effects.css`     | Reusable cyberpunk visual primitives (`.cyber-grid-bg`, `.pos-scanlines`, `.pos-corner-bracket`, `.pos-glass-surface`, `.pos-neon-hairline`).                                                                              |
| 10    | `overlays.css`          | CDK Overlay styles rendered outside component DOM (`.pos-cyber-dialog`, `.pos-dialog-backdrop-blur`, `.pos-snack-bar-panel` mapped to semantic accents).                                                                   |

### 2.2 Layout Density Contract (`loose` vs `compact`)

`DensityService` (or `ThemeService` extended to manage both appearance and density, persisted in `localStorage`) toggles `data-density="loose" | "compact"` on `<html>`.

| Dimension                                     | `loose` (Steam Big Picture + Cyberpunk)                                                      | `compact` (Dense Desktop POS Terminal)                                           |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Visual Vibe**                               | Console / 10-foot / touch-first, bold breathing room, glowing active focus & card hover lift | Crisp high-density operator workstation, maximum rows/items visible per viewport |
| **Control Height (`--pos-control-h`)**        | `3.25rem`–`3.5rem` (`52px`–`56px`, Material density `0`)                                     | `2.25rem`–`2.5rem` (`36px`–`40px`, Material density `-2`)                        |
| **Card / Panel Padding (`--pos-space-card`)** | `1.25rem` → `1.75rem`                                                                        | `0.75rem` → `1rem`                                                               |
| **Grid / Section Gap (`--pos-space-gap`)**    | `1rem` → `1.5rem`                                                                            | `0.5rem` → `0.75rem`                                                             |
| **Card Corner Radius (`--pos-radius-card`)**  | `1.5rem`–`2rem`                                                                              | `0.75rem`–`1rem`                                                                 |
| **Focus Halo (`--pos-focus-width`)**          | `3px` + subtle outer accent glow                                                             | `2px` crisp high-contrast outline                                                |

**Rules**:

- Tailwind v4 `@theme inline` exposes semantic spacing/radius tokens (`--spacing-card`, `--spacing-panel`, `--spacing-section`, `--radius-card`, `--radius-dialog`) backed by `--pos-*` variables so utilities like `p-card`, `gap-panel`, `rounded-card` react instantaneously when `data-density` switches.
- Optional Tailwind `@custom-variant loose (&:where([data-density='loose'], [data-density='loose'] *));` and `@custom-variant compact (&:where([data-density='compact'], [data-density='compact'] *));` for rare layout-structural adjustments (e.g., `compact:grid-cols-4 loose:grid-cols-3`).
- Components **must never** branch on `density()` in TypeScript for styling when CSS tokens can handle it.

### 2.3 Mobile-First Responsive Contract (`Mobile → Tablet → Desktop`)

All layouts, CSS files, and Tailwind classes **must** be authored **mobile-first**:

| Tier                     | Tailwind Prefix        | Min Width                      | Target Experience                                                                                         |
| ------------------------ | ---------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **Mobile (Base)**        | _(unprefixed)_         | `0px` (`< 640px`)              | Single-column flow, stacked toolbars, full-width sheets/dialogs, thumb-friendly bottom/compact controls   |
| **Tablet**               | `sm:` / `md:`          | `640px` / `768px`              | 2-column grids, split filter bars, compact drawer (`over` mode), 2-up summary widgets                     |
| **Desktop / Widescreen** | `lg:` / `xl:` / `2xl:` | `1024px` / `1280px` / `1536px` | Persistent side navigation (`side` mode at `lg`), multi-column grids/split-pane editors, full data tables |

**Mandatory Rules**:

1. **No `@media (max-width: ...)` rules** in new or refactored CSS (`orders.page.css`, `lockscreen.css` must be rewritten to base mobile styles + `@media (min-width: ...)` progressive enhancements).
2. **`BreakpointService` unification**: Refactor `BreakpointService` (`libs/console/core/src/lib/breakpoint.service.ts`) to observe the exact Tailwind v4 min-width thresholds (`640px`, `768px`, `1024px`, `1280px`, `1536px`) and expose ergonomic tier signals (`isMobile`, `isTablet`, `isDesktop`, plus `sm`, `md`, `lg`, `xl`, `xxl`) so JS logic (`MatSidenav` mode, grid vs table defaults) never disagrees with CSS breakpoints.

### 2.4 Semantic Color Accents (`kaya`, `sange`, `yasha`, `radiance`, `dagon`) & User Customization

Every status, badge, alert, snackbar, telemetry pill, and accent CTA must map to one of the five semantic roles:

| Accent       | Semantic Role                     | Default Dark | Default Light | Primary Use Cases                                                            |
| ------------ | --------------------------------- | ------------ | ------------- | ---------------------------------------------------------------------------- |
| **kaya**     | Info / Telemetry / Cool Cyan-Blue | `#00F0FF`    | `#0284C7`     | Info dialogs, `PENDING` orders, active telemetry, default cyber glow & focus |
| **sange**    | Warm Orange / Secondary Accent    | `#FF7A2F`    | `#C2410C`     | Featured items, secondary CTAs, prep/in-progress states, warm cyber contrast |
| **yasha**    | Success / Positive / Active       | `#22E58B`    | `#0F764A`     | `PAID` orders, active toggles, online indicators, positive deltas            |
| **radiance** | Warning / Attention / Caution     | `#FBBF24`    | `#B45309`     | Low-stock thresholds, warning confirmations, caution snackbars               |
| **dagon**    | Danger / Error / Destructive      | `#FF3B6B`    | `#BE123C`     | `CANCELED` orders, delete confirmations, validation/API error states         |

#### Runtime-Customizable Accent Architecture

To let users choose their own custom accent colors later (either curated cyber presets or custom hex pickers) **without** rebuilding CSS:

1. **Seed + Derived Token Pattern**:

- Each accent defines editable base seed tokens on `:root` (`--pos-seed-kaya`, `--pos-seed-sange`, `--pos-seed-yasha`, `--pos-seed-radiance`, `--pos-seed-dagon`, plus `--pos-seed-primary`).
- Semantic role tokens derive automatically using `color-mix(in srgb, ...)` / `light-dark(...)`:
  - `--pos-sys-<name>`: solid accent color (with light/dark adaptation or explicit pair)
  - `--pos-sys-on-<name>`: contrasting foreground (`light-dark(#ffffff, #060911)` or contrast-safe token)
  - `--pos-sys-<name>-container`: `color-mix(in srgb, var(--pos-sys-<name>) 15%, transparent)`
  - `--pos-sys-on-<name>-container`: `color-mix(in srgb, var(--pos-sys-<name>) 85%, var(--mat-sys-on-surface))`
  - `--pos-sys-<name>-border`: `color-mix(in srgb, var(--pos-sys-<name>) 42%, transparent)`
  - `--pos-sys-<name>-glow`: `0 0 20px color-mix(in srgb, var(--pos-sys-<name>) 28%, transparent)` (toned down in light mode)
- Material `--mat-sys-primary` (and `--pos-cyber-border`, `--pos-cyber-glow`) can link directly to `--pos-seed-primary` / `--pos-sys-kaya` so switching the user's primary/accent preference updates **both** Angular Material components (buttons, ripples, active nav items, progress spinners) and Tailwind utilities simultaneously.

1. **`ThemeService` Accent Preferences**:

- Extend `ThemeService` with `accentPreset` (`'default' | ...`) and optional `customAccents` overrides persisted in `localStorage`, applying CSS custom properties onto `document.documentElement.style` cleanly via an `effect()`.
- Provide a Tailwind v4 `@theme inline` bridge exposing `--color-<name>`, `--color-on-<name>`, `--color-<name>-container`, `--color-on-<name>-container`, and `--color-<name>-border` for all 5 accents.

### 2.5 Encapsulation & Component Styling Rules

1. **Default to `ViewEncapsulation.Emulated`** (never `ViewEncapsulation.None` on feature pages or standard UI components).
2. **Scoped Material overrides** use `:host { --mat-*: ... }` custom properties; reserve global selectors strictly for CDK Overlay classes in `overlays.css`.
3. **Typography**: Load all active fonts (`Google Sans` or `Space Grotesk` + `JetBrains Mono`) in `index.html`, expose `--font-display`, `--font-sans`, `--font-mono` in `@theme inline`, and remove unloaded font references (`Plus Jakarta Sans`).

#### Project-Wide Styling Selection Rules

These rules apply to new and refactored components throughout the active console and its shared dependencies:

1. **Tailwind v4 is the main class styling on pages and features:** Every page and feature component must use Tailwind CSS v4 utility classes as its primary class-based styling mechanism. **Do not create custom CSS class names for pages or features.** Custom class names are permitted **only** inside reusable shared UI components/primitives (and global overlay/foundation definitions in Section 2.1).
2. **Tokens are the source of truth:** Use the shared `--pos-*` and `--mat-sys-*` design tokens, exposed through Tailwind utilities where practical, for colors, surfaces, typography roles, density-aware spacing, radii, focus, and effects. Do not introduce raw brand/status colors or duplicate token values in component styles. If the design needs a reusable value that has no token, extend the shared token system rather than scattering literals.
3. **Reuse design-system directives and shared UI primitives:** Prefer existing directives and shared UI components for repeated semantic behavior and appearance, including tone, cyber surfaces, interactive cards, and cascade animation. Add or extend a shared directive/component when a pattern genuinely recurs; keep a one-off, simple treatment local using Tailwind utilities rather than creating custom page/feature class names.
4. **Keep non-utility CSS strictly scoped and minimal:** Do not write custom class names on pages or features. Keep any component-scoped stylesheet limited to genuine selectors, pseudo-elements, keyframe animations, or Material/CDK/third-party integration hooks that Tailwind utilities cannot express cleanly. Keep global styles limited to the categorized shared foundation and overlay requirements in this contract.
5. **Preserve responsive and accessible behavior:** Keep styling mobile-first, compatible with density and theme modes, keyboard/focus visible, and respectful of `prefers-reduced-motion`. Dynamic styling must use safe Angular bindings or shared directives, not interpolated class-name construction.

---

## 3. Contract 2 — Design-System Directives & Component Extraction

### 3.1 Reusable Design-System Directives

Create cohesive, signal-driven standalone directives (in `@lib/console-ui-*` or `@lib/shared-ui`) using `host` bindings instead of duplicating CSS classes or string-interpolated class names in templates:

| Directive                     | Selector / Inputs                                                                                                                | Responsibility                                                                                                                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PosToneDirective`            | `[posTone]="'kaya' \| 'sange' \| 'yasha' \| 'radiance' \| 'dagon'"` + optional `posToneVariant="'soft' \| 'solid' \| 'outline'"` | Sets local `--pos-tone*` CSS variables (`--pos-tone`, `--pos-on-tone`, `--pos-tone-container`, `--pos-tone-border`, `--pos-tone-glow`) on the host element so badges, buttons, alerts, and cards style uniformly without `tone-badge-{{tone()}}`. |
| `PosCyberSurfaceDirective`    | `[posCyberSurface]="'panel' \| 'card' \| 'raised'"`, `[posBrackets]="boolean"`                                                   | Applies consistent surface background, tech border, optional corner brackets, and density-aware padding/radius.                                                                                                                                   |
| `PosInteractiveCardDirective` | `[posInteractiveCard]`, `[selected]="boolean"`                                                                                   | Standardizes Steam Big Picture focus/hover/active lift, press scale, and selected accent ring/glow across product, category, and order cards.                                                                                                     |
| `PosCascadeItemDirective`     | `[posCascadeItem]="index"`                                                                                                       | Applies `pos-anim-card-cascade` with bounded `--pos-cascade-delay` (e.g., `min(index, 12) * 30ms`) and respects `prefers-reduced-motion`.                                                                                                         |

### 3.2 Component Extraction Standards

1. **Max template/component complexity**: Feature pages (`*.page.ts` / `*.page.html`) act as **orchestrators** (target `<= 200` lines per template). Any distinct toolbar, bulk-action bar, grid view, table view, or dialog must be extracted into focused child components.
2. **Immediate extraction targets**:

- **Orders Feature (`libs/console/feature/orders`)**: Split `orders.page.html` (804 lines) & `orders.page.ts` (557 lines) into:
  - `orders-toolbar` (search, date navigation/presets, status tabs, layout toggle, sort menu)
  - `orders-bulk-bar` (selection summary & bulk confirm/cancel/print actions)
  - `orders-grid` (card view)
  - `orders-table` (compact table view)
  - `order-detail-dialog` (replacing the `// TODO:` stub)
- **Shared UI Primitives (`libs/console/ui/*`)**:
  - `StatusBadge` / `TelemetryPill` (`posTone`-powered pill with optional pulse dot & icon)
  - `PageHeader` (mobile-first title, telemetry tag, stats strip, primary action slot)
  - `EmptyState` & `LoadingState` (consistent Big Picture + Cyber empty/error/skeleton states)
  - `NotificationSnackbar` / `NotificationService` (replacing duplicated `notify()` methods)
- **Products & Categories Cleanup**: Extract shared confirmation/form submission feedback and clean up `ProductDetailDialog` and `CategoryForm` templates.

---

## 4. Contract 3 — Data Mocking & Data-Access Architecture

### 4.1 Repository Contracts (`libs/console/data-access/src/lib/repos/*`)

1. **Uniform Async & Cancellation Contract**:

- All async repo read/write methods return `Promise<T>` and read methods accept `{ signal?: AbortSignal }` so Angular `resource()` loaders cancel in-flight requests cleanly.
- Align `AuthRepo.signOut()` with `Promise<void>` (or explicitly document reactive auth signal semantics).

1. **Complete `Paginated<T>` Contract**:

- Add `total: number` (total matching records before pagination) to `Paginated<T>` in `@lib/console-domain` so paginators and counters never require `pageSize: 1000` workarounds.

1. **Clean Repo Boundaries**:

- Separate preset CRUD (`ColorPreset`, `PosIcon`, `ImagePreset`) cleanly from `ProductCategoryRepo` (e.g. `PresetRepo` + `ImagePresetRepo`), remove uncontracted `MockProductCategoryRepo.getImagePresets()`, and align `ImagePresetRepo.remove(id: Id)` so parameter and lookup key match.

### 4.2 Mock Runtime & Database (`libs/console/data-access/src/lib/mock-data/*`)

1. **Real Latency & `AbortSignal` Support in `MockBase`**:

- Implement `wait(this.options.latencyMs, signal)` in `MockBase.respondInPromise` (rejecting cleanly with `DOMException('Aborted', 'AbortError')` if aborted).
- Remove all UI-layer `setTimeout(...)` fake delays (`ProductDetailDialog`, `OrdersPage`).

1. **Deterministic Seeds, Clock & IDs**:

- Replace `ObjectUtil.randomFrom` / `randomFromList` in `seeds/orders.ts` with deterministic fixtures or a seeded PRNG.
- Use one injected clock + `TimeUtil.toUTCNoMs` and one consistent ID generator across `MockDatabase`.

1. **Correct Query Semantics (Filter → Sort → Slice)**:

- Every mock list query (`getOrders`, `getProducts`, `getProductCategories`, `getImagePresets`) **must** filter first, sort the full filtered collection, record `total`, and `.slice(start, start + pageSize)` last.
- Move `OrdersPage` filtering (`status`, date range/preset, search) and sorting into `OrderRepo` / `MockDatabase.getOrders` and resolve cashier display info from `users` rather than a hardcoded component map.

1. **Input Validation Only & Modular Handlers**:

- Validate **inputs** with `parseOrThrow` at entrypoints; remove redundant `Paginated*Schema.parse(...)` on mock outputs (per `docs/adr/000-Note.md`).
- Split the 568-line `MockDatabase` into modular domain collections sharing a small `MockStoreContext` (`clock`, `nextId`, `requireUser`, `requireOwner`), and remove `console.log` noise.

1. **Configurable Fault Injection & Optional Persistence**:

- Move `FAILURE_RATE` into `ConsoleDataConfig` / `MockOptions` (`failureRate?: number`, `persistDb?: boolean`) so error states and reload persistence can be exercised deterministically.

### 4.3 Signal Stores & Notification Decoupling

1. **`ItemsStore` & Feature Stores**:

- Forward `opts.abortSignal` from `resource()` loader into repo calls, remove unused `_debounceTime`, and expose `items`, `total`, `isLoading`, `error`, `hasValue`, `reload()`.
- Remove `MatSnackBar` from `ProductStore`; stores manage state/mutations and return results or throw `RepositoryError`.
- Ensure mutations keep paginated/sorted views consistent (reload or sorted insert + stats invalidation).

1. **`NotificationService`**:

- Centralize snackbars in `@lib/console-core` (or `@lib/console-ui`) with semantic methods (`info` → `kaya`, `accent` → `sange`, `success` → `yasha`, `warning` → `radiance`, `error` → `dagon`), removing duplicated `notify()` methods from components.

---

## 5. Contract 4 — Angular 22, Localization & Monorepo Hygiene

1. **No Pipe DI / Manual Pipe Instantiation in TypeScript**:

- Refactor `SimpleItemCard` to call `StringUtil.hexToRgba` directly instead of injecting `HexToRgbaPipe`.
- Refactor `PosCurrencyPipe` to call standalone `formatCurrency` from `@angular/common` (instead of `new CurrencyPipe('en-US')`) and extract any shared TS formatting helpers into plain functions.

1. **Localization Best Practices (English-First, Deferred Translation JSONs)**:

- **Do not author new `i18n/*.json` translation files for now**; keep existing `apps/console/public/i18n/*.json` untouched and write new/refactored UI copy cleanly in English (`en` / `en-US` default).
- **Keep all localization machinery functional**: preserve `LocalizationService` (`document.documentElement.lang`, Material `DateAdapter.setLocale`, `Intl.PluralRules`, `t()`/`tPlural()`), `TranslocoHttpLoader`, and existing `*transloco` bindings in `shell` and `settings`.
- **Locale-aware formatting**: route date, number, and currency formatting through `LocalizationService.locale()` (`DatePipe` / `formatDate`, `formatCurrency`, `formatNumber`, `Intl`) rather than hardcoding `'en-US'` in feature helpers (`OrdersPage.formatDateDisplay`), and decouple currency code / `ngx-mask` config from language switching.
- **Future-ready copy**: avoid brittle string concatenation in templates/TS so keys can be moved into `i18n/*.json` later without structural rewrites.

1. **Naming Consistency**: Standardize feature page files/classes to `*.page.ts` (`dashboard`, `new-order`, `inventory`, `user-profile` aligned with `orders`, `products`, `product-categories`, `settings`).
2. **Domain & ESLint Boundaries**: Populate `@lib/console-domain` for console-specific UI/view models and remove `type:feature -> type:feature` from `tools/eslint/boundaries.mjs` (decoupling `product-detail-dialog` from `@lib/console-feature-image-presets`).
3. **Verification Policy (Local-First)**: **Skip full builds, workspace-wide linting, and typechecks in agent turns** — the developer runs `pnpm nx serve @app/console`, `nx affected`, and builds locally and shares any errors if needed. Ignore all out-of-scope projects listed above (`@app/landing`, `libs/landing/*`, unwired feature stubs, and unused UI libs).
