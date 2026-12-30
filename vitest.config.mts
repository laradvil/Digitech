import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

const tsconfigBasePath = fileURLToPath(
  new URL('./tsconfig.base.json', import.meta.url),
);
const tsconfigBaseText = readFileSync(tsconfigBasePath, 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/,\s*([}\]])/g, '$1');
const tsconfigBase = JSON.parse(tsconfigBaseText) as {
  compilerOptions: { paths: Record<string, string[]> };
};

// Console-focused test config must not depend on excluded libs
// (`libs/shared/ui/popover/`, `libs/landing/`). Derive aliases from
// `tsconfig.base.json` (single source of truth) and drop those prefixes.
const isExcludedAlias = (alias: string): boolean =>
  alias === '@pos/popover' ||
  alias.startsWith('@pos/popover/') ||
  alias.startsWith('@lp/');

const alias = Object.fromEntries(
  Object.entries(tsconfigBase.compilerOptions.paths)
    .filter(([aliasName]) => !isExcludedAlias(aliasName))
    .map(([aliasName, [target]]) => [
      aliasName,
      fileURLToPath(new URL(target, import.meta.url)),
    ]),
);

alias['@console/data-access'] = fileURLToPath(
  new URL('./test/console-data-access.ts', import.meta.url),
);

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup-angular.ts'],
  },
});
