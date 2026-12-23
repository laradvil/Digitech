import { Provider } from '@angular/core';

import { QA_ACCOUNTS_CONFIG } from './qa-accounts-config';

export * from './dev-testing-panel';

export function provideQAAccountsConfig(enabled = true): Provider[] {
  return [
    {
      provide: QA_ACCOUNTS_CONFIG,
      useValue: {
        enabled,
        /** Development-only credentials for local QA of the mock authentication flow. */
        accounts: [
          { identifier: 'archivistprime', pin: '000000' },
          { identifier: 'watchmankeeper', pin: '111111' },
          { identifier: 'pulse-judge', pin: '123456' },
          { identifier: 'half-crab', pin: '222222' },
          { identifier: 'harbor-owner', pin: '444444' },
          { identifier: 'harbor-cashier', pin: '555555' },
          { identifier: 'harbor-manager', pin: '666666' },
        ],
      },
    },
  ];
}
