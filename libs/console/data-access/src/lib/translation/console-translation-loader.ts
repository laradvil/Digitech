import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import type {
  PublishedTranslationCatalogOverride,
  TranslationCatalogScope,
} from '@lib/console-domain';
import {
  catchError,
  defer,
  forkJoin,
  from,
  map,
  Observable,
  of,
  switchMap,
} from 'rxjs';

import { TranslationCatalogRepo } from '../repos/translation-catalog.repo';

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
export class ConsoleTranslationLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);
  private readonly catalogRepo = inject(TranslationCatalogRepo);

  getTranslation(path: string) {
    return this.#loadBundles(path).pipe(
      switchMap((bundled) =>
        defer(() => from(this.catalogRepo.getPublishedOverrides())).pipe(
          catchError(() => of([])),
          map((entries) => this.#applyOverrides(bundled, entries, path)),
        ),
      ),
    );
  }

  #loadBundles(path: string): Observable<Translation> {
    if (!path.includes('/')) {
      return forkJoin(
        BUNDLED_CATALOG_SCOPES.map((scope) =>
          this.http.get<Translation>(`${catalogFilePath(scope)}/${path}.json`),
        ),
      ).pipe(
        map((catalogs) =>
          catalogs.reduce<Translation>((merged, catalog, index) => {
            const scope = BUNDLED_CATALOG_SCOPES[index];
            return mergeTranslations(merged, namespaceCatalog(scope, catalog));
          }, {}),
        ),
      );
    }
    return this.http.get<Translation>(`i18n/${path}.json`);
  }

  #applyOverrides(
    bundled: Translation,
    entries: readonly PublishedTranslationCatalogOverride[],
    path: string,
  ): Translation {
    const isRootCatalog = !path.includes('/');
    const locale = isRootCatalog ? path : path.slice(path.lastIndexOf('/') + 1);
    const requestedScope = isRootCatalog
      ? null
      : (path.slice(0, path.indexOf('/')) as TranslationCatalogScope);
    return entries
      .filter(
        (entry) =>
          entry.locale === locale &&
          (isRootCatalog || entry.scope === requestedScope),
      )
      .reduce<Translation>((merged, entry) => {
        const value = isRootCatalog
          ? namespaceCatalog(entry.scope, entry.published)
          : entry.published;
        return mergeTranslations(merged, value);
      }, bundled);
  }
}

export function catalogFilePath(scope: string): string {
  return CONSOLE_CATALOG_SCOPES.has(scope)
    ? `i18n/catalogs/${scope}`
    : `i18n/${scope}`;
}

export function namespaceCatalog(
  scope: string,
  catalog: Translation,
): Translation {
  return CONSOLE_CATALOG_SCOPES.has(scope)
    ? catalog
    : ({
        [scope === 'access-admin' ? 'accessAdmin' : scope]: catalog,
      } as Translation);
}

export function mergeTranslations(
  base: Translation,
  override: Translation,
): Translation {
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

export function isTranslationObject(value: unknown): value is Translation {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
