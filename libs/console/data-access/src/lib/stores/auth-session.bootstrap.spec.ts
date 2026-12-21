import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Mock } from 'vitest';
import {
  AuthSessionBootstrap,
} from './auth-session.bootstrap';
import { AuthSessionStore } from './auth-session.store';
import { Phase00AuthRepo } from '../repos/phase00-auth.repo';
import type { ActiveSessionState, AuthSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const NOW = '2026-12-20T00:00:00.000Z';
const SESSION_ID = 'phase00-session-1';

const activeSession: ActiveSessionState = {
  status: 'ACTIVE',
  id: SESSION_ID,
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'cashier@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
};

const mfaPendingSession: AuthSessionState = {
  status: 'MFA_PENDING',
  id: 'phase00-session-2',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: NOW,
  mfaChallengeExpiresAt: '2026-12-20T00:15:00.000Z',
};

const lockedSession: AuthSessionState = {
  status: 'LOCKED',
  id: SESSION_ID,
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'cashier@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
  lockedAt: NOW,
};

const expiredSession: AuthSessionState = {
  status: 'EXPIRED',
  id: SESSION_ID,
  userId: 'user-1',
  email: 'cashier@example.com',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
};

const revokedSession: AuthSessionState = {
  status: 'REVOKED',
  id: SESSION_ID,
  userId: 'user-1',
  email: 'cashier@example.com',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
};

function setup(
  refreshSession: Mock,
  readSession: Mock,
) {
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: { refreshSession, readSession } },
      AuthSessionStore,
      { provide: Router, useValue: { navigateByUrl: vi.fn(() => Promise.resolve(true)) } },
    ],
  });
  const bootstrap = TestBed.inject(AuthSessionBootstrap);
  const store = TestBed.inject(AuthSessionStore);
  const router = TestBed.inject(Router) as unknown as { navigateByUrl: any };
  return { bootstrap, store, router };
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function seedSessionId(): void {
  sessionStorage.setItem('pos.phase00.session.id', SESSION_ID);
}

describe('AuthSessionBootstrap', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('restores an ACTIVE session and navigates to /console', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: activeSession,
    });
    const { bootstrap, store, router } = setup(refreshSession, vi.fn());
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(refreshSession).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      idempotencyKey: expect.any(String),
    });
    expect(store.session()).toEqual(activeSession);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('routes MFA_PENDING and LOCKED sessions to their destinations', async () => {
    const mfa = setup(
      vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: mfaPendingSession }),
      vi.fn(),
    );
    seedSessionId();
    mfa.bootstrap.bootstrap();
    await flush();
    expect(mfa.router.navigateByUrl).toHaveBeenCalledWith('/auth/admin-mfa');

    TestBed.resetTestingModule();
    sessionStorage.setItem('pos.phase00.session.id', SESSION_ID);
    const locked = setup(
      vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: lockedSession }),
      vi.fn(),
    );
    locked.bootstrap.bootstrap();
    await flush();
    expect(locked.router.navigateByUrl).toHaveBeenCalledWith('/signin:lock');
  });

  it('clears the store when readSession cannot confirm expiry', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'UNAUTHENTICATED' },
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(readSession).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('restores EXPIRED when readSession confirms the expired session', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: expiredSession,
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(readSession).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(store.session()).toEqual(expiredSession);
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBe(SESSION_ID);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('clears when readSession rejects after SESSION_EXPIRED', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const readSession = vi.fn().mockRejectedValue(new Error('offline'));
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('restores REVOKED when readSession confirms the revoked session', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: revokedSession,
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(readSession).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(store.session()).toEqual(revokedSession);
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBe(SESSION_ID);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('clears when readSession cannot confirm revocation', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'UNAUTHENTICATED' },
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(readSession).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('falls back to readSession on a transient refresh failure', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: activeSession,
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(readSession).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(store.session()).toEqual(activeSession);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('retains nothing when both refresh and read fail transiently', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { bootstrap, store, router } = setup(refreshSession, readSession);
    seedSessionId();

    bootstrap.bootstrap();
    await flush();

    expect(store.session()).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not call the repo when no session id is persisted', async () => {
    const refreshSession = vi.fn();
    const { bootstrap, store } = setup(refreshSession, vi.fn());

    bootstrap.bootstrap();
    await flush();

    expect(refreshSession).not.toHaveBeenCalled();
    expect(store.session()).toBeNull();
  });
});
