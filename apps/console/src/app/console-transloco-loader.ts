import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { TranslationCatalogRepo } from '@lib/console-data-access';
import type {
  PublishedTranslationCatalogOverride,
  TranslationCatalogScope,
} from '@lib/console-domain';
import { catchError, defer, from, map, of, switchMap } from 'rxjs';

import { TranslocoHttpLoader } from '@lib/console-core';

const BUNDLED_CATALOG_SCOPES: readonly TranslationCatalogScope[] = [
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
];
const CONSOLE_CATALOG_SCOPES = new Set<TranslationCatalogScope>([
  'common',
  'orders',
  'reports',
  'products',
  'categories',
  'gallery',
]);

@Injectable({ providedIn: 'root' })
export class ConsoleTranslocoLoader implements TranslocoLoader {
  private readonly bundledLoader = inject(TranslocoHttpLoader);
  private readonly catalogRepo = inject(TranslationCatalogRepo);

  getTranslation(path: string) {
    return this.bundledLoader.getTranslation(path).pipe(
      switchMap((bundled) =>
        defer(() => from(this.catalogRepo.getPublishedOverrides())).pipe(
          catchError(() => of([])),
          map((entries) => this.applyOverrides(bundled, entries, path)),
        ),
      ),
    );
  }

  private applyOverrides(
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

function namespaceCatalog(
  scope: TranslationCatalogScope,
  catalog: Translation,
): Translation {
  return CONSOLE_CATALOG_SCOPES.has(scope)
    ? catalog
    : ({ [scope === 'access-admin' ? 'accessAdmin' : scope]: catalog } as Translation);
}
