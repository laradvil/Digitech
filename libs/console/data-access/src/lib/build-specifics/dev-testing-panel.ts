import { InjectionToken, Type } from '@angular/core';

/**
 * Dev-only testing panel registration (developer decision 2026-12-24).
 *
 * The default (production) registration is disabled and loads nothing.
 * The mock data layer registers the panel loader when its providers are
 * installed; production configs never install them, so neither the
 * panel nor the mock seeds ship/enable in production bundles.
 */
export interface DevTestingPanelRegistration {
  readonly enabled: boolean;
  readonly load: () => Promise<Type<unknown> | null>;
}

export const DEV_TESTING_PANEL_REGISTRATION =
  new InjectionToken<DevTestingPanelRegistration>(
    'DEV_TESTING_PANEL_REGISTRATION',
    {
      factory: () => ({
        enabled: false,
        load: async () => null,
      }),
    },
  );

/**
 * Single-use `sessionStorage` key for the dev quick-login prefill
 * handoff (panel -> sign-in form). Written by the dev panel, consumed
 * and removed by the sign-in page on mount; never logged or persisted
 * beyond that transient handoff.
 */
export const DEV_QUICK_LOGIN_STORAGE_KEY = 'pos.dev.quick-login';
