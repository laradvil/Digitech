import type { DevLockscreenQaConfig } from '@lib/console-core';

/** Development-only credentials for local QA of the mock authentication flow. */
export const devLockscreenQaConfig = {
  enabled: true,
  accounts: [
    { identifier: 'archivistprime', pin: '000000' },
    { identifier: 'watchmankeeper', pin: '111111' },
    { identifier: 'pulse-judge', pin: '123456' },
    { identifier: 'half-crab', pin: '222222' },
    { identifier: 'harbor-owner', pin: '444444' },
    { identifier: 'harbor-cashier', pin: '555555' },
    { identifier: 'harbor-manager', pin: '666666' },
  ],
} as const satisfies DevLockscreenQaConfig;
