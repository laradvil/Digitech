import {
  WorkspaceSchema,
  DEFAULT_WORKSPACE_ID,
  AccessRoleSchema,
  BUILT_IN_ROLE_PERMISSIONS,
  ACCESS_PERMISSION_SPECS,
  AccessGrantSchema,
  builtInRoleId,
  UserRoleAssignmentSchema,
  UserLanguageSchema,
  UserCurrencySchema,
  GUEST_LOCKSCREEN_DEFAULTS,
  UserThemeModeSchema,
  UserLayoutDensitySchema,
  UserAccentPresetIdSchema,
  UserThemeSeedRoleSchema,
  UserAccentHexColorSchema,
  UserPreferencesSchema,
} from './schemas';
import type {
  UserRole,
  ISODate,
  Workspace,
  WorkspaceId,
  AccessRole,
  AccessGrant,
  User,
  UserRoleAssignment,
  UserPreferences,
  UserWidgetId,
} from './schemas';

/** Legacy global localStorage keys migrated into per-user UserPreferences in Phase 10D/10H. */
export const LEGACY_GLOBAL_SETTINGS_KEYS = {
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
} as const;

const BUILT_IN_ROLE_NAMES: Readonly<Record<UserRole, string>> = {
  ADMIN: 'Global Administrator',
  OWNER: 'Workspace Owner',
  CASHIER: 'Cashier',
};

const BUILT_IN_ROLE_DESCRIPTIONS: Readonly<Record<UserRole, string>> = {
  ADMIN:
    'Global cross-workspace administrator with catalog, access, and translation control.',
  OWNER:
    'Workspace owner with read-only order analytics, catalog, user, and custom-role management.',
  CASHIER: 'Workspace cashier scoped to Today and assigned order operations.',
};

export function createDefaultWorkspaceSeed(now: ISODate): Workspace {
  return WorkspaceSchema.parse({
    id: DEFAULT_WORKSPACE_ID,
    name: 'Default Workspace',
    slug: 'default',
    status: 'READY',
    createdAt: now,
    updatedAt: now,
  });
}

