import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  Provider,
} from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import {
  provideRouter,
  withComponentInputBinding,
  withViewTransitions,
} from '@angular/router';
import { RouteTransitionService } from '@lib/console-core';
import {
  provideConsoleTranslationData,
  provideQAAccountsConfig,
} from '@lib/console-data-access';
import { provideConsoleDataAccessMock } from '@lib/console-data-access-mock';

import { shellRoutes } from './shell.routes';

const provideMaterialIcons = () => ({
  provide: MAT_ICON_DEFAULT_OPTIONS,
  useValue: { fontSet: 'material-symbols-outlined' },
});

const provideConsoleData = (devMode: boolean) => {
  return devMode
    ? provideConsoleDataAccessMock({ latencyMs: 250, initialUserId: null })
    : ([] as Provider[]);
};

export const consoleShellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideQAAccountsConfig(),
    provideConsoleData(isDevMode()),
    provideMaterialIcons(),
    provideNativeDateAdapter(),
    provideConsoleTranslationData(),
    provideRouter(
      shellRoutes,
      withComponentInputBinding(),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: (info) => {
          return inject(RouteTransitionService).handleRouterTransition(info);
        },
      }),
    ),
  ],
};
