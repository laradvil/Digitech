import { TestBed } from '@angular/core/testing';
import type { ActiveSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Phase00AuthRepo } from '../repos/phase00-auth.repo';
import { AuthSessionStore, signOutPhase00Session } from './auth-session.store';

const activeSession: ActiveSessionState = {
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
  authenticatedAt: new Date(Date.now() - 60_000).toISOString(),
  expiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(Date.now()).toISOString(),
};

describe('signOutPhase00Session', () => {
  let store: AuthSessionStore;
  let repo: { signOut: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    TestBed.resetTestingModule();
    repo = { signOut: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: Phase00AuthRepo, useValue: repo },
        AuthSessionStore,
      ],
    });
    store = TestBed.inject(AuthSessionStore);
    sessionStorage.clear();
  });

  it('calls the boundary signOut with a fresh key and clears the store/id', async () => {
    repo.signOut.mockResolvedValue({ outcome: 'SUCCEEDED', value: null });
    store.set(activeSession);
    sessionStorage.setItem('pos.phase00.session.id', activeSession.id);

    await signOutPhase00Session(store, repo);

    expect(repo.signOut).toHaveBeenCalledWith({
      sessionId: activeSession.id,
      idempotencyKey: expect.any(String),
    });
    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
  });

  it('still clears when the boundary signOut rejects', async () => {
    repo.signOut.mockRejectedValue(new Error('offline'));
    store.set(activeSession);
    sessionStorage.setItem('pos.phase00.session.id', activeSession.id);

    await signOutPhase00Session(store, repo);

    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
  });

  it('clears without calling signOut when there is no session', async () => {
    store.set({ status: 'UNAUTHENTICATED' });

    await signOutPhase00Session(store, repo);

    expect(repo.signOut).not.toHaveBeenCalled();
    expect(store.session()).toBeNull();
  });

  it('clears when there is no repo', async () => {
    store.set(activeSession);

    await signOutPhase00Session(store, null);

    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
  });
});