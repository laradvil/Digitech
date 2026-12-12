import { ThemeService } from '@lib/console-core';
import type { AuthRepo } from '@lib/console-data-access';
import {
  UserPreferencesSchema,
  UserThemeModeSchema,
} from '@lib/console-domain';
import { z } from 'zod';

const PREFERENCES_STORAGE_KEY = 'console.userPreferences.v1';
const PreferenceCacheMapSchema = z.record(z.string(), z.unknown());

function readCachedPreferences(): Record<
  string,
  z.infer<typeof UserPreferencesSchema>
> {
  try {
    const raw = globalThis.localStorage?.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = PreferenceCacheMapSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};

    const preferences: Record<
      string,
      z.infer<typeof UserPreferencesSchema>
    > = {};
    for (const [userId, value] of Object.entries(parsed.data)) {
      const preference = UserPreferencesSchema.safeParse(value);
      if (preference.success && preference.data.userId === userId) {
        preferences[userId] = preference.data;
      }
    }
    return preferences;
  } catch {
    return {};
  }
}

/** Applies the most relevant cached visual preferences before the route paints. */
export function applyCachedAppearance(
  auth: AuthRepo,
  theme: ThemeService,
): void {
  const preferences = readCachedPreferences();
  const activeUserId = auth.currentUser()?.id;
  const activeUserPreferences = activeUserId
    ? preferences[activeUserId]
    : undefined;
  const latestPreferences = Object.values(preferences).sort(
    (left, right) =>
      Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
  )[0];
  const cached = activeUserId
    ? activeUserPreferences
    : latestPreferences;

  if (cached) {
    theme.setMode(cached.uiUx.themeMode);
    theme.setDensity(cached.uiUx.density);
    theme.resetAccents();
    theme.setAccentPreset(cached.uiUx.accentPreset);
    for (const role of [
      'primary',
      'kaya',
      'sange',
      'yasha',
      'radiance',
      'dagon',
    ] as const) {
      const color = cached.uiUx.customAccents[role];
      if (color) theme.setCustomAccent(role, color);
    }
    return;
  }

  try {
    const legacyMode = UserThemeModeSchema.safeParse(
      globalThis.localStorage?.getItem('theme-mode'),
    );
    if (legacyMode.success) theme.setMode(legacyMode.data);
  } catch {
    // The system preference remains the fallback when storage is unavailable.
  }
}
