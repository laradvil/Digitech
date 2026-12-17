import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import angular from '@analogjs/vite-plugin-angular';
import { configDefaults, defineConfig } from 'vitest/config';

interface TsconfigBase {
  compilerOptions?: {
    paths?: Record<string, string[]>;
  };
}

/**
 * Derive Vite aliases from the single source of truth in
 * `tsconfig.base.json` so Vitest resolution cannot drift from the
 * TypeScript path mappings (e.g. `@shared/ui-common`).
 */
function loadTsconfigAliases(): Record<string, string> {
  const raw = readFileSync(
    fileURLToPath(new URL('./tsconfig.base.json', import.meta.url)),
    'utf8',
  )
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,\s*(?=[}\]])/g, '');
  const parsed = JSON.parse(raw) as TsconfigBase;
  const paths = parsed.compilerOptions?.paths ?? {};

  return Object.fromEntries(
    Object.entries(paths)
      .filter(([, targets]) => targets.length > 0)
      .map(([name, targets]) => [
        name,
        fileURLToPath(new URL(targets[0], import.meta.url)),
      ]),
  );
}

export default defineConfig({
  plugins: [angular()],
  resolve: {
    alias: loadTsconfigAliases(),
  },
  test: {
    environment: 'jsdom',
    // Never execute stale compiled artifacts (e.g. dist/out-tsc specs).
    // The popover lib is excluded per developer direction (its spec needs
    // spec-side conversion to standard decorator syntax under the Angular
    // Vitest transform; tracked separately from this maintenance task).
    exclude: [
      ...configDefaults.exclude,
      '**/dist/**',
      '**/libs/shared/ui/popover/**',
    ],
    setupFiles: ['./test/setup-angular.ts'],
  },
});
