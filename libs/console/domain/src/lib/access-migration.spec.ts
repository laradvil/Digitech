import { DEFAULT_WORKSPACE_ID } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import {
  bindRecordsToWorkspace,
  createBuiltInRolesAndGrantsSeed,
  createDefaultWorkspaceSeed,
  createUserRoleAssignmentSeed,
  LEGACY_GLOBAL_SETTINGS_KEYS,
  readLegacyGlobalPreferencesSnapshot,
} from './access-migration';
import {
  CAPABILITY_TO_ACCESS_PERMISSION,
  CONSOLE_CAPABILITIES,
} from './access-policy';

const NOW = '2026-01-20T00:00:00Z';

describe('Phase 10B access migration helpers', () => {
  it('maps every legacy ConsoleCapability to the closed permission catalog', () => {
    for (const capability of CONSOLE_CAPABILITIES) {
      expect(CAPABILITY_TO_ACCESS_PERMISSION[capability]).toBeDefined();
    }
  });

  it('builds locked built-in roles, grants, workspace seed, and assignments', () => {
    const workspace = createDefaultWorkspaceSeed(NOW);
    expect(workspace.id).toBe(DEFAULT_WORKSPACE_ID);

    const { roles, grants } = createBuiltInRolesAndGrantsSeed(workspace.id, NOW);
    expect(roles).toHaveLength(3);
    expect(roles.every((role) => role.isLocked)).toBe(true);
    expect(
      roles.find((role) => role.builtInRole === 'ADMIN')?.workspaceId,
    ).toBeNull();
    expect(
      roles.find((role) => role.builtInRole === 'OWNER')?.workspaceId,
    ).toBe(DEFAULT_WORKSPACE_ID);

    const adminGrants = grants.filter((g) => g.roleId === 'role-admin');
    const ownerGrants = grants.filter(
      (g) => g.roleId === 'ws-default:role-owner',
    );
    expect(adminGrants.some((g) => g.permission === 'translations:manage')).toBe(
      true,
    );
    expect(ownerGrants.some((g) => g.permission === 'translations:manage')).toBe(
      false,
    );

    const assignment = createUserRoleAssignmentSeed(
      {
        id: 'u-cashier-1',
        role: 'CASHIER',
        workspaceId: DEFAULT_WORKSPACE_ID,
        createdAt: NOW,
      },
      'u-admin',
      NOW,
    );
    expect(assignment.workspaceId).toBe(DEFAULT_WORKSPACE_ID);
    expect(assignment.roleId).toBe('ws-default:role-cashier');
  });

  it('binds legacy records to ws-default and migrates global localStorage preferences', () => {
    const bound = bindRecordsToWorkspace([{ id: 'ord-1' }]);
    expect(bound[0]?.workspaceId).toBe(DEFAULT_WORKSPACE_ID);

    const values = new Map<string, string>([
      [LEGACY_GLOBAL_SETTINGS_KEYS.language, 'id'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.currency, 'USD'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.inactivityTimeoutMinutes, '30'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.themeMode, 'dark'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.density, 'compact'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.smoothScrollEnabled, 'false'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.showQueue, 'false'],
      [LEGACY_GLOBAL_SETTINGS_KEYS.showShiftSummary, 'true'],
    ]);
    const prefs = readLegacyGlobalPreferencesSnapshot(
      { getItem: (key) => values.get(key) ?? null },
      'u-cashier-1',
      NOW,
    );

    expect(prefs.general.language).toBe('id');
    expect(prefs.general.currency).toBe('USD');
    expect(prefs.general.inactivityTimeoutMinutes).toBe(30);
    expect(prefs.uiUx.themeMode).toBe('dark');
    expect(prefs.uiUx.density).toBe('compact');
    expect(prefs.uiUx.smoothScrollEnabled).toBe(false);
    expect(prefs.widgets.enabledWidgets).toEqual(['shift-summary']);
  });
});
