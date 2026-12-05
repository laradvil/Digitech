import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';

import { createShellLockState } from './shell-lock-state';

describe('createShellLockState', () => {
  it('keeps a guest locked through sign-in until the unlock transition completes', () => {
    const currentUser = signal<{ id: string } | null>(null);
    const state = createShellLockState(currentUser);

    expect(state.isLocked()).toBe(true);
    currentUser.set({ id: 'u-owner-1' });
    expect(state.isLocked()).toBe(true);

    state.unlock();
    expect(state.isLocked()).toBe(false);

    currentUser.set(null);
    expect(state.isLocked()).toBe(true);
  });

  it('preserves a manually locked signed-in session until explicitly unlocked', () => {
    const currentUser = signal<{ id: string } | null>({ id: 'u-cashier-1' });
    const state = createShellLockState(currentUser);

    expect(state.isLocked()).toBe(false);
    state.lock();
    expect(state.isLocked()).toBe(true);

    state.unlock();
    expect(state.isLocked()).toBe(false);
  });
});
