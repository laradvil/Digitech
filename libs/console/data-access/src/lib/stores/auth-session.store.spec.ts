import { TestBed } from '@angular/core/testing';
import { AuthSessionStore, readPersistedSessionId } from './auth-session.store';
import type { ActiveSessionState } from '@console/domain';
import { beforeEach, describe, expect, it } from 'vitest';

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
  authenticatedAt: '2026-12-20T00:00:00.000Z',
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: '2026-12-20T00:00:00.000Z',
};

describe('AuthSessionStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [AuthSessionStore] });
  });

  it('persists the opaque session id and clears it on clear/unauthenticated', () => {
    const store = TestBed.inject(AuthSessionStore);

    store.set(activeSession);
    expect(readPersistedSessionId()).toBe('phase00-session-1');

    store.clear();
    expect(readPersistedSessionId()).toBeNull();

    store.set({ status: 'UNAUTHENTICATED' } as ActiveSessionState);
    expect(readPersistedSessionId()).toBeNull();
  });

  it('exposes the in-memory session and null when absent', () => {
    const store = TestBed.inject(AuthSessionStore);
    expect(store.session()).toBeNull();

    store.set(activeSession);
    expect(store.session()).toEqual(activeSession);
  });
});
