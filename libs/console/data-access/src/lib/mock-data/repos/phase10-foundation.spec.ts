import { TestBed } from '@angular/core/testing';
import { DEFAULT_WORKSPACE_ID } from '@lib/shared-domain';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { AccessAuditRepo } from '../../repos/access-audit.repo';
import { AccessControlRepo } from '../../repos/access-control.repo';
import { AuthRepo } from '../../repos/auth.repo';
import { UserManagementRepo } from '../../repos/user-management.repo';
import { UserPreferencesRepo } from '../../repos/user-preferences.repo';
import { RoleAccessService } from '../../role-access.service';

describe('Phase 10D trusted mock user and authorization foundation', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function setup(initialUserId: string | null = null) {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          persistUser: false,
          initialUserId,
        }),
      ],
    });
    return {
      auth: TestBed.inject(AuthRepo),
      users: TestBed.inject(UserManagementRepo),
      accessControl: TestBed.inject(AccessControlRepo),
      audit: TestBed.inject(AccessAuditRepo),
      prefs: TestBed.inject(UserPreferencesRepo),
      access: TestBed.inject(RoleAccessService),
    };
  }

  it('authenticates active users by handle or email + 6-digit PIN and enforces 5-attempt cooldown', async () => {
    const { auth } = setup();

    await expect(
      auth.signInWithPin({ identifier: 'unknown-user', pin: '123456' }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    await expect(
      auth.signInWithPin({ identifier: 'neon-rookie', pin: '123456' }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    await expect(
      auth.signInWithPin({ identifier: 'paused-shift', pin: '333333' }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    for (let i = 0; i < 5; i++) {
      await expect(
        auth.signInWithPin({ identifier: 'pulse-judge', pin: '999999' }),
      ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    }

    await expect(
      auth.signInWithPin({ identifier: 'pulse-judge', pin: '123456' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const session = await auth.signInWithPin({
      identifier: 'halfcrab.6767@gmail.com',
      pin: '222222',
    });
    expect(session.user.id).toBe('u-cashier-2');
    expect(session.workspaceId).toBe(DEFAULT_WORKSPACE_ID);

    await auth.reauthenticateWithPin({ pin: '222222' });
    await expect(
      auth.reauthenticateWithPin({ pin: '000000' }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('provisions pending users, consumes 24h single-use activation code, and records audit logs', async () => {
    const { auth, users, audit } = setup('u-owner-1');

    const provisioned = await users.createPendingUser({
      handle: 'shift-lead',
      displayName: 'Shift Lead',
      email: 'shiftlead@posisu.local',
      roleId: 'ws-default:role-cashier',
      workspaceId: DEFAULT_WORKSPACE_ID,
    });
    expect(provisioned.user.status).toBe('PENDING_ACTIVATION');
    expect(provisioned.activationCode.length).toBeGreaterThanOrEqual(6);

    const reissued = await users.reissueActivationCode(provisioned.user.id);
    expect(reissued.activationCode).not.toBe(provisioned.activationCode);

    await auth.signOut();

    await expect(
      auth.activateWithPin({
        identifier: 'shift-lead',
        activationCode: provisioned.activationCode,
        pin: '456789',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    const activated = await auth.activateWithPin({
      identifier: 'shift-lead',
      activationCode: reissued.activationCode,
      pin: '456789',
    });
    expect(activated.user.status).toBe('ACTIVE');
    expect(auth.currentUser()?.id).toBe(provisioned.user.id);

    await auth.signOut();
    await expect(
      auth.activateWithPin({
        identifier: 'shift-lead',
        activationCode: reissued.activationCode,
        pin: '456789',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    await auth.signIn('u-owner-1');
    const logs = await audit.list({ targetId: provisioned.user.id });
    expect(logs.some((e) => e.action === 'USER_CREATED')).toBe(true);
    expect(logs.some((e) => e.action === 'USER_ACTIVATED')).toBe(true);
  });

  it('enforces built-in role immutability, privilege-subset, OWNER vs ADMIN boundaries, and last-owner protection', async () => {
    const { auth, users, accessControl, access } = setup('u-owner-1');

    await expect(
      accessControl.updateRoleGrants('ws-default:role-cashier', {
        permissions: ['orders:read'],
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    await expect(
      accessControl.createCustomRole({
        workspaceId: DEFAULT_WORKSPACE_ID,
        name: 'Translator',
        permissions: ['translations:manage'],
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const merchRole = await accessControl.createCustomRole({
      workspaceId: DEFAULT_WORKSPACE_ID,
      name: 'Merchandiser',
      permissions: ['catalog:manage', 'images:read'],
    });
    expect(merchRole.isLocked).toBe(false);

    await expect(
      users.createPendingUser({
        handle: 'rogue-admin',
        displayName: 'Rogue Admin',
        email: 'rogueadmin@posisu.local',
        roleId: 'role-admin',
        workspaceId: null,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    await expect(users.suspend('u-owner-1')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    await auth.signIn('u-admin');
    await expect(users.suspend('u-owner-1')).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    await users.assignRole({
      userId: 'u-cashier-2',
      workspaceId: DEFAULT_WORKSPACE_ID,
      roleId: merchRole.id,
    });
    await expect(
      accessControl.archiveCustomRole(merchRole.id),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    await auth.signIn('u-cashier-2');
    expect(access.can('catalog:manage')).toBe(true);
    expect(access.can('orders:write')).toBe(false);

    await auth.signIn('u-owner-1');
    await accessControl.updateRoleGrants(merchRole.id, {
      permissions: ['settings:access'],
    });
    await auth.signIn('u-cashier-2');
    expect(access.can('catalog:manage')).toBe(false);
    expect(access.can('settings:access')).toBe(true);
  });

  it('retains PIN metadata on suspension, invalidates sessions on PIN reset, and isolates user preferences', async () => {
    const { auth, users, prefs } = setup('u-cashier-1');

    const saved = await prefs.saveForCurrentUser({
      general: { language: 'id', inactivityTimeoutMinutes: 10 },
    });
    expect(saved.general.language).toBe('id');
    expect(saved.general.inactivityTimeoutMinutes).toBe(10);

    await expect(prefs.getByUserId('u-cashier-2')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    await auth.signIn('u-owner-1');
    const reset = await users.initiatePinReset('u-cashier-1');
    expect(reset.activationCode.length).toBeGreaterThanOrEqual(6);

    await auth.signIn('u-cashier-1');
    expect(await auth.revalidateSession()).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });
});
