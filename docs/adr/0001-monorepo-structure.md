# ADR 0001: Monorepo structure and conventions

Date: 2026-11-13
Status: accepted

## Decision
- One Nx workspace, PNPM as package manager, Prettier and ESLint. Integrated style: project.json, tsconfig path aliases.
- apps/: @app/console (cashier, admin), @app/landing (public), @app/api-backend.
- libs/shared/ui (confirm-dialog, loader), libs/shared/domain, libs/console/mock-data, libs/console/data-access.
- Feature libs live in libs/<scope>/features/<name>. Project and import names are `@lib/<scope>-feature-<name>`.
- Framework-free libs (utils, domain) are buildable with tsc.
- Boundaries are enforced with tags (scope, type, platform, surface) in tools/eslint/boundaries.mjs.

## Consequences
- Import paths must be valid npm names (one slash), so folders nest deeper than import paths.
- Mocks (`type:mock`) are imported only by apps' dev configuration.
- Server code is added later as `platform:node` libs; shared business logics.
