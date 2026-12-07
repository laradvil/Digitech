import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ConsolePermissionInput,
  createBuiltInRolesAndGrantsSeed,
  createUserRoleAssignmentSeed,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  resolveLandingRoute,
} from '@lib/console-domain';
import { DEFAULT_WORKSPACE_ID, type User } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import { AccessEvaluator } from './access-evaluator.service';
import { PosAccessForDirective } from './pos-access-for.directive';
import { AuthRepo } from './repos/auth.repo';
import { RoleAccessService } from './role-access.service';

@Component({
  standalone: true,
  imports: [PosAccessForDirective],
  template: `
    <span *posAccessFor="'orders.read'" data-read>Read</span>
    <span *posAccessFor="'orders.write'" data-write>Write</span>
  `,
})
class AccessDirectiveHost {}

describe('PosAccessForDirective', () => {
  it('reacts to role changes using read and write capabilities', async () => {
    const ownerUser: User = {
      id: 'u-owner',
      handle: 'owner',
      displayName: 'Owner',
      email: 'owner@posisu.local',
      role: 'OWNER',
      status: 'ACTIVE',
      workspaceId: 'ws-default',
      avatarUrl: null,
      bio: null,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const cashierUser: User = {
      ...ownerUser,
      id: 'u-cashier',
      handle: 'cashier',
      role: 'CASHIER',
    };
    const seed = createBuiltInRolesAndGrantsSeed(
      DEFAULT_WORKSPACE_ID,
      '2026-01-01T00:00:00Z',
    );
    const snapshot = {
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      roles: seed.roles,
      grants: seed.grants,
      assignments: [
        createUserRoleAssignmentSeed(ownerUser, 'u-admin', '2026-01-01T00:00:00Z'),
        createUserRoleAssignmentSeed(cashierUser, 'u-admin', '2026-01-01T00:00:00Z'),
      ],
    };
    const currentUser = signal<User | null>(ownerUser);
    TestBed.configureTestingModule({
      imports: [AccessDirectiveHost],
      providers: [
        { provide: AuthRepo, useValue: { currentUser } },
        {
          provide: AccessEvaluator,
          useValue: {
            permissionsFor: (actor: User | null) =>
              evaluateUserPermissions(actor, snapshot),
            can: (
              actor: User | null,
              _ws: string | null,
              perm: ConsolePermissionInput,
            ) => hasEvaluatedPermission(actor, snapshot, perm),
            landingRouteFor: (actor: User | null) =>
              resolveLandingRoute(evaluateUserPermissions(actor, snapshot)),
          },
        },
        RoleAccessService,
      ],
    });

    const fixture = TestBed.createComponent(AccessDirectiveHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-read]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-write]')).toBeNull();

    const owner = currentUser();
    if (!owner) throw new Error('Owner test session must be signed in.');
    currentUser.set({
      ...owner,
      id: 'u-cashier',
      handle: 'cashier',
      role: 'CASHIER',
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-read]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-write]')).not.toBeNull();
  });
});
