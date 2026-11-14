# tools/

Repo scripts, run with pnpm (for example `pnpm tsx tools/validate-content.ts`).

  Planned:
- `validate-content.ts`: parse everything in `libs/game-content` with the zod schemas, fail CI on bad data
- `seed.ts`: seed the real backend from `libs/game-content`
