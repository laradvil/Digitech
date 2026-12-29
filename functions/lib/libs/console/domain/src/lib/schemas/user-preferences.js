"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GUEST_LOCKSCREEN_DEFAULTS = exports.UserPreferencesPatchSchema = exports.UserPreferencesSchema = exports.WidgetPreferencesSchema = exports.UiUxPreferencesSchema = exports.GeneralPreferencesSchema = exports.UserAccentHexColorSchema = exports.UserWidgetIdSchema = exports.UserRouteTransitionPresetSchema = exports.UserCurrencySchema = exports.UserLanguageSchema = exports.UserThemeSeedRoleSchema = exports.UserAccentPresetIdSchema = exports.UserLayoutDensitySchema = exports.UserThemeModeSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
exports.UserThemeModeSchema = zod_1.z.enum(['light', 'dark', 'system']);
exports.UserLayoutDensitySchema = zod_1.z.enum(['loose', 'compact']);
exports.UserAccentPresetIdSchema = zod_1.z.enum([
    'default',
    'netrunner',
    'samurai',
    'emerald',
]);
exports.UserThemeSeedRoleSchema = zod_1.z.enum([
    'primary',
    'kaya',
    'sange',
    'yasha',
    'radiance',
    'dagon',
]);
exports.UserLanguageSchema = zod_1.z.enum(['en', 'id']);
exports.UserCurrencySchema = zod_1.z.enum(['IDR', 'USD']);
exports.UserRouteTransitionPresetSchema = zod_1.z.enum([
    'cyber-slide',
    'matrix-fade',
    'holo-zoom',
]);
exports.UserWidgetIdSchema = zod_1.z.enum(['active-orders', 'shift-summary']);
exports.UserAccentHexColorSchema = zod_1.z
    .string()
    .regex(/^#[\da-f]{6}$/i, 'Accent color must be a six-digit hex color.');
exports.GeneralPreferencesSchema = zod_1.z.object({
    language: exports.UserLanguageSchema.default('en'),
    currency: exports.UserCurrencySchema.default('IDR'),
    inactivityTimeoutMinutes: zod_1.z.int().min(1).max(120).default(15),
});
exports.UiUxPreferencesSchema = zod_1.z.object({
    themeMode: exports.UserThemeModeSchema.default('system'),
    density: exports.UserLayoutDensitySchema.default('loose'),
    accentPreset: exports.UserAccentPresetIdSchema.default('default'),
    customAccents: zod_1.z
        .partialRecord(exports.UserThemeSeedRoleSchema, exports.UserAccentHexColorSchema)
        .default({}),
    routeTransitionsEnabled: zod_1.z.boolean().default(true),
    routeTransitionPreset: exports.UserRouteTransitionPresetSchema.default('cyber-slide'),
    smoothScrollEnabled: zod_1.z.boolean().default(true),
    glassViewEnabled: zod_1.z.boolean().default(true),
});
exports.WidgetPreferencesSchema = zod_1.z.object({
    showGrid: zod_1.z.boolean().default(true),
    showGlobe: zod_1.z.boolean().default(true),
    enabledWidgets: zod_1.z
        .array(exports.UserWidgetIdSchema)
        .refine((items) => new Set(items).size === items.length, {
        message: 'Enabled widgets must be unique.',
    })
        .default(['active-orders', 'shift-summary']),
});
exports.UserPreferencesSchema = zod_1.z.object({
    userId: id_1.IdSchema,
    general: exports.GeneralPreferencesSchema,
    uiUx: exports.UiUxPreferencesSchema,
    widgets: exports.WidgetPreferencesSchema,
    updatedAt: date_1.ISODateSchema,
});
exports.UserPreferencesPatchSchema = zod_1.z
    .object({
    general: exports.GeneralPreferencesSchema.partial().optional(),
    uiUx: exports.UiUxPreferencesSchema.partial().optional(),
    widgets: exports.WidgetPreferencesSchema.partial().optional(),
})
    .refine((patch) => patch.general !== undefined ||
    patch.uiUx !== undefined ||
    patch.widgets !== undefined, {
    message: 'At least one preference category patch must be provided.',
});
/** Fixed safe defaults used on /lock when signed out (never leaks user data). */
exports.GUEST_LOCKSCREEN_DEFAULTS = {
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
        enabledWidgets: [],
    },
};
//# sourceMappingURL=user-preferences.js.map