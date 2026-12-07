import { InjectionToken } from '@angular/core';

export interface DevLockscreenQaAccount {
  readonly identifier: string;
  readonly pin: string;
}

export interface DevLockscreenQaConfig {
  readonly enabled: boolean;
  readonly accounts: readonly DevLockscreenQaAccount[];
}

export const DEV_LOCKSCREEN_QA_CONFIG =
  new InjectionToken<DevLockscreenQaConfig>('DEV_LOCKSCREEN_QA_CONFIG', {
    factory: () => ({ enabled: false, accounts: [] }),
  });
