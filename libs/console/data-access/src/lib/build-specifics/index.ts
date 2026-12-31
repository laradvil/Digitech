import { Provider } from '@angular/core';

import { QA_ACCOUNTS_CONFIG } from './qa-accounts-config';

export function provideQAAccountsConfig(enabled = true): Provider[] {
  return [
    {
      provide: QA_ACCOUNTS_CONFIG,
      useValue: {
        enabled,
        /** Development-only credentials for local QA of the mock authentication flow. */
        accounts: [
          { identifier: 'archivistprime', password: '000000-password' },
          { identifier: 'watchmankeeper', password: '111111-password' },
          { identifier: 'pulse-judge', password: '123456-password' },
          { identifier: 'half-crab', password: '222222-password' },
          { identifier: 'harbor-owner', password: '444444-password' },
          { identifier: 'harbor-cashier', password: '555555-password' },
          { identifier: 'harbor-manager', password: '666666-password' },
        ],
      },
    },
  ];
}
