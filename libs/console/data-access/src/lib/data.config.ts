/**
 * One switch for the whole data layer.
 *
 *   // app.config.ts
 *   export const appConfig: ApplicationConfig = {
 *     providers: [
 *       provideRouter(routes),
 *       provideConsoleData({ mode: 'mock', latencyMs: 250, initialUserId: 'u-owner-1' }),
 *     ],
 *   };
 *
 * Later, add `{ mode: 'http', baseUrl: string }` (NestJS) or `{ mode: 'firebase' }` to ConsoleDataConfig,
 * implement the repository contracts for it, and add a `case` below. No component changes.
 */
import {
  inject,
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
  MockImageStorageRepo,
  MockImageTagRepo,
  MockOrderRepo,
  MockPresetRepo,
  MockProductCategoryRepo,
  MockProductRepo,
} from './mock-data';
import { AuthRepo } from './repos/auth.repo';
import { ImageStorageRepo } from './repos/image-storage.repo';
import { ImageTagRepo } from './repos/image-tag.repo';
import { ImagePresetRepo } from './repos/image.repo';
import { OrderRepo } from './repos/order.repo';
import { PresetRepo } from './repos/preset.repo';
import { ProductCategoryRepo } from './repos/product-category.repo';
import { ProductRepo } from './repos/product.repo';
import { RoleAccessService } from './role-access.service';

export type ConsoleDataConfig = {
  mode: 'mock';
  /** Fake network delay in ms. Default 200. Use 0 in tests. */
  latencyMs?: number;
  /** Probability [0..1] of simulated API failure. Default 0. */
  failureRate?: number;
  /** Persist mock database state in localStorage across reloads. Default false. */
  persistDb?: boolean;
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
        {
          provide: MOCK_OPTIONS,
          useValue: {
            latencyMs: config.latencyMs ?? 200,
            failureRate: config.failureRate ?? 0,
            persistDb: config.persistDb ?? false,
            initialUserId: config.initialUserId ?? null,
            persistUser: config.persistUser ?? true,
          },
        },
        {
          provide: MOCK_DB,
          useFactory: () => {
            const options = inject(MOCK_OPTIONS);
            return new MockDatabase(loadSeed(), {
              persistDb: options.persistDb,
            });
          },
        },
        MockAuthRepo,
        { provide: AuthRepo, useExisting: MockAuthRepo },
        RoleAccessService,
        { provide: ProductCategoryRepo, useClass: MockProductCategoryRepo },
        { provide: PresetRepo, useClass: MockPresetRepo },
        { provide: ImagePresetRepo, useClass: MockImagePresetRepo },
        { provide: ImageTagRepo, useClass: MockImageTagRepo },
        { provide: ImageStorageRepo, useClass: MockImageStorageRepo },
        { provide: ProductRepo, useClass: MockProductRepo },
        { provide: OrderRepo, useClass: MockOrderRepo },
      ]);
  }
}
