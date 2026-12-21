import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  AuthSessionStore,
  Phase00AuthRepo,
  signOutPhase00Session,
} from '@console/data-access';
import type { ActiveSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { signInEntryGuard } from './sign-in-entry.guard';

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

describe('sign-out clears context for back navigation', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('clears the Phase 00 store/id and leaves the entry guard on sign-in', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Phase00AuthRepo,
          useValue: {
            signOut: vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: null }),
          },
        },
        AuthSessionStore,
        {
          provide: Router,
          useValue: {
            parseUrl: vi.fn((url: string) => url),
            navigateByUrl: vi.fn(),
          },
        },
      ],
    });
    const store = TestBed.inject(AuthSessionStore);
    const repo = TestBed.inject(Phase00AuthRepo);
    store.set(activeSession);
    sessionStorage.setItem('pos.phase00.session.id', activeSession.id);

    await signOutPhase00Session(store, repo);

    expect(store.session()).toBeNull();
    expect(sessionStorage.getItem('pos.phase00.session.id')).toBeNull();
    expect(
      TestBed.runInInjectionContext(() =>
        signInEntryGuard({} as never, {} as never),
      ),
    ).toBe(true);
  });
});