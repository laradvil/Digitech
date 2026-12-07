import { Injectable } from '@angular/core';
import { readLegacyGlobalPreferencesSnapshot } from '@lib/console-domain';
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

@Injectable()
export class MockUserPreferencesRepo
  extends MockBase
  implements UserPreferencesRepo
{
  getForCurrentUser(
    opts?: RepoRequestOptions,
  ): Promise<UserPreferences | null> {
    return this.respondInPromise(() => {
      if (!this.actor) return null;
      const actor = this.db.storeContext.requireUser(this.actor);
      return ObjectUtil.copy(this.ensurePreferencesForUser(actor.id));
    }, opts?.signal);
  }

  getByUserId(userId: Id, opts?: RepoRequestOptions): Promise<UserPreferences> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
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
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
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
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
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
    if (existing) return existing;

    const migrated = readLegacyGlobalPreferencesSnapshot(
      this.safeLocalStorage(),
      userId,
      this.db.storeContext.now(),
    );
    this.upsertPreferences(migrated);
    return migrated;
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
  }

  private safeLocalStorage(): Storage | null {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
