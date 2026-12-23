/**
 * Production replacement for `mock-data.config.ts` (swapped in by the
 * `@app/console` production `fileReplacements`).
 *
 * The dev mock data layer (mock repositories, seeds/credentials, and
 * the dev testing panel registration) must never ship in production
 * builds: this stub provides no repositories, so the token defaults
 * keep the dev panel disabled and no mock code is reachable.
 */
import {
  makeEnvironmentProviders,
  type EnvironmentProviders,
} from '@angular/core';

export type ConsoleDataConfig = {
  latencyMs?: number;
  failureRate?: number;
  persistDb?: boolean;
  initialUserId?: string | null;
  persistUser?: boolean;
};

export function provideConsoleDataAccessMock(
  _config: ConsoleDataConfig,
): EnvironmentProviders {
  return makeEnvironmentProviders([]);
}
