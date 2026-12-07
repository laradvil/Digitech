import { computed, signal, type Signal } from '@angular/core';

export function createShellLockState<T>(
  currentUser: Signal<T | null>,
  requiresReauthentication?: Signal<boolean>,
) {
  const isReauthenticationRequired = () =>
    requiresReauthentication?.() ?? false;
  const manuallyLocked = signal(
    currentUser() === null || isReauthenticationRequired(),
  );

  return {
    isLocked: computed(
      () =>
        manuallyLocked() ||
        currentUser() === null ||
        isReauthenticationRequired(),
    ),
    lock: () => manuallyLocked.set(true),
    unlock: () => manuallyLocked.set(false),
  };
}
