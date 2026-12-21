import { TestBed } from '@angular/core/testing';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthIdleLockScheduler } from './auth-idle-lock';

const NOW = Date.now();

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

function activeSession(lastActivityAt: number): AuthSessionState {
  return {
    status: 'ACTIVE',
    id: 'phase00-session-1',
    actor,
    activeWorkspaceId: 'ws-default',
    authenticatedAt: new Date(NOW - 60_000).toISOString(),
    expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
    lastActivityAt: new Date(lastActivityAt).toISOString(),
  };
}

const lockedSession: AuthSessionState = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 16 * 60_000).toISOString(),
  lockedAt: new Date(NOW).toISOString(),
};

const mfaPendingSession: AuthSessionState = {
  status: 'MFA_PENDING',
  id: 'phase00-session-2',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  mfaChallengeExpiresAt: new Date(NOW + 15 * 60_000).toISOString(),
};

function setup(repo: { lockSession: any }) {
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: repo },
      AuthSessionStore,
    ],
  });
  const scheduler = TestBed.inject(AuthIdleLockScheduler);
  const store = TestBed.inject(AuthSessionStore);
  return { scheduler, store };
}

describe('AuthIdleLockScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('locks an ACTIVE session once the 15-minute idle threshold is reached', async () => {
    const lockSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: lockedSession,
    });
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).toHaveBeenCalledWith(
      {
        sessionId: 'phase00-session-1',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()?.status).toBe('LOCKED');
  });

  it('stop invalidates an in-flight lock so a late SUCCEEDED cannot lock the store', async () => {
    let resolveLock!: (value: any) => void;
    const lockSession = vi.fn(
      () => new Promise((resolve) => (resolveLock = resolve)),
    );
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);
    scheduler.stop();

    resolveLock({ outcome: 'SUCCEEDED', value: lockedSession });
    await vi.advanceTimersByTimeAsync(0);

    expect(store.session()?.status).toBe('ACTIVE');
  });

  it('a late SUCCEEDED after sign-out cannot resurrect the session', async () => {
    let resolveLock!: (value: any) => void;
    const lockSession = vi.fn(
      () => new Promise((resolve) => (resolveLock = resolve)),
    );
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);
    store.clear(); // explicit sign-out while in flight

    resolveLock({ outcome: 'SUCCEEDED', value: lockedSession });
    await vi.advanceTimersByTimeAsync(0);

    expect(store.session()).toBeNull();
  });

  it('does not lock a freshly active session', async () => {
    const lockSession = vi.fn();
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).not.toHaveBeenCalled();
    expect(store.session()?.status).toBe('ACTIVE');
  });

  it('does not lock a non-ACTIVE session and stops checking', async () => {
    const lockSession = vi.fn();
    const { scheduler, store } = setup({ lockSession });
    store.set(mfaPendingSession);

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).not.toHaveBeenCalled();
    expect(store.session()?.status).toBe('MFA_PENDING');
  });

  it('retains the ACTIVE session when lockSession fails', async () => {
    const lockSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).toHaveBeenCalledTimes(1);
    expect(store.session()?.status).toBe('ACTIVE');
  });

  it('transitions SESSION_EXPIRED to EXPIRED for the panel instead of clearing', async () => {
    const lockSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).toHaveBeenCalledTimes(1);
    expect(store.session()?.status).toBe('EXPIRED');
    expect(store.session()?.email).toBe('cashier@example.com');
  });

  it('transitions SESSION_REVOKED to REVOKED for the denied panel instead of clearing', async () => {
    const lockSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).toHaveBeenCalledTimes(1);
    expect(store.session()?.status).toBe('REVOKED');
    expect(store.session()?.email).toBe('cashier@example.com');
  });

  it('retains the session and idempotency key across an offline lock check and retries the same operation', async () => {
    const lockSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { scheduler, store } = setup({ lockSession });
    store.set(activeSession(NOW - 16 * 60_000));

    scheduler.start();
    await vi.advanceTimersByTimeAsync(15_000);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(lockSession).toHaveBeenCalledTimes(2);
    expect(lockSession.mock.calls[0][0].idempotencyKey).toBe(
      lockSession.mock.calls[1][0].idempotencyKey,
    );
    expect(store.session()?.status).toBe('ACTIVE');
  });
});
