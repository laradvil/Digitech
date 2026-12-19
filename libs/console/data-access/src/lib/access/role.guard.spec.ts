import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import { signal } from '@angular/core';
import type { User } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AccessEvaluator } from './access-evaluator.service';
import { AuthRepo } from '../repos/auth.repo';
import { AuthSessionStore } from '../stores/auth-session.store';
import { RoleAccessService } from './role-access.service';
import { SessionReturnRouteService } from './session-return-route.service';
import {
  anyAccessGuard,
  globalAdminGuard,
  lockedSessionGuard,
  roleGuard,
  signedOutOnlyGuard,
} from './role.guard';

const NOW = '2026-12-20T00:00:00.000Z';

const workspaceActor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const globalActor = {
  scope: 'GLOBAL',
  userId: 'admin-1',
  email: 'admin@example.com',
  platformRole: 'ADMIN',
} as const;

const workspaceSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: workspaceActor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
};

const globalSession = {
  status: 'ACTIVE',
  id: 'phase00-session-2',
  actor: globalActor,
  activeWorkspaceId: null,
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
};

const lockedSession = {
  status: 'LOCKED',
  id: 'phase00-session-3',
  actor: workspaceActor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
  lockedAt: NOW,
};

function setup(options: {
  session: unknown;
  can?: boolean;
  permissions?: string[];
  legacyUser?: User | null;
}) {
  const authRepo = {
    currentUser: signal(options.legacyUser ?? null),
    requiresReauthentication: signal(false),
  };
  const evaluator = {
    can: vi.fn(() => options.can ?? true),
    landingRouteFor: vi.fn(() => '/orders'),
  };
  const roleAccess = {
    permissions: vi.fn(() => new Set(options.permissions ?? ['orders:read'])),
  };
  const returnRoute = { remember: vi.fn() };
  const parseUrl = vi.fn((url: string) => url);

  TestBed.configureTestingModule({
    providers: [
      AuthSessionStore,
      { provide: AuthRepo, useValue: authRepo },
      { provide: AccessEvaluator, useValue: evaluator },
      { provide: RoleAccessService, useValue: roleAccess },
      { provide: SessionReturnRouteService, useValue: returnRoute },
      { provide: Router, useValue: { parseUrl } },
    ],
  });

  const store = TestBed.inject(AuthSessionStore);
  if (options.session) store.set(options.session as never);

  return {
    store,
    evaluator,
    roleAccess,
    returnRoute,
    parseUrl,
    run: (guard: CanActivateFn) =>
      TestBed.runInInjectionContext(
        () => guard({} as never, {} as never) as boolean | string,
      ),
  };
}

describe('roleGuard', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('allows an ACTIVE workspace session when access is allowed', () => {
    const { run, evaluator } = setup({ session: workspaceSession, can: true });
    expect(run(roleGuard('orders:read'))).toBe(true);
    expect(evaluator.can).toHaveBeenCalled();
  });

  it('resolves the ACTIVE session to a legacy User view for the evaluator', () => {
    const { run, evaluator } = setup({ session: workspaceSession, can: false });
    run(roleGuard('orders:read'));

    const user = evaluator.can.mock.calls[0]?.[0] as User;
    expect(user.status).toBe('ACTIVE');
    expect(user.role).toBe('CASHIER');
    expect(user.workspaceId).toBe('ws-default');
    expect(evaluator.landingRouteFor).toHaveBeenCalledWith(
      user,
      'ws-default',
    );
  });

  it('maps a GLOBAL admin session to ADMIN and the default workspace', () => {
    const { run, evaluator } = setup({ session: globalSession, can: false });
    run(roleGuard('orders:read'));

    const user = evaluator.can.mock.calls[0]?.[0] as User;
    expect(user.role).toBe('ADMIN');
    expect(evaluator.landingRouteFor).toHaveBeenCalledWith(user, 'ws-default');
  });

  it('redirects to /auth/sign-in when neither the store nor the legacy repo has a user', () => {
    const { run, parseUrl } = setup({ session: null });
    expect(run(roleGuard('orders:read'))).toBe('/auth/sign-in');
    expect(parseUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('redirects LOCKED sessions to /signin:lock and remembers the return route', () => {
    const { run, returnRoute } = setup({ session: lockedSession });
    expect(run(roleGuard('orders:read'))).toBe('/signin:lock');
    expect(returnRoute.remember).toHaveBeenCalled();
  });

  it('redirects non-ACTIVE store sessions (MFA_PENDING/EXPIRED/REVOKED) to /auth/sign-in', () => {
    for (const status of ['MFA_PENDING', 'EXPIRED', 'REVOKED']) {
      TestBed.resetTestingModule();
      const { run } = setup({ session: { status } as never });
      expect(run(roleGuard('orders:read'))).toBe('/auth/sign-in');
    }
  });
});

describe('anyAccessGuard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('allows an ACTIVE session with permissions and redirects otherwise', () => {
    const allowed = setup({ session: workspaceSession, permissions: ['orders:read'] });
    expect(allowed.run(anyAccessGuard)).toBe(true);

    TestBed.resetTestingModule();
    const none = setup({ session: workspaceSession, permissions: [] });
    expect(none.run(anyAccessGuard)).toBe('/auth/sign-in');

    TestBed.resetTestingModule();
    const locked = setup({ session: lockedSession });
    expect(locked.run(anyAccessGuard)).toBe('/signin:lock');
  });
});

describe('signedOutOnlyGuard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('allows no session, redirects ACTIVE sessions, and handles LOCKED', () => {
    const none = setup({ session: null });
    expect(none.run(signedOutOnlyGuard)).toBe(true);

    TestBed.resetTestingModule();
    const active = setup({ session: workspaceSession });
    expect(active.run(signedOutOnlyGuard)).toBe('/orders');

    TestBed.resetTestingModule();
    const locked = setup({ session: lockedSession });
    expect(locked.run(signedOutOnlyGuard)).toBe('/signin:lock');
  });
});

describe('globalAdminGuard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('allows ADMIN, redirects non-admins, and handles missing/locked sessions', () => {
    const admin = setup({ session: globalSession });
    expect(admin.run(globalAdminGuard)).toBe(true);

    TestBed.resetTestingModule();
    const cashier = setup({ session: workspaceSession });
    expect(cashier.run(globalAdminGuard)).toBe('/orders');

    TestBed.resetTestingModule();
    const none = setup({ session: null });
    expect(none.run(globalAdminGuard)).toBe('/auth/sign-in');

    TestBed.resetTestingModule();
    const locked = setup({ session: lockedSession });
    expect(locked.run(globalAdminGuard)).toBe('/signin:lock');
  });
});

describe('lockedSessionGuard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('allows LOCKED, redirects missing users, and routes ACTIVE sessions', () => {
    const locked = setup({ session: lockedSession });
    expect(locked.run(lockedSessionGuard)).toBe(true);

    TestBed.resetTestingModule();
    const none = setup({ session: null });
    expect(none.run(lockedSessionGuard)).toBe('/auth/sign-in');

    TestBed.resetTestingModule();
    const active = setup({ session: workspaceSession });
    expect(active.run(lockedSessionGuard)).toBe('/orders');
  });
});
