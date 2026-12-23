import { provideHttpClient } from '@angular/common/http';
import {
  APP_INITIALIZER,
  ApplicationConfig,
  inject,
  isDevMode,
  provideBrowserGlobalErrorListeners,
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
import { provideConsoleDataAccessFirebaseEnvironment } from '@console/data-access-firebase';

import { shellRoutes } from './shell.routes';

const provideMaterialIcons = () => ({
  provide: MAT_ICON_DEFAULT_OPTIONS,
  useValue: { fontSet: 'material-symbols-outlined' },
});

/**
 * Firebase web configuration supplied at composition time (no keys
 * committed): fill from the deployed Firebase project's web app config.
 * Until then the adapter fails safe with `SERVICE_UNAVAILABLE`.
 */
const firebaseWebConfig = {
  apiKey: '',
  authDomain: 'posisu-dev.firebaseapp.com',
  projectId: 'posisu-dev',
  appId: '',
};

const provideConsoleData = (devMode: boolean) => {
  return devMode
    ? provideConsoleDataAccessMock({ latencyMs: 250, initialUserId: null })
    : provideConsoleDataAccessFirebaseEnvironment(firebaseWebConfig);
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
