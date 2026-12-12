import { Service, inject } from '@angular/core';
import { TranslocoService, type Translation } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import type {
  PublishedTranslationCatalogOverride,
  TranslationCatalogData,
  WorkspaceId,
} from '@lib/console-domain';
import { firstValueFrom } from 'rxjs';

import { AuthRepo, TranslationCatalogRepo } from '../repos';
import { ConsoleTranslationLoader } from './console-translation-loader';

const WORKSPACE_SCOPES = [
  'users',
  'settings',
  'shell',
  'access-admin',
] as const;

const ROOT_SCOPES = new Set([
  'common',
  'orders',
  'products',
  'categories',
  'gallery',
  'users',
  'settings',
  'shell',
  'access-admin',
]);

const CONSOLE_SCOPES = new Set([
  'common',
  'orders',
  'products',
  'categories',
  'gallery',
]);

interface BundledCatalogSet {
  readonly root: Translation;
  readonly scopes: readonly Translation[];
}

/**
 * TODO: Can we just merge this with ConsoleTranslationLoader?
 */
@Service()
export class ConsoleTranslationCatalog {
  private readonly auth = inject(AuthRepo);
  private readonly catalogs = inject(TranslationCatalogRepo);
  private readonly bundled = inject(ConsoleTranslationLoader);
  private readonly transloco = inject(TranslocoService);
  private readonly i18n = inject(LocalizationService);
  private loadVersion = 0;
  private readonly bundledByLanguage = new Map<string, BundledCatalogSet>();

  async refresh(
    userId: string | null,
    workspaceId: WorkspaceId | null,
    language: string,
  ): Promise<void> {
    const version = ++this.loadVersion;
    const knownBundled = this.bundledByLanguage.get(language);
    if (knownBundled) this.applyCatalogSet(knownBundled, language);
    try {
      const [root, ...scopes] = await Promise.all([
        firstValueFrom(this.bundled.getTranslation(language)),
        ...WORKSPACE_SCOPES.map((scope) =>
          firstValueFrom(this.bundled.getTranslation(`${scope}/${language}`)),
        ),
      ]);
      let overrides: readonly PublishedTranslationCatalogOverride[] = [];
      if (userId) {
        try {
          overrides = await this.catalogs.getPublishedOverrides();
        } catch {
          overrides = [];
        }
      }
      if (
        version !== this.loadVersion ||
        this.auth.currentUser()?.id !== userId ||
        this.auth.activeWorkspaceId() !== workspaceId ||
        this.i18n.language() !== language
      ) {
        return;
      }
      const bundledSet = { root, scopes };
      this.bundledByLanguage.set(language, bundledSet);

      this.applyCatalogSet({ root, scopes }, language, overrides);
    } catch {
      // The known bundled set was restored before attempting the workspace read.
    }
  }

  private applyCatalogSet(
    catalogs: BundledCatalogSet,
    language: string,
    overrides: readonly PublishedTranslationCatalogOverride[] = [],
  ): void {
    const root = overrides
      .filter(
        (entry) => entry.locale === language && ROOT_SCOPES.has(entry.scope),
      )
      .reduce(
        (translation, entry) =>
          mergeTranslationTree(
            translation,
            namespaceCatalog(entry.scope, entry.published),
          ),
        catalogs.root,
      );
    this.transloco.setTranslation(root, language, { merge: false });
    WORKSPACE_SCOPES.forEach((scope, index) => {
      const bundledScope = catalogs.scopes[index];
      const merged = overrides
        .filter((entry) => entry.scope === scope && entry.locale === language)
        .reduce(
          (translation, entry) =>
            mergeTranslationTree(translation, entry.published),
          bundledScope,
        );
      this.transloco.setTranslation(merged, `${scope}/${language}`, {
        merge: true,
      });
    });
  }
}

function mergeTranslationTree(
  base: Translation,
  override: TranslationCatalogData | null,
): Translation {
  if (!override) return base;
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = merged[key];
    if (isTranslationTree(current) && isTranslationTree(value)) {
      merged[key] = mergeTranslationTree(current, value);
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

function isTranslationTree(value: unknown): value is Translation {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function namespaceCatalog(scope: string, catalog: Translation): Translation {
  return CONSOLE_SCOPES.has(scope)
    ? catalog
    : ({
        [scope === 'access-admin' ? 'accessAdmin' : scope]: catalog,
      } as Translation);
}
