import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@console/domain': fileURLToPath(
        new URL('./libs/console/domain/src/index.ts', import.meta.url),
      ),
      '@shared/utils': fileURLToPath(
        new URL('./libs/shared/utils/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    include: ['functions.trusted-operations.e2e.ts'],
    environment: 'node',
    testTimeout: 30_000,
  },
});
