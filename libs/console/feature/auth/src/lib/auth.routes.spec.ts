import { signedOutOnlyGuard } from '@console/data-access';
import { describe, expect, it } from 'vitest';

import { authRoutes } from './auth.routes';
import { signInEntryGuard } from './sign-in-entry.guard';

function childrenOf(path: string) {
  return authRoutes.find((route) => route.path === path)?.children ?? [];
}

describe('authRoutes', () => {
  it('wires sign-in with the entry and signed-out guards', () => {
    const signIn = childrenOf('').find((route) => route.path === 'sign-in');
    expect(signIn?.canActivate).toEqual([signInEntryGuard, signedOutOnlyGuard]);
  });

  it('defines admin-mfa and password-reset screens and the root redirect', () => {
    const children = childrenOf('');
    expect(children.some((route) => route.path === 'admin-mfa')).toBe(true);
    expect(children.some((route) => route.path === 'password-reset')).toBe(true);
    expect(
      children.find(
        (route) => route.path === '' && route.pathMatch === 'full',
      )?.redirectTo,
    ).toBe('sign-in');
  });
});
