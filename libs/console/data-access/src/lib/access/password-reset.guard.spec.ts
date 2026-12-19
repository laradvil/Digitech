import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { signal } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import type { AuthSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AccessEvaluator } from './access-evaluator.service';
import { AuthRepo } from '../repos/auth.repo';
import { AuthSessionStore } from '../stores/auth-session.store';
import { RoleAccessService } from './role-access.service';
import { SessionReturnRouteService } from './session-return-route.service';
import { activeSessionGuard, roleGuard } from './role.guard';

const NOW = '2026-12-20T00:00:00.000Z';

const cashierActor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const ownerActor = {
  scope: 'WORKSPACE',
  userId: 'owner-1',
  email: 'owner@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'OWNER',
} as const;

const mfaSession = {
  status: 'MFA_PENDING',
  id: 's-mfa',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: NOW,
  mfaChallengeExpiresAt: '2026-12-20T00:15:00.000Z',
} as AuthSessionState;

function activeSession(actor: typeof cashierActor): AuthSessionState {
  return {
    status: 'ACTIVE',
    id: 's-active',
    actor,
    activeWorkspaceId: 'ws-default',
    authenticatedAt: NOW,
    expiresAt: '2026-12-20T12:00:00.000Z',
    lastActivityAt: NOW,
  } as AuthSessionState;
}

const lockedSession = {
  status: 'LOCKED',
  id: 's-locked',
  actor: cashierActor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
  lockedAt: NOW,
} as AuthSessionState;

function setup(session: AuthSessionState | null, can: boolean) {
  TestBed.resetTestingModule();
  const authRepo = {
    currentUser: signal(null),
    requiresReauthentication: signal(false),
  };
  const evaluator = {
    can: () => can,
    landingRouteFor: () => '/console',
  };
  const roleAccess = { permissions: () => new Set(['users:manage']) };
  const returnRoute = { remember: vi.fn() };
  const parseUrl = (url: string) => url;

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
  if (session) store.set(session);
  return {
    store,
    run: (guard: CanActivateFn) =>
      TestBed.runInInjectionContext(
        () => guard({} as never, {} as never) as boolean | string,
      ),
  };
}

describe('password-reset guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('activeSessionGuard renders for ACTIVE and routes MFA_PENDING/LOCKED/other', () => {
    expect(setup(activeSession(ownerActor), true).run(activeSessionGuard)).toBe(
      true,
    );
    expect(setup(mfaSession, true).run(activeSessionGuard)).toBe(
      '/auth/admin-mfa',
    );
    expect(setup(lockedSession, true).run(activeSessionGuard)).toBe(
      '/signin:lock',
    );
    expect(setup(null, true).run(activeSessionGuard)).toBe('/auth/sign-in');
  });

  it("roleGuard('users:manage') allows OWNER/ADMIN and blocks CASHIER", () => {
    expect(
      setup(activeSession(ownerActor), true).run(roleGuard('users:manage')),
    ).toBe(true);
    expect(
      setup(activeSession(cashierActor), false).run(roleGuard('users:manage')),
    ).toBe('/console');
    expect(setup(mfaSession, true).run(roleGuard('users:manage'))).toBe(
      '/auth/sign-in',
    );
  });
});