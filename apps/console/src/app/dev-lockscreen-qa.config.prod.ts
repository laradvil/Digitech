import type { DevLockscreenQaConfig } from '@lib/console-core';

/** Production replacement: keep local QA sign-in helpers disabled and empty. */
export const devLockscreenQaConfig = {
  enabled: false,
  accounts: [],
} as const satisfies DevLockscreenQaConfig;
