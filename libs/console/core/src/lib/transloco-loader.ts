import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { forkJoin, map } from 'rxjs';

const BUNDLED_CATALOG_SCOPES = [
  'common',
  'orders',
  'reports',
  'dashboard',
  'products',
  'categories',
  'gallery',
  'users',
  'settings',
  'shell',
  'access-admin',
] as const;
const CONSOLE_CATALOG_SCOPES = new Set([
  'common',
  'orders',
  'reports',
  'products',
  'categories',
  'gallery',
]);

@Service()
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(path: string) {
    if (!path.includes('/')) {
      return forkJoin(
        BUNDLED_CATALOG_SCOPES.map((scope) =>
          this.http.get<Translation>(`${catalogFilePath(scope)}/${path}.json`),
        ),
      ).pipe(
        map((catalogs) =>
          catalogs.reduce<Translation>(
            (merged, catalog, index) => {
              const scope = BUNDLED_CATALOG_SCOPES[index];
              return mergeTranslations(
                merged,
                namespaceCatalog(scope, catalog),
              );
            },
            {},
          ),
        ),
      );
    }
    return this.http.get<Translation>(`i18n/${path}.json`);
  }
}

function catalogFilePath(scope: string): string {
  return CONSOLE_CATALOG_SCOPES.has(scope)
    ? `i18n/catalogs/${scope}`
    : `i18n/${scope}`;
}

function namespaceCatalog(scope: string, catalog: Translation): Translation {
  return CONSOLE_CATALOG_SCOPES.has(scope)
    ? catalog
    : ({ [scope === 'access-admin' ? 'accessAdmin' : scope]: catalog } as Translation);
}

function mergeTranslations(base: Translation, override: Translation): Translation {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = merged[key];
    if (isTranslationObject(current) && isTranslationObject(value)) {
      merged[key] = mergeTranslations(current, value);
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

function isTranslationObject(value: unknown): value is Translation {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
