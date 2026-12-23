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
  AccessAuditRepo,
  AccessControlRepo,
  AccessEvaluator,
  AuthRepo,
  DEV_TESTING_PANEL_REGISTRATION,
  ImagePresetRepo,
  ImageStorageRepo,
  ImageTagRepo,
  LockScreenWidgetRepo,
  OrderRepo,
  Phase00AuthRepo,
  PresetRepo,
  ProductCategoryRepo,
  ProductRepo,
  RoleAccessService,
  TransactionReportRepo,
  TranslationCatalogRepo,
  UserManagementRepo,
  UserPreferencesRepo,
  WorkspaceRepo,
} from '@console/data-access';

import { MockAccessEvaluator } from './access/mock-access-evaluator';
import { MOCK_DATA_OPTIONS } from './mock-data-options';
import { MOCK_DATABASE, MockDatabase } from './mock-database';
import {
  MockAccessAuditRepo,
  MockAccessControlRepo,
  MockAuthRepo,
  MockImagePresetRepo,
  MockImageStorageRepo,
  MockImageTagRepo,
  MockLockScreenWidgetRepo,
  MockOrderRepo,
  MockPhase00AuthRepo,
  MockPresetRepo,
  MockProductCategoryRepo,
  MockProductRepo,
  MockTransactionReportRepo,
  MockTranslationCatalogRepo,
  MockUserManagementRepo,
  MockUserPreferencesRepo,
  MockWorkspaceRepo,
} from './repos';
import { loadSeed } from './seeds';

export type ConsoleDataConfig = {
  /** Fake network delay in ms. Default 200. Use 0 in tests. */
  latencyMs?: number;
  /** Probability [0..1] of simulated API failure. Default 0. */
  failureRate?: number;
  /** Persist mock database state in localStorage across reloads. Default false. */
  persistDb?: boolean;
  /** User signed in at startup (see seed.ts for ids). Default null = signed out. */
  initialUserId?: string | null;
  /** Remember mock identity and lock state across reloads. Default true. */
  persistUser?: boolean;
};

export function provideConsoleDataAccessMock(
  config: ConsoleDataConfig,
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: MOCK_DATA_OPTIONS,
      useValue: {
        latencyMs: config.latencyMs ?? 200,
        failureRate: config.failureRate ?? 0,
        persistDb: config.persistDb ?? false,
        initialUserId: config.initialUserId ?? null,
        persistUser: config.persistUser ?? true,
      },
    },
    {
      provide: MOCK_DATABASE,
      useFactory: () => {
        const options = inject(MOCK_DATA_OPTIONS);
        return new MockDatabase(loadSeed(), {
          persistDb: options.persistDb,
        });
      },
    },
    MockAuthRepo,
    { provide: AuthRepo, useExisting: MockAuthRepo },
    { provide: AccessEvaluator, useClass: MockAccessEvaluator },
    RoleAccessService,
    { provide: UserManagementRepo, useClass: MockUserManagementRepo },
    { provide: AccessControlRepo, useClass: MockAccessControlRepo },
    { provide: AccessAuditRepo, useClass: MockAccessAuditRepo },
    { provide: UserPreferencesRepo, useClass: MockUserPreferencesRepo },
    {
      provide: TranslationCatalogRepo,
      useClass: MockTranslationCatalogRepo,
    },
    { provide: TransactionReportRepo, useClass: MockTransactionReportRepo },
    { provide: WorkspaceRepo, useClass: MockWorkspaceRepo },
    { provide: ProductCategoryRepo, useClass: MockProductCategoryRepo },
    { provide: PresetRepo, useClass: MockPresetRepo },
    { provide: ImagePresetRepo, useClass: MockImagePresetRepo },
    { provide: ImageTagRepo, useClass: MockImageTagRepo },
    { provide: LockScreenWidgetRepo, useClass: MockLockScreenWidgetRepo },
    { provide: ImageStorageRepo, useClass: MockImageStorageRepo },
    { provide: ProductRepo, useClass: MockProductRepo },
    { provide: OrderRepo, useClass: MockOrderRepo },
    { provide: Phase00AuthRepo, useClass: MockPhase00AuthRepo },
    // Dev testing panel registration (inverted dependency): the token
    // lives in @console/data-access, implemented here in the mock layer.
    // The panel itself is behind a dynamic import so it is not statically
    // reachable from this config; production configs never call this
    // function, so the token falls back to its disabled factory.
    {
      provide: DEV_TESTING_PANEL_REGISTRATION,
      useValue: {
        enabled: true,
        load: async () =>
          (await import('./access/dev-testing.panel')).DevTestingPanel,
      },
    },
  ]);
}
