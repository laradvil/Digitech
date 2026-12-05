import { computed, signal, type Signal } from '@angular/core';

export function createShellLockState<T>(currentUser: Signal<T | null>) {
  const manuallyLocked = signal(currentUser() === null);

  return {
    isLocked: computed(() => manuallyLocked() || currentUser() === null),
    lock: () => manuallyLocked.set(true),
    unlock: () => manuallyLocked.set(false),
  };
}
