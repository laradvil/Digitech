import { isDevMode } from '@angular/core';
import { provideTransloco } from '@jsverse/transloco';
import { getInitialLanguage } from '@lib/console-core';

import { ConsoleTranslationLoader } from './console-translation-loader';

export const provideConsoleTranslationData = () => {
  return provideTransloco({
    loader: ConsoleTranslationLoader,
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
};
