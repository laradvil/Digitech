# Repository Copilot Instructions

## Source of Truth

- Treat `docs/CONTRACT.md` as the implementation contract.
- Use `docs/PRODUCT.md` for the current console scope and behavior; `docs/REFACTORING.md` is the binding architecture reference.
- `docs/CHECKLIST.md` tracks future work. Do not expand active scope beyond it unless explicitly requested.
- The active product is `@app/console`. `apps/landing`, landing libraries, and the dashboard, inventory, new-order, and user-profile console modules are out of scope unless the task explicitly includes them.

## Build, Test, and Lint

Use pnpm:

- Install: `pnpm install`
- Format: `pnpm fmt`
- Check formatting: `pnpm fmt:check`
- Run all Vitest tests: `pnpm test`
- Run tests in watch mode: `pnpm test:watch`
- Run one test file: `pnpm vitest run path/to/file.spec.ts`
- Run one test by name: `pnpm vitest run path/to/file.spec.ts -t "test name"`
- Serve the console: `pnpm nx serve @app/console`
- Build the console: `pnpm nx build @app/console`
- Build a specific development configuration: `pnpm nx build @app/console --configuration=development`
- Lint a project: `pnpm nx lint <project-name>`
- Lint all projects: `pnpm nx run-many -t lint`
- Typecheck a library: `pnpm nx typecheck <project-name>`
- Inspect available projects: `pnpm nx show projects`
- Inspect project targets: `pnpm nx show project <project-name>`

Vitest is configured in `vitest.config.mts` with jsdom and `test/setup-angular.ts`. Tests are mostly colocated `.spec.ts` files; use the existing Angular/Vitest setup rather than introducing a different runner.

Under `docs/CONTRACT.md`, implementation work is separate from local verification: do not mark build, lint, or test checklists complete unless the developer reports passing local results.

## Architecture

This is an Nx 24 monorepo for Angular 22 standalone applications and libraries.

- `apps/console` bootstraps the active POS console.
- `libs/console/feature/*` contains routed feature implementations. Feature libraries must not import other feature libraries.
- `libs/console/data-access` owns repository contracts, mock implementations, and signal stores.
- `libs/console/core` owns console-wide services, pipes, localization, theming, and shell utilities.
- `libs/console/ui/*` contains console-specific reusable UI primitives.
- `libs/console/domain` contains console-specific view/dialog contracts.
- `libs/shared/domain` is the canonical Zod schema and shared model source.
- `libs/shared/data-access` contains shared repository options and errors.
- `libs/shared/ui` and `libs/shared/utils` contain shared web UI and utility code.
- `libs/shared/styles` is the shared design-token and style foundation.

The console route graph starts in `apps/console/src/app/app.routes.ts`. `/terminal` lazy-loads the shell and terminal routes, while orders, products, categories, and settings lazy-load below the shell. Unknown routes redirect to `/terminal`; `/terminal` redirects to `/terminal/orders`.

`provideConsoleData(...)` is the application-level data-provider switch. Components and stores depend on abstract repository classes such as `AuthRepo`, `OrderRepo`, `ProductRepo`, and `ImageStorageRepo`; mock adapters live behind those contracts. Preserve this provider-neutral boundary when changing or adding backends.

The shell eagerly provides `ImagePresetsStore`, `OrderStore`, `ProductCategoriesStore`, and `ProductStore`. Stores extend `ItemsStore`, use debounced resource queries, and expose computed `items`, `total`, `isLoading`, `error`, and `hasValue` state plus reload/reset methods.

The mock database is seed-driven and split into collection and repository modules under `libs/console/data-access/src/lib/mock-data`. List operations filter, sort, and paginate; products, categories, and image presets use provider-neutral `imagePath` references. Mock options include latency, failure rate, persistence, initial user, and persisted user behavior.

## Key Conventions

- Prefer Angular 22 standalone components and current project patterns. Use signals and computed values for reactive state.
- Import workspace libraries through the path aliases in `tsconfig.base.json` (for example `@lib/shared-domain`, `@lib/console-data-access`) rather than relative cross-library paths.
- The Nx module-boundary rules are authoritative: shared code stays shared-only, console code may use shared/console code, features may not depend on features, and platform agnostic code may not import Angular/RxJS/provider packages.
- Domain schemas and inferred types belong in `libs/shared/domain`; export both Zod schemas and their inferred types. Validate provider/external boundaries with Zod `safeParse()` or the existing `parseOrThrow` helpers.
- Keep strict TypeScript types in touched code. Prefer `unknown` over `any`, discriminated unions for state, and existing repository contracts over browser/provider-specific types.
- Reuse shared directives and components: `PosToneDirective`, `PosCyberSurfaceDirective`, `PosInteractiveCardDirective`, `PosCascadeItemDirective`, `StatusBadge`, `PageHeader`, `EmptyState`, and `LoadingState`.
- Tailwind CSS v4 is primary. Use existing Tailwind utilities and shared `--pos-*`/`--mat-sys-*` tokens. Do not interpolate class names or scatter raw brand/status colors. Keep component CSS limited to behavior utilities or selectors Tailwind cannot express cleanly.
- Preserve mobile-first behavior and loose/compact density. `BreakpointService` follows Tailwind breakpoints (`sm` 640, `md` 768, `lg` 1024, `xl` 1280, `xxl` 1536); use those breakpoint signals instead of introducing conflicting desktop-first breakpoints.
- Preserve keyboard navigation, visible focus, accessibility announcements, reduced-motion behavior, and the existing Steam Big Picture/cyberpunk terminal visual direction.
- Global console styles are loaded in this order: shared tokens, shared accents, Material 3 styles, Tailwind 4 styles, then console styles. Put reusable style foundations in the shared style categories and app-specific component rules in scoped component CSS.
- English is the default implementation language. New copy should be localization-ready; preserve existing Transloco JSON resources under `apps/console/public/i18n`.
- Use `DEFAULT_IMAGE_EDITOR_CONFIG` and `ImageEditorConfigSchema` for image-editor configuration. The reusable editor preview and export dimensions must remain aligned, and all image upload implementations must follow the provider-neutral `ImageUploadOptions`/`ImageUploadProgress`/`ImageStorageRepo` contracts.
