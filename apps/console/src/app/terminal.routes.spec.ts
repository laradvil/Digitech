import {
  createEnvironmentInjector,
  EnvironmentInjector,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import {
  AccessEvaluator,
  AuthRepo,
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
  signedOutOnlyGuard,
  provideConsoleData,
  roleGuard,
} from '@lib/console-data-access';
import {
  type ConsoleCapability,
  createBuiltInRolesAndGrantsSeed,
  createUserRoleAssignmentSeed,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  resolveLandingRoute,
} from '@lib/console-domain';
import { DEFAULT_WORKSPACE_ID, type User } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import { terminalRoutes } from './terminal.routes';

describe('terminal route providers', () => {
  it('creates console stores in the route environment', () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-owner-1',
        }),
      ],
    });
    const injector = createEnvironmentInjector(
      terminalRoutes[0].providers ?? [],
      TestBed.inject(EnvironmentInjector),
    );

    try {
      expect(injector.get(ProductCategoriesStore)).toBeInstanceOf(
        ProductCategoriesStore,
      );
      expect(injector.get(ProductStore)).toBeInstanceOf(ProductStore);
      expect(injector.get(ImagePresetsStore)).toBeInstanceOf(ImagePresetsStore);
      expect(injector.get(OrderStore)).toBeInstanceOf(OrderStore);
    } finally {
      injector.destroy();
    }
  });
});

