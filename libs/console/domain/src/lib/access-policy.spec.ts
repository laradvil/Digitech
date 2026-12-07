import { DEFAULT_WORKSPACE_ID, UserSchema } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import {
  countActiveWorkspaceOwners,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  isActorWorkspaceAuthorized,
  missingSubsetPermissions,
  resolveLandingRoute,
} from './access-evaluator';
import { createBuiltInRolesAndGrantsSeed, createUserRoleAssignmentSeed } from './access-migration';

const NOW = '2026-01-20T00:00:00Z';

describe('dynamic console access evaluator', () => {
  const { roles, grants } = createBuiltInRolesAndGrantsSeed(
    DEFAULT_WORKSPACE_ID,
    NOW,
  );
  const admin = UserSchema.parse({
    id: 'u-admin',
    handle: 'admin',
    displayName: 'Admin',
    email: 'admin@posisu.local',
    role: 'ADMIN',
    status: 'ACTIVE',
    workspaceId: null,
    createdAt: NOW,
  });
  const owner = UserSchema.parse({
    id: 'u-owner-1',
    handle: 'owner',
    displayName: 'Owner',
    email: 'owner@posisu.local',
    role: 'OWNER',
    status: 'ACTIVE',
    workspaceId: DEFAULT_WORKSPACE_ID,
    createdAt: NOW,
  });
  const cashier = UserSchema.parse({
    id: 'u-cashier-1',
    handle: 'cashier',
    displayName: 'Cashier',
    email: 'cashier@posisu.local',
    role: 'CASHIER',
    status: 'ACTIVE',
    workspaceId: DEFAULT_WORKSPACE_ID,
    createdAt: NOW,
  });
  const pending = UserSchema.parse({
    id: 'u-pending',
    handle: 'pending',
    displayName: 'Pending',
    email: 'pending@posisu.local',
    role: 'CASHIER',
    status: 'PENDING_ACTIVATION',
    workspaceId: DEFAULT_WORKSPACE_ID,
    createdAt: NOW,
  });

  const assignments = [
    createUserRoleAssignmentSeed(admin, 'u-admin', NOW),
    createUserRoleAssignmentSeed(owner, 'u-admin', NOW),
    createUserRoleAssignmentSeed(cashier, 'u-admin', NOW),
    createUserRoleAssignmentSeed(pending, 'u-admin', NOW),
  ];

  const snapshot = {
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    roles,
    grants,
    assignments,
  };

  it('evaluates cashier, owner, and admin permissions dynamically from grants', () => {
    expect(hasEvaluatedPermission(cashier, snapshot, 'orders:read')).toBe(true);
    expect(hasEvaluatedPermission(cashier, snapshot, 'orders:write')).toBe(true);
    expect(
      hasEvaluatedPermission(cashier, snapshot, 'orders:filter-any-date'),
    ).toBe(false);
    expect(hasEvaluatedPermission(cashier, snapshot, 'catalog:manage')).toBe(
      false,
    );

    expect(hasEvaluatedPermission(owner, snapshot, 'orders:write')).toBe(false);
    expect(hasEvaluatedPermission(owner, snapshot, 'users:manage')).toBe(true);
    expect(
      hasEvaluatedPermission(owner, snapshot, 'translations:manage'),
    ).toBe(false);

    expect(
      hasEvaluatedPermission(admin, snapshot, 'translations:manage'),
    ).toBe(true);
    expect(hasEvaluatedPermission(admin, snapshot, 'orders:write')).toBe(false);
  });

  it('denies guest, pending, suspended, and cross-workspace actors', () => {
    expect(hasEvaluatedPermission(null, snapshot, 'orders:read')).toBe(false);
    expect(hasEvaluatedPermission(pending, snapshot, 'orders:read')).toBe(
      false,
    );
    expect(
      hasEvaluatedPermission(
        cashier,
        { ...snapshot, activeWorkspaceId: 'ws-other' },
        'orders:read',
      ),
    ).toBe(false);
    expect(isActorWorkspaceAuthorized(cashier, 'ws-other')).toBe(false);
    expect(isActorWorkspaceAuthorized(admin, 'ws-other')).toBe(true);
  });

  it('resolves capability-driven landing routes and administrative safeguards', () => {
    expect(resolveLandingRoute(evaluateUserPermissions(cashier, snapshot))).toBe(
      '/terminal/orders',
    );
    expect(resolveLandingRoute(evaluateUserPermissions(owner, snapshot))).toBe(
      '/terminal/orders',
    );
    expect(resolveLandingRoute(new Set(['catalog:manage']))).toBe(
      '/terminal/products',
    );
    expect(resolveLandingRoute(new Set(['settings:access']))).toBe(
      '/terminal/settings',
    );

    const ownerPerms = evaluateUserPermissions(owner, snapshot);
    expect(
      missingSubsetPermissions(ownerPerms, ['catalog:manage', 'translations:manage']),
    ).toEqual(['translations:manage']);

    expect(
      countActiveWorkspaceOwners({
        workspaceId: DEFAULT_WORKSPACE_ID,
        users: [admin, owner, cashier],
        roles,
        assignments,
      }),
    ).toBe(1);
    expect(
      countActiveWorkspaceOwners({
        workspaceId: DEFAULT_WORKSPACE_ID,
        users: [admin, owner, cashier],
        roles,
        assignments,
        excludingUserId: owner.id,
      }),
    ).toBe(0);
  });
});
