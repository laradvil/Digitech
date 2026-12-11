import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  TranslationCatalogRepo,
  parseOrThrowRepoError,
  RepoError,
} from '@lib/console-data-access';
import {
  TranslationCatalogData,
  TranslationCatalogDataSchema,
  TranslationCatalogDraftInput,
  TranslationCatalogDraftInputSchema,
  TranslationCatalogHistoryEvent,
  TranslationCatalogHistoryEventSchema,
  TranslationCatalogHistoryQuery,
  TranslationCatalogHistoryQuerySchema,
  TranslationCatalogLocale,
  TranslationCatalogLocaleSchema,
  TranslationCatalogOverride,
  TranslationCatalogOverrideSchema,
  TranslationCatalogScope,
  TranslationCatalogScopeSchema,
  PublishedTranslationCatalogOverride,
  User,
  WorkspaceId,
  validateTranslationCatalogPlaceholders,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';
import { firstValueFrom } from 'rxjs';

import { MockBaseRepo } from './mock-base.repo';

const STORAGE_KEY = 'console.translationCatalogs.v1';
const SECONDARY_WORKSPACE_TRANSLATION = TranslationCatalogOverrideSchema.parse({
  id: 'trans-harbor-shell-en',
  workspaceId: 'ws-harbor',
  scope: 'shell',
  locale: 'en',
  draft: null,
  published: { nav: { orders: 'Harbor Orders' } },
  revision: 1,
  updatedAt: '2026-01-20T00:00:00Z',
  updatedBy: 'u-admin',
  publishedAt: '2026-01-20T00:00:00Z',
  publishedBy: 'u-admin',
});

interface TranslationCatalogState {
  readonly overrides: TranslationCatalogOverride[];
  readonly history: TranslationCatalogHistoryEvent[];
}

@Injectable()
export class MockTranslationCatalogRepo
  extends MockBaseRepo
  implements TranslationCatalogRepo
{
  private readonly http = inject(HttpClient);

  getPublishedOverrides(): Promise<
    readonly PublishedTranslationCatalogOverride[]
  > {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      const actor = this.requireCapturedActor(actorId);
      const workspaceId = this.db.storeContext.resolveActorWorkspaceId(actor);
      return this.readState()
        .overrides.filter(
          (entry) =>
            entry.workspaceId === workspaceId && entry.published !== null,
        )
        .map((entry) =>
          ObjectUtil.copy({
            id: entry.id,
            workspaceId: entry.workspaceId,
            scope: entry.scope,
            locale: entry.locale,
            published: entry.published!,
            revision: entry.revision,
            updatedAt: entry.updatedAt,
            updatedBy: entry.updatedBy,
            publishedAt: entry.publishedAt,
            publishedBy: entry.publishedBy,
          }),
        );
    });
  }

  getBundledDefaults(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogData> {
    return this.loadBundledCatalog(
      parseOrThrowRepoError(TranslationCatalogScopeSchema, scope),
      parseOrThrowRepoError(TranslationCatalogLocaleSchema, locale),
    );
  }

  getForManagement(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogOverride | null> {
    const actorId = this.actor?.id ?? null;
    const validatedScope = parseOrThrowRepoError(
      TranslationCatalogScopeSchema,
      scope,
    );
    const validatedLocale = parseOrThrowRepoError(
      TranslationCatalogLocaleSchema,
      locale,
    );
    return this.respondInPromise(() => {
      const { workspaceId } = this.requireCatalogAdmin(actorId);
      const entry = this.readState().overrides.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.scope === validatedScope &&
          item.locale === validatedLocale,
      );
      return entry ? ObjectUtil.copy(entry) : null;
    });
  }

  async saveDraft(
    input: TranslationCatalogDraftInput,
  ): Promise<TranslationCatalogOverride> {
    const actorId = this.actor?.id ?? null;
    const validated = parseOrThrowRepoError(
      TranslationCatalogDraftInputSchema,
      input,
    );
    const bundled = await this.loadBundledCatalog(
      validated.scope,
      validated.locale,
    );
    this.assertCatalogMatchesBundle(bundled, validated.values);

    return this.respondInPromise(() => {
      const { actor, workspaceId } = this.requireCatalogAdmin(actorId);
      const state = this.readState();
      const current = state.overrides.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.scope === validated.scope &&
          item.locale === validated.locale,
      );
      const revision = this.nextRevision(
        state,
        workspaceId,
        validated.scope,
        validated.locale,
        current,
      );
      const now = this.db.storeContext.now();
      const next = TranslationCatalogOverrideSchema.parse({
        id: current?.id ?? this.newId('translation'),
        workspaceId,
        scope: validated.scope,
        locale: validated.locale,
        draft: validated.values,
        published: current?.published ?? null,
        revision,
        updatedAt: now,
        updatedBy: actor.id,
        publishedAt: current?.publishedAt ?? null,
        publishedBy: current?.publishedBy ?? null,
      });
      const event = this.historyEvent(
        workspaceId,
        actor.id,
        validated.scope,
        validated.locale,
        revision,
        'DRAFT_SAVED',
        current?.draft ?? null,
        validated.values,
      );
      this.writeState({
        overrides: this.replaceOverride(state.overrides, next),
        history: [...state.history, event],
      });
      return ObjectUtil.copy(next);
    });
  }

  async publish(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogOverride> {
    const actorId = this.actor?.id ?? null;
    const validatedScope = parseOrThrowRepoError(
      TranslationCatalogScopeSchema,
      scope,
    );
    const validatedLocale = parseOrThrowRepoError(
      TranslationCatalogLocaleSchema,
      locale,
    );
    const bundled = await this.loadBundledCatalog(
      validatedScope,
      validatedLocale,
    );
    return this.respondInPromise(() => {
      const { actor, workspaceId } = this.requireCatalogAdmin(actorId);
      const state = this.readState();
      const current = state.overrides.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.scope === validatedScope &&
          item.locale === validatedLocale,
      );
      if (!current?.draft) {
        throw new RepoError(
          'NOT_FOUND',
          'Save a valid draft before publishing this catalog.',
        );
      }
      this.assertCatalogMatchesBundle(bundled, current.draft);
      const revision = this.nextRevision(
        state,
        workspaceId,
        validatedScope,
        validatedLocale,
        current,
      );
      const now = this.db.storeContext.now();
      const next = TranslationCatalogOverrideSchema.parse({
        ...current,
        draft: null,
        published: current.draft,
        revision,
        updatedAt: now,
        updatedBy: actor.id,
        publishedAt: now,
        publishedBy: actor.id,
      });
      const event = this.historyEvent(
        workspaceId,
        actor.id,
        validatedScope,
        validatedLocale,
        revision,
        'PUBLISHED',
        current.published,
        current.draft,
      );
      this.writeState({
        overrides: this.replaceOverride(state.overrides, next),
        history: [...state.history, event],
      });
      return ObjectUtil.copy(next);
    });
  }

  resetToDefault(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<void> {
    const actorId = this.actor?.id ?? null;
    const validatedScope = parseOrThrowRepoError(
      TranslationCatalogScopeSchema,
      scope,
    );
    const validatedLocale = parseOrThrowRepoError(
      TranslationCatalogLocaleSchema,
      locale,
    );
    return this.respondInPromise(() => {
      const { actor, workspaceId } = this.requireCatalogAdmin(actorId);
      const state = this.readState();
      const current = state.overrides.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.scope === validatedScope &&
          item.locale === validatedLocale,
      );
      const revision = this.nextRevision(
        state,
        workspaceId,
        validatedScope,
        validatedLocale,
        current,
      );
      const event = this.historyEvent(
        workspaceId,
        actor.id,
        validatedScope,
        validatedLocale,
        revision,
        'RESET_TO_DEFAULT',
        current ? { draft: current.draft, published: current.published } : null,
        null,
      );
      this.writeState({
        overrides: state.overrides.filter(
          (item) =>
            !(
              item.workspaceId === workspaceId &&
              item.scope === validatedScope &&
              item.locale === validatedLocale
            ),
        ),
        history: [...state.history, event],
      });
    });
  }

  listHistory(
    query: TranslationCatalogHistoryQuery = {},
  ): Promise<readonly TranslationCatalogHistoryEvent[]> {
    const actorId = this.actor?.id ?? null;
    const validatedQuery = parseOrThrowRepoError(
      TranslationCatalogHistoryQuerySchema,
      query,
    );
    return this.respondInPromise(() => {
      const { workspaceId } = this.requireCatalogAdmin(actorId);
      return ObjectUtil.copy(
        this.readState().history.filter(
          (event) =>
            event.workspaceId === workspaceId &&
            (!validatedQuery.scope || event.scope === validatedQuery.scope) &&
            (!validatedQuery.locale ||
              event.locale === validatedQuery.locale) &&
            (!validatedQuery.action || event.action === validatedQuery.action),
        ),
      );
    });
  }

  private requireCatalogAdmin(actorId: string | null): {
    actor: User;
    workspaceId: WorkspaceId;
  } {
    const actor = this.requireCapturedActor(actorId);
    const workspaceId = this.db.storeContext.resolveActorWorkspaceId(actor);
    if (
      actor.role !== 'ADMIN' ||
      !this.db.hasPermission(actor, 'translations:manage', workspaceId)
    ) {
      throw new RepoError(
        'FORBIDDEN',
        'Translation catalog management is restricted to authorized ADMIN accounts.',
      );
    }
    return { actor, workspaceId };
  }

  private requireCapturedActor(actorId: string | null) {
    if (!actorId || this.actor?.id !== actorId) {
      throw new RepoError(
        'UNAUTHENTICATED',
        'The signed-in user changed before the translation request completed.',
      );
    }
    return this.db.storeContext.requireUser(this.db.getUser(actorId));
  }

  private async loadBundledCatalog(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
  ): Promise<TranslationCatalogData> {
    const path = [
      'common',
      'orders',
      'products',
      'categories',
      'gallery',
    ].includes(scope)
      ? `catalogs/${scope}`
      : scope;
    const response = await firstValueFrom(
      this.http.get<unknown>(`i18n/${path}/${locale}.json`),
    );
    return parseOrThrowRepoError(TranslationCatalogDataSchema, response);
  }

  private assertCatalogMatchesBundle(
    bundled: TranslationCatalogData,
    values: TranslationCatalogData,
  ): void {
    const issues = validateTranslationCatalogPlaceholders(bundled, values);
    if (issues.length > 0) {
      throw new RepoError(
        'VALIDATION',
        `Translation catalog validation failed: ${issues
          .map(({ path, code }) => `${path} (${code})`)
          .join(', ')}`,
      );
    }
  }

  private historyEvent(
    workspaceId: string,
    actorId: string,
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
    revision: number,
    action: TranslationCatalogHistoryEvent['action'],
    before: unknown,
    after: unknown,
  ): TranslationCatalogHistoryEvent {
    return TranslationCatalogHistoryEventSchema.parse({
      id: this.newId('translation-history'),
      workspaceId,
      scope,
      locale,
      actorId,
      action,
      revision,
      changedKeys: this.changedPaths(before, after),
      summary: `${action.replaceAll('_', ' ').toLowerCase()} ${scope}/${locale}`,
      timestamp: this.db.storeContext.now(),
    });
  }

  private changedPaths(before: unknown, after: unknown): string[] {
    const flatten = (value: unknown, prefix = ''): Map<string, string> => {
      const output = new Map<string, string>();
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [key, child] of Object.entries(value)) {
          const nested = flatten(child, prefix ? `${prefix}.${key}` : key);
          for (const [path, text] of nested) output.set(path, text);
        }
      } else if (prefix) {
        output.set(prefix, JSON.stringify(value));
      }
      return output;
    };
    const oldValues = flatten(before);
    const newValues = flatten(after);
    const paths = new Set([...oldValues.keys(), ...newValues.keys()]);
    return [...paths].filter(
      (path) => oldValues.get(path) !== newValues.get(path),
    );
  }

  private nextRevision(
    state: TranslationCatalogState,
    workspaceId: string,
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
    current?: TranslationCatalogOverride,
  ): number {
    const latest = state.history
      .filter(
        (event) =>
          event.workspaceId === workspaceId &&
          event.scope === scope &&
          event.locale === locale,
      )
      .reduce((max, event) => Math.max(max, event.revision), 0);
    return Math.max(current?.revision ?? 0, latest) + 1;
  }

  private newId(prefix: string): string {
    try {
      return `${prefix}-${globalThis.crypto.randomUUID()}`;
    } catch {
      return `${prefix}-${Date.now()}-${this.db.storeContext.nextId(prefix)}`;
    }
  }

  private replaceOverride(
    overrides: readonly TranslationCatalogOverride[],
    next: TranslationCatalogOverride,
  ): TranslationCatalogOverride[] {
    const exists = overrides.some(
      (item) =>
        item.workspaceId === next.workspaceId &&
        item.scope === next.scope &&
        item.locale === next.locale,
    );
    return exists
      ? overrides.map((item) =>
          item.workspaceId === next.workspaceId &&
          item.scope === next.scope &&
          item.locale === next.locale
            ? next
            : item,
        )
      : [...overrides, next];
  }

  private readState(): TranslationCatalogState {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) {
        return { overrides: [SECONDARY_WORKSPACE_TRANSLATION], history: [] };
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return { overrides: [], history: [] };
      }
      const value = parsed as Record<string, unknown>;
      const overrides = TranslationCatalogOverrideSchema.array().parse(
        value['overrides'] ?? [],
      );
      const history = TranslationCatalogHistoryEventSchema.array().parse(
        value['history'] ?? [],
      );
      const hasHarborReset = history.some(
        (event) =>
          event.workspaceId === SECONDARY_WORKSPACE_TRANSLATION.workspaceId &&
          event.scope === SECONDARY_WORKSPACE_TRANSLATION.scope &&
          event.locale === SECONDARY_WORKSPACE_TRANSLATION.locale &&
          event.action === 'RESET_TO_DEFAULT',
      );
      if (
        !hasHarborReset &&
        !overrides.some(
          (entry) =>
            entry.workspaceId === SECONDARY_WORKSPACE_TRANSLATION.workspaceId &&
            entry.scope === SECONDARY_WORKSPACE_TRANSLATION.scope &&
            entry.locale === SECONDARY_WORKSPACE_TRANSLATION.locale,
        )
      ) {
        overrides.push(SECONDARY_WORKSPACE_TRANSLATION);
      }
      return { overrides, history };
    } catch {
      return { overrides: [], history: [] };
    }
  }

  private writeState(state: TranslationCatalogState): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      throw new RepoError(
        'UNKNOWN',
        'Translation catalog changes could not be persisted in this browser.',
      );
    }
  }
}
