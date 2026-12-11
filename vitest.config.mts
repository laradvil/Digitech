import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@lib/console-core': fileURLToPath(
        new URL('./libs/console/core/src/index.ts', import.meta.url),
      ),
      '@lib/console-data-access': fileURLToPath(
        new URL('./libs/console/data-access/src/index.ts', import.meta.url),
      ),
      '@lib/console-domain': fileURLToPath(
        new URL('./libs/console/domain/src/index.ts', import.meta.url),
      ),
      '@lib/console-feature-orders': fileURLToPath(
        new URL('./libs/console/feature/orders/src/index.ts', import.meta.url),
      ),
      '@lib/console-ui-confirmation-dialog': fileURLToPath(
        new URL(
          './libs/console/ui/confirmation-dialog/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-ui-dialog-shell': fileURLToPath(
        new URL('./libs/console/ui/dialog-shell/src/index.ts', import.meta.url),
      ),
      '@lib/console-ui-metric-summary': fileURLToPath(
        new URL(
          './libs/console/ui/metric-summary/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-ui-simple-search': fileURLToPath(
        new URL(
          './libs/console/ui/simple-search/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-ui-simple-tabs': fileURLToPath(
        new URL('./libs/console/ui/simple-tabs/src/index.ts', import.meta.url),
      ),
      '@lib/console-feature-product-categories': fileURLToPath(
        new URL(
          './libs/console/feature/product-categories/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-feature-products': fileURLToPath(
        new URL(
          './libs/console/feature/products/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-feature-settings': fileURLToPath(
        new URL(
          './libs/console/feature/settings/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-feature-image-gallery': fileURLToPath(
        new URL(
          './libs/console/feature/image-gallery/src/index.ts',
          import.meta.url,
        ),
      ),
      '@lib/console-feature-users': fileURLToPath(
        new URL('./libs/console/feature/users/src/index.ts', import.meta.url),
      ),
      '@lib/console-feature-shell': fileURLToPath(
        new URL('./libs/console/feature/shell/src/index.ts', import.meta.url),
      ),
      '@lib/shared-data-access': fileURLToPath(
        new URL('./libs/shared/data-access/src/index.ts', import.meta.url),
      ),
      '@lib/console-domain': fileURLToPath(
        new URL('./libs/shared/domain/src/index.ts', import.meta.url),
      ),
      '@lib/shared-ui': fileURLToPath(
        new URL('./libs/shared/ui/src/index.ts', import.meta.url),
      ),
      '@lib/shared-utils': fileURLToPath(
        new URL('./libs/shared/utils/src/index.ts', import.meta.url),
      ),
      '@pos/popover': fileURLToPath(
        new URL('./libs/shared/ui/popover/src/index.ts', import.meta.url),
      ),
      '@pos/popover/playground': fileURLToPath(
        new URL(
          './libs/shared/ui/popover/playground/index.ts',
          import.meta.url,
        ),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup-angular.ts'],
  },
});
