import { Provider } from '@angular/core';

import { QA_ACCOUNTS_CONFIG } from './qa-accounts-config';

export * from './dev-testing-panel';

export function provideQAAccountsConfig(enabled = false): Provider[] {
  return [
    {
      provide: QA_ACCOUNTS_CONFIG,
      useValue: {
        enabled,
        accounts: [],
      },
    },
  ];
}
