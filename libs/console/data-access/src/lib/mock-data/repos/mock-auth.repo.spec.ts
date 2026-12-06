import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { MockAuthRepo } from './mock-auth.repo';

describe('MockAuthRepo session transitions', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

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

    await auth.signIn('u-cashier-1');
    expect(auth.currentUser()?.id).toBe('u-cashier-1');
    expect(localStorage.getItem('console.mockUser')).toBe('u-cashier-1');

    await auth.signOut();
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem('console.mockUser')).toBe('');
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
