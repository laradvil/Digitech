import { provideHttpClient } from '@angular/common/http';
import {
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
import { provideQAAccountsConfig } from '@console/data-access/build-specifics';
import { provideConsoleTranslationData } from '@console/data-access/translation';

import { provideConsoleData } from './console-data-provider';
import { shellRoutes } from './shell.routes';

const provideMaterialIcons = () => ({
  provide: MAT_ICON_DEFAULT_OPTIONS,
  useValue: { fontSet: 'material-symbols-outlined' },
});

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
