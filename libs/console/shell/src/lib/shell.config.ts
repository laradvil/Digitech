import { provideHttpClient } from '@angular/common/http';
import {
  APP_INITIALIZER,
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
import { RouteTransitionService } from '@console/core';
import {
  AuthSessionBootstrap,
  provideConsoleTranslationData,
  provideQAAccountsConfig,
} from '@console/data-access';
import { provideConsoleDataAccessMock } from '@console/data-access-mock';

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
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [AuthSessionBootstrap],
      useFactory: (bootstrap: AuthSessionBootstrap) =>
        () => bootstrap.bootstrap(),
    },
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
