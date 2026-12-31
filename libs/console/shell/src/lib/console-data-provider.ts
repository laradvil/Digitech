import type { EnvironmentProviders, Provider } from '@angular/core';
import { provideConsoleDataAccessMock } from '@console/data-access-mock';

export function provideConsoleData(
  devMode: boolean,
): EnvironmentProviders | Provider[] {
  return devMode
    ? provideConsoleDataAccessMock({
        latencyMs: 250,
        initialUserId: null,
        persistDb: true,
      })
    : [];
}
