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
import {
  getInitialLanguage,
  TranslocoHttpLoader,
  RouteTransitionService,
} from '@lib/console-core';
import { provideConsoleData } from '@lib/console-data-access';
import { NgxMaskConfig, provideEnvironmentNgxMask } from 'ngx-mask';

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

const idrMaskConfig: Partial<NgxMaskConfig> = {
  prefix: 'Rp ',
  thousandSeparator: '.',
  decimalMarker: ',',
};

const provideMaterialIcons = () => ({
  provide: MAT_ICON_DEFAULT_OPTIONS,
  useValue: { fontSet: 'material-symbols-outlined' },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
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
    provideEnvironmentNgxMask(idrMaskConfig),
    provideConsoleData({
      mode: 'mock',
      latencyMs: 250,
      initialUserId: 'u-owner-1',
    }),
  ],
};
