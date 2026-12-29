"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LEGACY_GLOBAL_SETTINGS_KEYS = void 0;
exports.createDefaultWorkspaceSeed = createDefaultWorkspaceSeed;
exports.createBuiltInRolesAndGrantsSeed = createBuiltInRolesAndGrantsSeed;
exports.createUserRoleAssignmentSeed = createUserRoleAssignmentSeed;
exports.bindRecordsToWorkspace = bindRecordsToWorkspace;
exports.readLegacyGlobalPreferencesSnapshot = readLegacyGlobalPreferencesSnapshot;
const schemas_1 = require("./schemas");
/** Legacy global localStorage keys migrated into per-user UserPreferences in Phase 10D/10H. */
exports.LEGACY_GLOBAL_SETTINGS_KEYS = {
    themeMode: 'theme-mode',
    density: 'posisu.density',
    accentPreset: 'posisu.accent-preset',
    customAccents: 'posisu.custom-accents',
    language: 'posisu.language',
    currency: 'posisu.currency',
    inactivityTimeoutMinutes: 'console.inactivityTimeoutMinutes',
    smoothScrollEnabled: 'console.uiux.smoothScroll',
    showQueue: 'console.lockscreen.showQueue',
    showShiftSummary: 'console.lockscreen.showShiftSummary',
    showGrid: 'console.lockscreen.showGrid',
    showGlobe: 'console.lockscreen.showGlobe',
};
const BUILT_IN_ROLE_NAMES = {
    ADMIN: 'Global Administrator',
    OWNER: 'Workspace Owner',
    CASHIER: 'Cashier',
};
const BUILT_IN_ROLE_DESCRIPTIONS = {
    ADMIN: 'Global cross-workspace administrator with catalog, access, and translation control.',
    OWNER: 'Workspace owner with read-only order analytics, catalog, user, and custom-role management.',
    CASHIER: 'Workspace cashier scoped to Today and assigned order operations.',
};
function createDefaultWorkspaceSeed(now) {
    return schemas_1.WorkspaceSchema.parse({
        id: schemas_1.DEFAULT_WORKSPACE_ID,
        name: 'Default Workspace',
        slug: 'default',
        status: 'READY',
        createdAt: now,
        updatedAt: now,
    });
}
function createBuiltInRolesAndGrantsSeed(workspaceId, now) {
    const roles = [];
    const grants = [];
    for (const builtInRole of ['ADMIN', 'OWNER', 'CASHIER']) {
        const scopedWorkspaceId = builtInRole === 'ADMIN' ? null : workspaceId;
        const roleId = (0, schemas_1.builtInRoleId)(builtInRole, scopedWorkspaceId);
        roles.push(schemas_1.AccessRoleSchema.parse({
            id: roleId,
            workspaceId: scopedWorkspaceId,
            name: BUILT_IN_ROLE_NAMES[builtInRole],
            description: BUILT_IN_ROLE_DESCRIPTIONS[builtInRole],
            builtInRole,
            isLocked: true,
            archivedAt: null,
            createdAt: now,
            updatedAt: now,
        }));
        for (const permission of schemas_1.BUILT_IN_ROLE_PERMISSIONS[builtInRole]) {
            const spec = schemas_1.ACCESS_PERMISSION_SPECS[permission];
            grants.push(schemas_1.AccessGrantSchema.parse({
                id: `${roleId}:${permission}`,
                workspaceId: scopedWorkspaceId,
                roleId,
                permission,
                resource: spec.resource,
                action: spec.action,
                effect: 'ALLOW',
                createdAt: now,
            }));
        }
    }
    return { roles, grants };
}
function createUserRoleAssignmentSeed(user, assignedByUserId, now) {
    const scopedWorkspaceId = user.role === 'ADMIN' ? null : user.workspaceId;
    return schemas_1.UserRoleAssignmentSchema.parse({
        id: `ura-${user.id}`,
        workspaceId: scopedWorkspaceId,
        userId: user.id,
        roleId: (0, schemas_1.builtInRoleId)(user.role, scopedWorkspaceId),
        assignedByUserId,
        assignedAt: user.createdAt ?? now,
        updatedAt: now,
    });
}
function bindRecordsToWorkspace(records, workspaceId = schemas_1.DEFAULT_WORKSPACE_ID) {
    return records.map((record) => ({
        ...record,
        workspaceId: record.workspaceId ?? workspaceId,
    }));
}
/** Migrates legacy global localStorage preferences into a validated per-user snapshot. */
function readLegacyGlobalPreferencesSnapshot(storage, userId, now) {
    const get = (key) => {
        try {
            return storage?.getItem(key) ?? null;
        }
        catch {
            return null;
        }
    };
    const language = schemas_1.UserLanguageSchema.safeParse(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.language));
    const currency = schemas_1.UserCurrencySchema.safeParse(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.currency));
    const timeoutRaw = Number(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.inactivityTimeoutMinutes));
    const inactivityTimeoutMinutes = Number.isInteger(timeoutRaw) && timeoutRaw >= 1 && timeoutRaw <= 120
        ? timeoutRaw
        : schemas_1.GUEST_LOCKSCREEN_DEFAULTS.general.inactivityTimeoutMinutes;
    const themeMode = schemas_1.UserThemeModeSchema.safeParse(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.themeMode));
    const density = schemas_1.UserLayoutDensitySchema.safeParse(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.density));
    const accentPreset = schemas_1.UserAccentPresetIdSchema.safeParse(get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.accentPreset));
    const customAccents = {};
    const customRaw = get(exports.LEGACY_GLOBAL_SETTINGS_KEYS.customAccents);
    if (customRaw) {
        try {
            const parsed = JSON.parse(customRaw);
            for (const [key, value] of Object.entries(parsed)) {
                const role = schemas_1.UserThemeSeedRoleSchema.safeParse(key);
                const candidate = typeof value === 'string'
                    ? value
                    : value && typeof value === 'object' && 'dark' in value
                        ? value.dark
                        : value && typeof value === 'object' && 'light' in value
                            ? value.light
                            : undefined;
                const color = schemas_1.UserAccentHexColorSchema.safeParse(candidate);
                if (role.success && color.success) {
                    customAccents[role.data] = color.data;
                }
            }
        }
        catch {
            // Ignore malformed legacy custom accent storage.
        }
    }
    const readBool = (key, fallback) => {
        const raw = get(key);
        return raw === null ? fallback : raw === 'true';
    };
    const enabledWidgets = [];
    if (readBool(exports.LEGACY_GLOBAL_SETTINGS_KEYS.showQueue, true)) {
        enabledWidgets.push('active-orders');
    }
    if (readBool(exports.LEGACY_GLOBAL_SETTINGS_KEYS.showShiftSummary, true)) {
        enabledWidgets.push('shift-summary');
    }
    return schemas_1.UserPreferencesSchema.parse({
        userId,
        general: {
            language: language.success
                ? language.data
                : schemas_1.GUEST_LOCKSCREEN_DEFAULTS.general.language,
            currency: currency.success
                ? currency.data
                : schemas_1.GUEST_LOCKSCREEN_DEFAULTS.general.currency,
            inactivityTimeoutMinutes,
        },
        uiUx: {
            themeMode: themeMode.success ? themeMode.data : 'system',
            density: density.success
                ? density.data
                : schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.density,
            accentPreset: accentPreset.success
                ? accentPreset.data
                : schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.accentPreset,
            customAccents,
            routeTransitionsEnabled: schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.routeTransitionsEnabled,
            routeTransitionPreset: schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.routeTransitionPreset,
            smoothScrollEnabled: readBool(exports.LEGACY_GLOBAL_SETTINGS_KEYS.smoothScrollEnabled, schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.smoothScrollEnabled),
            glassViewEnabled: schemas_1.GUEST_LOCKSCREEN_DEFAULTS.uiUx.glassViewEnabled,
        },
        widgets: {
            showGrid: readBool(exports.LEGACY_GLOBAL_SETTINGS_KEYS.showGrid, schemas_1.GUEST_LOCKSCREEN_DEFAULTS.widgets.showGrid),
            showGlobe: readBool(exports.LEGACY_GLOBAL_SETTINGS_KEYS.showGlobe, schemas_1.GUEST_LOCKSCREEN_DEFAULTS.widgets.showGlobe),
            enabledWidgets,
        },
        updatedAt: now,
    });
}
//# sourceMappingURL=access-migration.js.map