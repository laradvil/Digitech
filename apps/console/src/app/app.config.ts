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
import { provideTransloco } from '@jsverse/transloco';
import { provideConsoleData } from '@lib/console-data-access';
import {
  DEV_LOCKSCREEN_QA_CONFIG,
  RouteTransitionService,
  getInitialLanguage,
} from '@lib/console-core';

import { routes } from './app.routes';
import { ConsoleTranslocoLoader } from './console-transloco-loader';
import { devLockscreenQaConfig } from './dev-lockscreen-qa.config';

const provideTranslation = () =>
  provideTransloco({
    loader: ConsoleTranslocoLoader,
    config: {
      availableLangs: ['en', 'id'],
      defaultLang: getInitialLanguage(),
      fallbackLang: 'en',
      reRenderOnLangChange: true,
      prodMode: !isDevMode(),
      missingHandler: {
        useFallbackTranslation: true,
        logMissingKey: isDevMode(),
      },
    },
  });

const provideMaterialIcons = () => ({
  provide: MAT_ICON_DEFAULT_OPTIONS,
  useValue: { fontSet: 'material-symbols-outlined' },
});

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: DEV_LOCKSCREEN_QA_CONFIG, useValue: devLockscreenQaConfig },
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideConsoleData({ mode: 'mock', latencyMs: 250, initialUserId: null }),
    provideMaterialIcons(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: (info) => {
          return inject(RouteTransitionService).handleRouterTransition(info);
        },
      }),
    ),
    provideNativeDateAdapter(),
    provideTranslation(),
  ],
};
