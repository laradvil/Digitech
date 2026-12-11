import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';

export const UserThemeModeSchema = z.enum(['light', 'dark', 'system']);
export type UserThemeMode = z.infer<typeof UserThemeModeSchema>;

export const UserLayoutDensitySchema = z.enum(['loose', 'compact']);
export type UserLayoutDensity = z.infer<typeof UserLayoutDensitySchema>;

export const UserAccentPresetIdSchema = z.enum([
  'default',
  'netrunner',
  'samurai',
  'emerald',
]);
export type UserAccentPresetId = z.infer<typeof UserAccentPresetIdSchema>;

export const UserThemeSeedRoleSchema = z.enum([
  'primary',
  'kaya',
  'sange',
  'yasha',
  'radiance',
  'dagon',
]);
export type UserThemeSeedRole = z.infer<typeof UserThemeSeedRoleSchema>;

export const UserLanguageSchema = z.enum(['en', 'id']);
export type UserLanguage = z.infer<typeof UserLanguageSchema>;

export const UserCurrencySchema = z.enum(['IDR', 'USD']);
export type UserCurrency = z.infer<typeof UserCurrencySchema>;

export const UserRouteTransitionPresetSchema = z.enum([
  'cyber-slide',
  'matrix-fade',
  'holo-zoom',
]);
export type UserRouteTransitionPreset = z.infer<
  typeof UserRouteTransitionPresetSchema
>;

export const UserWidgetIdSchema = z.enum(['active-orders', 'shift-summary']);
export type UserWidgetId = z.infer<typeof UserWidgetIdSchema>;

export const UserAccentHexColorSchema = z
  .string()
  .regex(/^#[\da-f]{6}$/i, 'Accent color must be a six-digit hex color.');

export const GeneralPreferencesSchema = z.object({
  language: UserLanguageSchema.default('en'),
  currency: UserCurrencySchema.default('IDR'),
  inactivityTimeoutMinutes: z.int().min(1).max(120).default(15),
});

export type GeneralPreferences = z.infer<typeof GeneralPreferencesSchema>;

export const UiUxPreferencesSchema = z.object({
  themeMode: UserThemeModeSchema.default('system'),
  density: UserLayoutDensitySchema.default('loose'),
  accentPreset: UserAccentPresetIdSchema.default('default'),
  customAccents: z
    .partialRecord(UserThemeSeedRoleSchema, UserAccentHexColorSchema)
    .default({}),
  routeTransitionsEnabled: z.boolean().default(true),
  routeTransitionPreset: UserRouteTransitionPresetSchema.default('cyber-slide'),
  smoothScrollEnabled: z.boolean().default(true),
  glassViewEnabled: z.boolean().default(true),
});

export type UiUxPreferences = z.infer<typeof UiUxPreferencesSchema>;

export const WidgetPreferencesSchema = z.object({
  showGrid: z.boolean().default(true),
  showGlobe: z.boolean().default(true),
  enabledWidgets: z
    .array(UserWidgetIdSchema)
    .refine((items) => new Set(items).size === items.length, {
      message: 'Enabled widgets must be unique.',
    })
    .default(['active-orders', 'shift-summary']),
});

export type WidgetPreferences = z.infer<typeof WidgetPreferencesSchema>;

export const UserPreferencesSchema = z.object({
  userId: IdSchema,
  general: GeneralPreferencesSchema,
  uiUx: UiUxPreferencesSchema,
  widgets: WidgetPreferencesSchema,
  updatedAt: ISODateSchema,
});

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const UserPreferencesPatchSchema = z
  .object({
    general: GeneralPreferencesSchema.partial().optional(),
    uiUx: UiUxPreferencesSchema.partial().optional(),
    widgets: WidgetPreferencesSchema.partial().optional(),
  })
  .refine(
    (patch) =>
      patch.general !== undefined ||
      patch.uiUx !== undefined ||
      patch.widgets !== undefined,
    {
      message: 'At least one preference category patch must be provided.',
    },
  );

export type UserPreferencesPatch = z.input<typeof UserPreferencesPatchSchema>;

/** Fixed safe defaults used on /lock when signed out (never leaks user data). */
export const GUEST_LOCKSCREEN_DEFAULTS = {
  general: {
    language: 'en',
    currency: 'IDR',
    inactivityTimeoutMinutes: 15,
  },
  uiUx: {
    themeMode: 'dark',
    density: 'loose',
    accentPreset: 'default',
    customAccents: {},
    routeTransitionsEnabled: true,
    routeTransitionPreset: 'cyber-slide',
    smoothScrollEnabled: true,
    glassViewEnabled: true,
  },
  widgets: {
    showGrid: true,
    showGlobe: true,
    enabledWidgets: [] as UserWidgetId[],
  },
} as const satisfies Omit<UserPreferences, 'userId' | 'updatedAt'>;
