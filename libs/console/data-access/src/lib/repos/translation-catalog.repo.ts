import type {
  TranslationCatalogDraftInput,
  TranslationCatalogHistoryEvent,
  TranslationCatalogHistoryQuery,
  TranslationCatalogData,
  TranslationCatalogOverride,
  PublishedTranslationCatalogOverride,
  TranslationCatalogScope,
  TranslationCatalogLocale,
} from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

/** Workspace-isolated translation catalog access for runtime and administration. */
export abstract class TranslationCatalogRepo {
  /** Returns the immutable bundled baseline used for editing and validation. */
  abstract getBundledDefaults(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogData>;

  /**
   * Returns only published overrides for the authenticated user's active
   * workspace. Runtime reads are available to active workspace users.
   */
  abstract getPublishedOverrides(
    opts?: RepoRequestOptions,
  ): Promise<readonly PublishedTranslationCatalogOverride[]>;

  /** Management reads require an active global ADMIN with translations:manage. */
  abstract getForManagement(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
    opts?: RepoRequestOptions,
  ): Promise<TranslationCatalogOverride | null>;

  /** Saves a draft and appends a DRAFT_SAVED history event. */
  abstract saveDraft(
    input: TranslationCatalogDraftInput,
  ): Promise<TranslationCatalogOverride>;

  /** Publishes the current draft and appends a PUBLISHED history event. */
  abstract publish(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogOverride>;

  /** Removes the workspace override, restoring bundled defaults, and audits the reset. */
  abstract resetToDefault(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<void>;

  /** Management history reads require an active global ADMIN with translations:manage. */
  abstract listHistory(
    query?: TranslationCatalogHistoryQuery,
    opts?: RepoRequestOptions,
  ): Promise<readonly TranslationCatalogHistoryEvent[]>;
}
