import { InjectionToken } from '@angular/core';

export interface QAAccount {
  readonly identifier: string;
  readonly password: string;
}

export interface QAAccountsConfig {
  readonly enabled: boolean;
  readonly accounts: readonly QAAccount[];
}

export const QA_ACCOUNTS_CONFIG = new InjectionToken<QAAccountsConfig>(
  'QA_ACCOUNTS_CONFIG',
  {
    factory: () => ({ enabled: false, accounts: [] }),
  },
);