describe('roleGuard', () => {
  function runGuard(
    role: User['role'] | null,
    capability: ConsoleCapability,
  ): boolean | UrlTree {
    return runConfiguredGuard(role, roleGuard(capability));
  }

  function runConfiguredGuard(
    role: User['role'] | null,
    guard: CanActivateFn,
  ): boolean | UrlTree {
    const user: User | null = role
      ? {
          id: `u-${role.toLowerCase()}`,
          handle: role.toLowerCase(),
          displayName: role,
          email: `${role.toLowerCase()}@posisu.local`,
          role,
          status: 'ACTIVE',
          workspaceId: role === 'ADMIN' ? null : 'ws-default',
          avatarUrl: null,
          bio: null,
          createdAt: '2026-01-01T00:00:00Z',
        }
      : null;
    const seed = createBuiltInRolesAndGrantsSeed(
      DEFAULT_WORKSPACE_ID,
      '2026-01-01T00:00:00Z',
    );
    const snapshot = {
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      roles: seed.roles,
      grants: seed.grants,
      assignments: user
        ? [createUserRoleAssignmentSeed(user, 'u-admin', '2026-01-01T00:00:00Z')]
        : [],
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthRepo,
          useValue: {
            currentUser: signal(user),
            requiresReauthentication: signal(false),
            signIn: async () => undefined,
            signOut: async () => undefined,
          },
        },
        {
          provide: AccessEvaluator,
          useValue: {
            permissionsFor: (actor: User | null) =>
              evaluateUserPermissions(actor, snapshot),
            can: (actor: User | null, _ws: string | null, perm: ConsoleCapability) =>
              hasEvaluatedPermission(actor, snapshot, perm),
            landingRouteFor: (actor: User | null) =>
              resolveLandingRoute(evaluateUserPermissions(actor, snapshot)),
          },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      guard(
        {} as Parameters<typeof guard>[0],
        {} as Parameters<typeof guard>[1],
      ),
    );
    if (typeof result === 'boolean' || result instanceof UrlTree) {
      return result;
    }
    throw new Error('Expected a synchronous route guard result.');
  }

  function serializedUrl(result: boolean | UrlTree): string | boolean {
    return result instanceof UrlTree
      ? TestBed.inject(Router).serializeUrl(result)
      : result;
  }

  it('allows cashiers into cashier-only routes', () => {
    expect(runGuard('CASHIER', 'orders.write')).toBe(true);
  });

  it('allows admins and owners into the read-only Orders route', () => {
    const ordersRoute = terminalRoutes[0]?.children?.find(
      (route) => route.path === 'orders',
    );
    const guard = ordersRoute?.canActivate?.[0];
    if (typeof guard !== 'function') {
      throw new Error('Orders route must declare an access guard.');
    }

    expect(runConfiguredGuard('ADMIN', guard)).toBe(true);
    expect(runConfiguredGuard('OWNER', guard)).toBe(true);
  });

  it('keeps the New Order route cashier-only', async () => {
    const { ordersRoutes } = await import('@lib/console-feature-orders');
    const newOrderRoute = ordersRoutes.find((route) => route.path === 'new');
    const guard = newOrderRoute?.canActivate?.[0];
    if (typeof guard !== 'function') {
      throw new Error('New Order route must declare an access guard.');
    }

    expect(runConfiguredGuard('CASHIER', guard)).toBe(true);
    expect(runConfiguredGuard('OWNER', guard)).not.toBe(true);
  });

  it('blocks cashiers from management routes', () => {
    expect(runGuard('CASHIER', 'catalog.manage')).not.toBe(true);
    expect(runGuard('CASHIER', 'users:manage')).not.toBe(true);
  });

  it('restricts the Users route to ADMIN and OWNER', () => {
    const usersRoute = terminalRoutes[0]?.children?.find(
      (route) => route.path === 'users',
    );
    const guard = usersRoute?.canActivate?.[0];
    if (typeof guard !== 'function') {
      throw new Error('Users route must declare an access guard.');
    }

    expect(runConfiguredGuard('ADMIN', guard)).toBe(true);
    expect(runConfiguredGuard('OWNER', guard)).toBe(true);
    expect(runConfiguredGuard('CASHIER', guard)).not.toBe(true);
    expect(serializedUrl(runConfiguredGuard(null, guard))).toBe('/signin');
  });

  it('allows admins and owners into management routes', () => {
    expect(runGuard('ADMIN', 'catalog.manage')).toBe(true);
    expect(runGuard('OWNER', 'catalog.manage')).toBe(true);
  });

  it('sends guest deep links to the public lock screen', () => {
    expect(serializedUrl(runGuard(null, 'orders.read'))).toBe('/signin');
  });

  it('allows guests on the lock route and sends signed-in users to their workspace', () => {
    const guestSeed = createBuiltInRolesAndGrantsSeed(
      DEFAULT_WORKSPACE_ID,
      '2026-01-01T00:00:00Z',
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthRepo,
          useValue: {
            currentUser: signal(null),
            requiresReauthentication: signal(false),
            signIn: async () => undefined,
            signOut: async () => undefined,
          },
        },
        {
          provide: AccessEvaluator,
          useValue: {
            permissionsFor: () => new Set(),
            can: () => false,
            landingRouteFor: () => '/signin',
          },
        },
      ],
    });

    expect(
      TestBed.runInInjectionContext(() =>
        signedOutOnlyGuard(
          {} as Parameters<typeof signedOutOnlyGuard>[0],
          {} as Parameters<typeof signedOutOnlyGuard>[1],
        ),
      ),
    ).toBe(true);

    const cashierUser: User = {
      id: 'u-cashier-1',
      handle: 'cashier',
      displayName: 'Cashier',
      email: 'cashier@posisu.local',
      role: 'CASHIER',
      status: 'ACTIVE',
      workspaceId: 'ws-default',
      avatarUrl: null,
      bio: null,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const cashierSnapshot = {
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      roles: guestSeed.roles,
      grants: guestSeed.grants,
      assignments: [
        createUserRoleAssignmentSeed(
          cashierUser,
          'u-admin',
          '2026-01-01T00:00:00Z',
        ),
      ],
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthRepo,
          useValue: {
            currentUser: signal(cashierUser),
            requiresReauthentication: signal(false),
            signIn: async () => undefined,
            signOut: async () => undefined,
          },
        },
        {
          provide: AccessEvaluator,
          useValue: {
            permissionsFor: (actor: User | null) =>
              evaluateUserPermissions(actor, cashierSnapshot),
            can: (actor: User | null, _ws: string | null, perm: ConsoleCapability) =>
              hasEvaluatedPermission(actor, cashierSnapshot, perm),
            landingRouteFor: (actor: User | null) =>
              resolveLandingRoute(
                evaluateUserPermissions(actor, cashierSnapshot),
              ),
          },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      signedOutOnlyGuard(
        {} as Parameters<typeof signedOutOnlyGuard>[0],
        {} as Parameters<typeof signedOutOnlyGuard>[1],
      ),
    );
    expect(serializedUrl(result)).toBe('/terminal/orders');
  });
});
