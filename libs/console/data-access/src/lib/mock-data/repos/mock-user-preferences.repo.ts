import { Injectable } from '@angular/core';
import {
  LEGACY_GLOBAL_SETTINGS_KEYS,
  readLegacyGlobalPreferencesSnapshot,
} from '@lib/console-domain';
import {
  parseOrThrow,
  RepoRequestOptions,
  RepositoryError,
} from '@lib/shared-data-access';
import {
  GUEST_LOCKSCREEN_DEFAULTS,
  Id,
  UserPreferences,
  UserPreferencesPatch,
  UserPreferencesPatchSchema,
  UserPreferencesSchema,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { UserPreferencesRepo } from '../../repos/user-preferences.repo';
import { MockBase } from '../mock-base';

const PREFERENCES_STORAGE_KEY = 'console.userPreferences.v1';

@Injectable()
export class MockUserPreferencesRepo
  extends MockBase
  implements UserPreferencesRepo
{
  private legacySettingsCleared = false;

  getForCurrentUser(
    opts?: RepoRequestOptions,
  ): Promise<UserPreferences | null> {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      if (!actorId) return null;
      const actor = this.requireCapturedActor(actorId);
      return ObjectUtil.copy(this.ensurePreferencesForUser(actor.id));
    }, opts?.signal);
  }

  getByUserId(userId: Id, opts?: RepoRequestOptions): Promise<UserPreferences> {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      const actor = this.requireCapturedActor(actorId);
      if (actor.id !== userId) {
        throw new RepositoryError(
          'FORBIDDEN',
          'Personal settings belong strictly to the signed-in user.',
        );
      }
      return ObjectUtil.copy(this.ensurePreferencesForUser(userId));
    }, opts?.signal);
  }

  saveForCurrentUser(patch: UserPreferencesPatch): Promise<UserPreferences> {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      const actor = this.requireCapturedActor(actorId);
      const validated = parseOrThrow(UserPreferencesPatchSchema, patch);
      const current = this.ensurePreferencesForUser(actor.id);
      const next = UserPreferencesSchema.parse({
        userId: actor.id,
        general: {
          ...current.general,
          ...validated.general,
        },
        uiUx: {
          ...current.uiUx,
          ...validated.uiUx,
        },
        widgets: {
          ...current.widgets,
          ...validated.widgets,
        },
        updatedAt: this.db.storeContext.now(),
      });
      this.upsertPreferences(next);
      return ObjectUtil.copy(next);
    });
  }

  resetForCurrentUser(): Promise<UserPreferences> {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      const actor = this.requireCapturedActor(actorId);
      const reset = UserPreferencesSchema.parse({
        userId: actor.id,
        general: { ...GUEST_LOCKSCREEN_DEFAULTS.general },
        uiUx: {
          ...GUEST_LOCKSCREEN_DEFAULTS.uiUx,
          themeMode: 'system',
        },
        widgets: {
          showGrid: true,
          showGlobe: true,
          enabledWidgets: ['active-orders', 'shift-summary'],
        },
        updatedAt: this.db.storeContext.now(),
      });
      this.upsertPreferences(reset);
      return ObjectUtil.copy(reset);
    });
  }

  private ensurePreferencesForUser(userId: Id): UserPreferences {
    const existing = this.db.userPreferences.find((p) => p.userId === userId);
    if (existing) {
      const normalized = UserPreferencesSchema.parse(existing);
      if (existing.uiUx.glassViewEnabled !== normalized.uiUx.glassViewEnabled) {
        this.upsertPreferences(normalized);
      }
      this.clearLegacyGlobalPreferences();
      return normalized;
    }

    const persisted = this.readPersistedPreferences(userId);
    if (persisted) {
      this.upsertPreferences(persisted);
      this.clearLegacyGlobalPreferences();
      return persisted;
    }

    const migrated = readLegacyGlobalPreferencesSnapshot(
      this.safeLocalStorage(),
      userId,
      this.db.storeContext.now(),
    );
    this.upsertPreferences(migrated);
    if (this.readPersistedPreferences(userId)) {
      this.clearLegacyGlobalPreferences();
    }
    return migrated;
  }

  private readPersistedPreferences(userId: Id): UserPreferences | null {
    const storage = this.safeLocalStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
      if (!raw) return null;
      const data: unknown = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      const parsed = UserPreferencesSchema.safeParse(
        (data as Record<string, unknown>)[userId],
      );
      return parsed.success && parsed.data.userId === userId
        ? parsed.data
        : null;
    } catch {
      return null;
    }
  }

  private requireCapturedActor(actorId: Id | null) {
    if (!actorId || this.actor?.id !== actorId) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        'The signed-in user changed before the preference request completed.',
      );
    }
    return this.db.storeContext.requireUser(this.db.getUser(actorId));
  }

  private upsertPreferences(entry: UserPreferences): void {
    const exists = this.db.userPreferences.some(
      (p) => p.userId === entry.userId,
    );
    this.db.userPreferences = exists
      ? this.db.userPreferences.map((p) =>
          p.userId === entry.userId ? entry : p,
        )
      : [...this.db.userPreferences, entry];
    this.db.storeContext.persist();
    this.persistPreferenceSnapshot(entry);
  }

  private persistPreferenceSnapshot(entry: UserPreferences): void {
    const storage = this.safeLocalStorage();
    if (!storage) return;
    try {
      const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
      let snapshots: Record<string, UserPreferences> = {};
      if (raw) {
        try {
          const data: unknown = JSON.parse(raw);
          if (data && typeof data === 'object') {
            snapshots = data as Record<string, UserPreferences>;
          }
        } catch {
          snapshots = {};
        }
      }
      snapshots[entry.userId] = entry;
      storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(snapshots));
    } catch {
      // Keep active preferences in memory if storage is unavailable.
    }
  }

  private clearLegacyGlobalPreferences(): void {
    if (this.legacySettingsCleared) return;
    const storage = this.safeLocalStorage();
    if (!storage) return;
    for (const key of Object.values(LEGACY_GLOBAL_SETTINGS_KEYS)) {
      try {
        storage.removeItem(key);
      } catch {
        // Preserve the migrated snapshot if a browser blocks key removal.
        return;
      }
    }
    this.legacySettingsCleared = true;
  }

  private safeLocalStorage(): Storage | null {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
