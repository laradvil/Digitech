import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { MockAuthRepo } from './mock-auth.repo';

describe('MockAuthRepo session transitions', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function configureAuth(): MockAuthRepo {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          persistUser: true,
          initialUserId: null,
        }),
      ],
    });
    return TestBed.inject(MockAuthRepo);
  }

  it('switches the current user and persists sign-out as a guest session', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-owner-1',
        }),
      ],
    });
    const auth = TestBed.inject(MockAuthRepo);

    expect(auth.currentUser()?.id).toBe('u-owner-1');

    await auth.signInWithPin({
      identifier: 'pulse-judge',
      pin: '123456',
    });
    expect(auth.currentUser()?.id).toBe('u-cashier-1');
    expect(localStorage.getItem('console.mockUser')).toBe('u-cashier-1');

    await auth.signOut();
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem('console.mockUser')).toBe('');
    expect(localStorage.getItem('console.mockUser.lockState.v1')).toBeNull();
  });

  it('keeps an explicitly signed-out session across initialization', () => {
    localStorage.setItem('console.mockUser', '');
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-owner-1',
        }),
      ],
    });

    expect(TestBed.inject(MockAuthRepo).currentUser()).toBeNull();
  });

  it('restores an unlocked mock session as unlocked after reload', async () => {
    const auth = configureAuth();
    await auth.signInWithPin({
      identifier: 'watchmankeeper',
      pin: '111111',
    });

    expect(auth.currentUser()?.id).toBe('u-owner-1');
    expect(auth.requiresReauthentication()).toBe(false);
    expect(localStorage.getItem('console.mockUser.lockState.v1')).toBe(
      'unlocked',
    );

    TestBed.resetTestingModule();
    const restored = configureAuth();

    expect(restored.currentUser()?.id).toBe('u-owner-1');
    expect(restored.requiresReauthentication()).toBe(false);
  });

  it('restores an explicitly locked mock session and persists a successful unlock', async () => {
    const auth = configureAuth();
    await auth.signInWithPin({
      identifier: 'watchmankeeper',
      pin: '111111',
    });
    auth.requireReauthentication();

    expect(localStorage.getItem('console.mockUser.lockState.v1')).toBe(
      'locked',
    );

    TestBed.resetTestingModule();
    const restoredLocked = configureAuth();
    expect(restoredLocked.currentUser()?.id).toBe('u-owner-1');
    expect(restoredLocked.requiresReauthentication()).toBe(true);

    await restoredLocked.reauthenticateWithPin({ pin: '111111' });
    expect(restoredLocked.requiresReauthentication()).toBe(false);
    expect(localStorage.getItem('console.mockUser.lockState.v1')).toBe(
      'unlocked',
    );

    TestBed.resetTestingModule();
    const restoredUnlocked = configureAuth();
    expect(restoredUnlocked.currentUser()?.id).toBe('u-owner-1');
    expect(restoredUnlocked.requiresReauthentication()).toBe(false);
  });

  it('restores legacy remembered IDs as unlocked when no lock state exists', () => {
    localStorage.setItem('console.mockUser', 'u-owner-1');

    const auth = configureAuth();

    expect(auth.currentUser()?.id).toBe('u-owner-1');
    expect(auth.requiresReauthentication()).toBe(false);
  });

  it('creates a cashier signup, persists it, and rejects duplicate handles', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          persistDb: true,
          persistUser: true,
          initialUserId: null,
        }),
      ],
    });
    const auth = TestBed.inject(MockAuthRepo);

    const created = await auth.signUp('Night Cashier');
    expect(created.role).toBe('CASHIER');
    expect(auth.currentUser()?.id).toBe(created.id);
    expect(
      auth.mockUsers().some((user) => user.handle === 'Night Cashier'),
    ).toBe(true);

    await expect(auth.signUp('night cashier')).rejects.toBeDefined();
  });
});
