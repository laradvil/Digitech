import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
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

import { getInitialLanguage, TranslocoHttpLoader } from '@lib/console-core';
import { provideConsoleData } from '@lib/console-data-access';
import { routes } from './app.routes';

const provideTranslation = () =>
  provideTransloco({
    loader: TranslocoHttpLoader,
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
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
    provideNativeDateAdapter(),
    provideMaterialIcons(),
    provideTranslation(),
    provideConsoleData({
      mode: 'mock',
      latencyMs: 250,
      initialUserId: 'u-owner-1',
    }),
  ],
};