export function createBuiltInRolesAndGrantsSeed(
  workspaceId: WorkspaceId,
  now: ISODate,
): { roles: AccessRole[]; grants: AccessGrant[] } {
  const roles: AccessRole[] = [];
  const grants: AccessGrant[] = [];

  for (const builtInRole of ['ADMIN', 'OWNER', 'CASHIER'] as const) {
    const scopedWorkspaceId = builtInRole === 'ADMIN' ? null : workspaceId;
    const roleId = builtInRoleId(builtInRole, scopedWorkspaceId);

    roles.push(
      AccessRoleSchema.parse({
        id: roleId,
        workspaceId: scopedWorkspaceId,
        name: BUILT_IN_ROLE_NAMES[builtInRole],
        description: BUILT_IN_ROLE_DESCRIPTIONS[builtInRole],
        builtInRole,
        isLocked: true,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
    );

    for (const permission of BUILT_IN_ROLE_PERMISSIONS[builtInRole]) {
      const spec = ACCESS_PERMISSION_SPECS[permission];
      grants.push(
        AccessGrantSchema.parse({
          id: `${roleId}:${permission}`,
          workspaceId: scopedWorkspaceId,
          roleId,
          permission,
          resource: spec.resource,
          action: spec.action,
          effect: 'ALLOW',
          createdAt: now,
        }),
      );
    }
  }

  return { roles, grants };
}

export function createUserRoleAssignmentSeed(
  user: Pick<User, 'id' | 'role' | 'workspaceId' | 'createdAt'>,
  assignedByUserId: string,
  now: ISODate,
): UserRoleAssignment {
  const scopedWorkspaceId = user.role === 'ADMIN' ? null : user.workspaceId;
  return UserRoleAssignmentSchema.parse({
    id: `ura-${user.id}`,
    workspaceId: scopedWorkspaceId,
    userId: user.id,
    roleId: builtInRoleId(user.role, scopedWorkspaceId),
    assignedByUserId,
    assignedAt: user.createdAt ?? now,
    updatedAt: now,
  });
}

export function bindRecordsToWorkspace<
  T extends { id: string; workspaceId?: WorkspaceId },
>(
  records: readonly T[],
  workspaceId: WorkspaceId = DEFAULT_WORKSPACE_ID,
): (T & { workspaceId: WorkspaceId })[] {
  return records.map((record) => ({
    ...record,
    workspaceId: record.workspaceId ?? workspaceId,
  }));
}

export interface KeyValueStorageReader {
  getItem(key: string): string | null;
}

/** Migrates legacy global localStorage preferences into a validated per-user snapshot. */
export function readLegacyGlobalPreferencesSnapshot(
  storage: KeyValueStorageReader | null | undefined,
  userId: string,
  now: ISODate,
): UserPreferences {
  const get = (key: string): string | null => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };

  const language = UserLanguageSchema.safeParse(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.language),
  );
  const currency = UserCurrencySchema.safeParse(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.currency),
  );
  const timeoutRaw = Number(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.inactivityTimeoutMinutes),
  );
  const inactivityTimeoutMinutes =
    Number.isInteger(timeoutRaw) && timeoutRaw >= 1 && timeoutRaw <= 120
      ? timeoutRaw
      : GUEST_LOCKSCREEN_DEFAULTS.general.inactivityTimeoutMinutes;

  const themeMode = UserThemeModeSchema.safeParse(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.themeMode),
  );
  const density = UserLayoutDensitySchema.safeParse(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.density),
  );
  const accentPreset = UserAccentPresetIdSchema.safeParse(
    get(LEGACY_GLOBAL_SETTINGS_KEYS.accentPreset),
  );

  const customAccents: Partial<Record<string, string>> = {};
  const customRaw = get(LEGACY_GLOBAL_SETTINGS_KEYS.customAccents);
  if (customRaw) {
    try {
      const parsed = JSON.parse(customRaw) as Record<string, unknown>;
      for (const [key, value] of Object.entries(parsed)) {
        const role = UserThemeSeedRoleSchema.safeParse(key);
        const candidate =
          typeof value === 'string'
            ? value
            : value && typeof value === 'object' && 'dark' in value
              ? value.dark
              : value && typeof value === 'object' && 'light' in value
                ? value.light
                : undefined;
        const color = UserAccentHexColorSchema.safeParse(candidate);
        if (role.success && color.success) {
          customAccents[role.data] = color.data;
        }
      }
    } catch {
      // Ignore malformed legacy custom accent storage.
    }
  }

  const readBool = (key: string, fallback: boolean): boolean => {
    const raw = get(key);
    return raw === null ? fallback : raw === 'true';
  };

  const enabledWidgets: UserWidgetId[] = [];
  if (readBool(LEGACY_GLOBAL_SETTINGS_KEYS.showQueue, true)) {
    enabledWidgets.push('active-orders');
  }
  if (readBool(LEGACY_GLOBAL_SETTINGS_KEYS.showShiftSummary, true)) {
    enabledWidgets.push('shift-summary');
  }

  return UserPreferencesSchema.parse({
    userId,
    general: {
      language: language.success
        ? language.data
        : GUEST_LOCKSCREEN_DEFAULTS.general.language,
      currency: currency.success
        ? currency.data
        : GUEST_LOCKSCREEN_DEFAULTS.general.currency,
      inactivityTimeoutMinutes,
    },
    uiUx: {
      themeMode: themeMode.success ? themeMode.data : 'system',
      density: density.success
        ? density.data
        : GUEST_LOCKSCREEN_DEFAULTS.uiUx.density,
      accentPreset: accentPreset.success
        ? accentPreset.data
        : GUEST_LOCKSCREEN_DEFAULTS.uiUx.accentPreset,
      customAccents,
      routeTransitionsEnabled:
        GUEST_LOCKSCREEN_DEFAULTS.uiUx.routeTransitionsEnabled,
      routeTransitionPreset:
        GUEST_LOCKSCREEN_DEFAULTS.uiUx.routeTransitionPreset,
      smoothScrollEnabled: readBool(
        LEGACY_GLOBAL_SETTINGS_KEYS.smoothScrollEnabled,
        GUEST_LOCKSCREEN_DEFAULTS.uiUx.smoothScrollEnabled,
      ),
      glassViewEnabled: GUEST_LOCKSCREEN_DEFAULTS.uiUx.glassViewEnabled,
    },
    widgets: {
      showGrid: readBool(
        LEGACY_GLOBAL_SETTINGS_KEYS.showGrid,
        GUEST_LOCKSCREEN_DEFAULTS.widgets.showGrid,
      ),
      showGlobe: readBool(
        LEGACY_GLOBAL_SETTINGS_KEYS.showGlobe,
        GUEST_LOCKSCREEN_DEFAULTS.widgets.showGlobe,
      ),
      enabledWidgets,
    },
    updatedAt: now,
  });
}
