# Local Co-Dev & Token-Saving Workflow Notes

## Why Agent Token Usage Grows Quickly Here

1. **Over-granular Nx libraries (`38` projects)**
   - Having a separate Nx library for every small UI component (`libs/console/ui/*`) multiplies files (`project.json`, `index.ts`, `.ts`, `.html`, `.css`) and causes 25–38 project build/lint logs to enter context.
2. **Long multi-phase conversations**
   - Every turn re-sends earlier file reads, edits, and command outputs. Running Phase 1 + Phase 2 in one session compounds context size fast.
3. **Running full Nx checks inside the agent**
   - `nx run-many` and `ng build` output + retry loops add thousands of tokens that you already see for free in your local terminal.

## Should You Avoid Nx for Future Projects?

**No — keep Nx when you need a monorepo** (multiple apps/APIs, enforced module boundaries, shared domain/utils, caching). Just adjust the structure:

- **Group small UI primitives into 1–2 cohesive libraries** (e.g. `@shared/ui` or `@console/ui`) instead of 1 Nx library per component.
- **Reserve separate Nx libraries for real boundaries**: `domain`, `utils`, `data-access`, `core`, `ui`, and coarse `feature/*` slices.
- **Consider inline templates/styles** for tiny <50-line components (1 file read/edit instead of 3).

## Recommended Local Co-Dev Loop

1. **Run `serve` and checks in your own terminal**
   - Keep `pnpm nx serve @app/console` running locally while watching edits live.
   - Run targeted checks yourself and only paste errors if something breaks:
     - `pnpm nx affected -t lint typecheck --outputStyle=static-failures-only`
     - `pnpm nx build @app/console --configuration=development --skipSync --outputStyle=static-failures-only`
2. **Commit after each phase**
   - Commit clean milestones (`git add -A && git commit`) so `nx affected` and `git diff` stay small.
3. **Reset or compact context between phases**
   - Start a new chat (or use `/compact`) per phase, pointing to `docs/roadmap/README.md` for the current phase and reading order. This note predates the Auth-first roadmap; its old phase suggestions are historical only.
4. **Scope prompts narrowly**
   - Request 1 small vertical slice at a time and mention _"skip build/lint, I'll check locally"_ when actively running `nx serve`.

## Quick Local Wins Left for Later (Phase 4)

- Fix or stub the 4 empty feature barrels failing `typecheck`:
  - `libs/console/feature/dashboard/src/index.ts`
  - `libs/console/feature/inventory/src/index.ts`
  - `libs/console/feature/new-order/src/index.ts`
  - `libs/console/feature/user-profile/src/index.ts`

## Agent initial prompt

`Read AGENTS.md and CONTRACT.md, then follow docs/roadmap/README.md, docs/roadmap/00-Auth/PLAN.md, and docs/roadmap/00-Auth/CONTRACT.md. Do not start frontend Auth until the backend freeze gate is complete, and do not start any non-Auth flow until Phase 00 is fully approved.`
