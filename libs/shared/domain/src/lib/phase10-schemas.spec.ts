import { describe, expect, it } from 'vitest';

import {
  ACCESS_PERMISSION_SPECS,
  AccessAuditEventSchema,
  AccessGrantSchema,
  AccessRoleSchema,
  ActivationProofMetadataSchema,
  DEFAULT_WORKSPACE_ID,
  GUEST_LOCKSCREEN_DEFAULTS,
  PinCredentialMetadataSchema,
  PinInputSchema,
  UserPreferencesSchema,
  UserRoleAssignmentSchema,
  UserSchema,
  WorkspaceSchema,
} from '../index';

const NOW = '2026-01-20T00:00:00Z';

describe('Phase 10B shared-domain schemas', () => {
  it('enforces single-workspace ownership for non-ADMIN users and global scope for ADMIN', () => {
    expect(
      UserSchema.safeParse({
        id: 'u-admin',
        handle: 'archivist',
        displayName: 'Archivist',
        email: 'archivist@posisu.local',
        role: 'ADMIN',
        status: 'ACTIVE',
        workspaceId: null,
        createdAt: NOW,
      }).success,
    ).toBe(true);

    expect(
      UserSchema.safeParse({
        id: 'u-admin-bad',
        handle: 'archivist2',
        displayName: 'Archivist 2',
        email: 'archivist2@posisu.local',
        role: 'ADMIN',
        status: 'ACTIVE',
        workspaceId: DEFAULT_WORKSPACE_ID,
        createdAt: NOW,
      }).success,
    ).toBe(false);

    expect(
      UserSchema.safeParse({
        id: 'u-cashier-bad',
        handle: 'cashier1',
        displayName: 'Cashier 1',
        email: 'cashier1@posisu.local',
        role: 'CASHIER',
        status: 'PENDING_ACTIVATION',
        workspaceId: null,
        createdAt: NOW,
      }).success,
    ).toBe(false);
  });

  it('rejects raw PIN or raw activation code fields inside persisted credential metadata', () => {
    expect(PinInputSchema.safeParse('123456').success).toBe(true);
    expect(PinInputSchema.safeParse('12345').success).toBe(false);
    expect(PinInputSchema.safeParse('12345a').success).toBe(false);

    expect(
      PinCredentialMetadataSchema.safeParse({
        userId: 'u-cashier-1',
        algorithm: 'PBKDF2-SHA256',
        iterations: 100_000,
        salt: 'salt-1',
        hash: 'hash-1',
        failedAttempts: 0,
        cooldownUntil: null,
        enrolledAt: NOW,
        updatedAt: NOW,
        pin: '123456',
      }).success,
    ).toBe(false);

    expect(
      ActivationProofMetadataSchema.safeParse({
        id: 'act-1',
        userId: 'u-cashier-pending',
        workspaceId: DEFAULT_WORKSPACE_ID,
        salt: 'salt-act',
        codeHash: 'hash-act',
        issuedByUserId: 'u-owner-1',
        issuedAt: NOW,
        expiresAt: '2026-01-21T00:00:00Z',
        usedAt: null,
        revokedAt: null,
        activationCode: 'ACTIVATE24',
      }).success,
    ).toBe(false);
  });

  it('validates locked built-in roles, closed permission grants, assignments, workspaces, audit events, and user preferences', () => {
    expect(
      WorkspaceSchema.safeParse({
        id: DEFAULT_WORKSPACE_ID,
        name: 'Default Workspace',
        slug: 'default',
        createdAt: NOW,
        updatedAt: NOW,
      }).success,
    ).toBe(true);

    expect(
      AccessRoleSchema.safeParse({
        id: 'ws-default:role-cashier',
        workspaceId: DEFAULT_WORKSPACE_ID,
        name: 'Cashier',
        builtInRole: 'CASHIER',
        isLocked: false,
        createdAt: NOW,
        updatedAt: NOW,
      }).success,
    ).toBe(false);

    const spec = ACCESS_PERMISSION_SPECS['orders:read'];
    expect(
      AccessGrantSchema.safeParse({
        id: 'grant-1',
        workspaceId: DEFAULT_WORKSPACE_ID,
        roleId: 'ws-default:role-cashier',
        permission: 'orders:read',
        resource: spec.resource,
        action: spec.action,
        effect: 'ALLOW',
        createdAt: NOW,
      }).success,
    ).toBe(true);

    expect(
      AccessGrantSchema.safeParse({
        id: 'grant-bad',
        workspaceId: DEFAULT_WORKSPACE_ID,
        roleId: 'ws-default:role-cashier',
        permission: 'orders:read',
        resource: 'catalog',
        action: 'manage',
        effect: 'ALLOW',
        createdAt: NOW,
      }).success,
    ).toBe(false);

    expect(
      UserRoleAssignmentSchema.safeParse({
        id: 'ura-1',
        workspaceId: DEFAULT_WORKSPACE_ID,
        userId: 'u-cashier-1',
        roleId: 'ws-default:role-cashier',
        assignedByUserId: 'u-owner-1',
        assignedAt: NOW,
        updatedAt: NOW,
      }).success,
    ).toBe(true);

    expect(
      AccessAuditEventSchema.safeParse({
        id: 'audit-1',
        workspaceId: DEFAULT_WORKSPACE_ID,
        actorId: 'u-owner-1',
        action: 'USER_CREATED',
        targetType: 'USER',
        targetId: 'u-cashier-pending',
        summary: 'Provisioned pending cashier account.',
        timestamp: NOW,
      }).success,
    ).toBe(true);

    expect(
      UserPreferencesSchema.safeParse({
        userId: 'u-cashier-1',
        ...GUEST_LOCKSCREEN_DEFAULTS,
        updatedAt: NOW,
      }).success,
    ).toBe(true);
  });

  it('defaults Glass View on when reading older UI/UX preference snapshots', () => {
    const legacyUiUx = Object.fromEntries(
      Object.entries(GUEST_LOCKSCREEN_DEFAULTS.uiUx).filter(
        ([key]) => key !== 'glassViewEnabled',
      ),
    );
    const parsed = UserPreferencesSchema.parse({
      userId: 'u-cashier-1',
      ...GUEST_LOCKSCREEN_DEFAULTS,
      uiUx: legacyUiUx,
      updatedAt: NOW,
    });

    expect(parsed.uiUx.glassViewEnabled).toBe(true);
  });
});
