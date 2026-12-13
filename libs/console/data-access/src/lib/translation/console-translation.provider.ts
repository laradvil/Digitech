import { isDevMode } from '@angular/core';
import { getInitialLanguage } from '@console/core';
import { provideTransloco } from '@jsverse/transloco';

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
