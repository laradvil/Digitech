/**
 * One switch for the whole data layer.
 *
 *   // app.config.ts
 *   export const appConfig: ApplicationConfig = {
 *     providers: [
 *       provideRouter(routes),
 *       provideConsoleData({ mode: 'mock', latencyMs: 250, initialUserId: 'u-admin' }),
 *     ],
 *   };
 *
 * Later, add `{ mode: 'http', baseUrl: string }` (NestJS) or `{ mode: 'firebase' }` to RematchDataConfig,
 * implement the repository contracts for it, and add a `case` below. No component changes.
 */
import {
  makeEnvironmentProviders,
  type EnvironmentProviders,
} from '@angular/core';

import {
  loadSeed,
  MOCK_DB,
  MOCK_OPTIONS,
  MockAuthRepo,
  MockDatabase,
  MockImagePresetRepo,
  MockOrderRepo,
  MockProductCategoryRepo,
  MockProductRepo,
} from './mock-data';
import { AuthRepo } from './repos/auth.repo';
import { ImagePresetRepo } from './repos/image.repo';
import { OrderRepo } from './repos/order.repo';
import { ProductCategoryRepo } from './repos/product-category.repo';
import { ProductRepo } from './repos/product.repo';

export type ConsoleDataConfig = {
  mode: 'mock';
  /** Fake network delay in ms. Default 200. Use 0 in tests. */
  latencyMs?: number;
  /** User signed in at startup (see seed.ts for ids). Default null = signed out. */
  initialUserId?: string | null;
  /** Remember the mock user across reloads. Default true. Use false to always start as initialUserId. */
  persistUser?: boolean;
};

export function provideConsoleData(
  config: ConsoleDataConfig,
): EnvironmentProviders {
  switch (config.mode) {
    case 'mock':
      return makeEnvironmentProviders([
        { provide: MOCK_DB, useFactory: () => new MockDatabase(loadSeed()) },
        {
          provide: MOCK_OPTIONS,
          useValue: {
            latencyMs: config.latencyMs ?? 200,
            initialUserId: config.initialUserId ?? null,
            persistUser: config.persistUser ?? true,
          },
        },
        MockAuthRepo,
        { provide: AuthRepo, useExisting: MockAuthRepo },
        { provide: ProductCategoryRepo, useClass: MockProductCategoryRepo },
        { provide: ImagePresetRepo, useClass: MockImagePresetRepo },
        { provide: ProductRepo, useClass: MockProductRepo },
        { provide: OrderRepo, useClass: MockOrderRepo },
      ]);
  }
}
