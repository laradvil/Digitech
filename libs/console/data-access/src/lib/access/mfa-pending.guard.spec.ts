import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthSessionStore } from '../stores/auth-session.store';
import type { AuthSessionState } from '@console/domain';
import { beforeEach, describe, expect, it } from 'vitest';

import { mfaPendingGuard } from './role.guard';

const mfaSession = {
  status: 'MFA_PENDING',
  id: 'phase00-mfa-1',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: '2026-12-20T00:00:00.000Z',
  mfaChallengeExpiresAt: '2026-12-20T00:15:00.000Z',
} as AuthSessionState;

const activeSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'cashier@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: '2026-12-20T00:00:00.000Z',
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: '2026-12-20T00:00:00.000Z',
} as AuthSessionState;

const lockedSession = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'cashier@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: '2026-12-20T00:00:00.000Z',
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: '2026-12-20T00:00:00.000Z',
  lockedAt: '2026-12-20T00:10:00.000Z',
} as AuthSessionState;

function run(session: AuthSessionState | null): boolean | string {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      AuthSessionStore,
      { provide: Router, useValue: { parseUrl: (url: string) => url } },
    ],
  });
  const store = TestBed.inject(AuthSessionStore);
  if (session) {
    store.set(session);
  } else {
    store.clear();
  }
  return TestBed.runInInjectionContext(() => mfaPendingGuard());
}

describe('mfaPendingGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('renders the challenge for an MFA_PENDING session', () => {
    expect(run(mfaSession)).toBe(true);
  });

  it('sends an ACTIVE session to /console', () => {
    expect(run(activeSession)).toBe('/console');
  });

  it('sends a LOCKED session to the lock overlay route', () => {
    expect(run(lockedSession)).toBe('/signin:lock');
  });

  it('sends an unauthenticated or missing session to sign-in', () => {
    expect(run({ status: 'UNAUTHENTICATED' } as AuthSessionState)).toBe(
      '/auth/sign-in',
    );
    expect(run(null)).toBe('/auth/sign-in');
  });
});