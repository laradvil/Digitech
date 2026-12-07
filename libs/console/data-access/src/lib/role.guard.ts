import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import type { ConsoleCapability } from '@lib/console-domain';
import { hasCapability } from '@lib/console-domain';
import type { UserRole } from '@lib/shared-domain';

import { AuthRepo } from './repos/auth.repo';

export function roleGuard(capability: ConsoleCapability): CanActivateFn {
  return (
    _route: ActivatedRouteSnapshot,
    _state: RouterStateSnapshot,
  ): boolean | UrlTree => {
    const auth = inject(AuthRepo);
    const router = inject(Router);
    const user = auth.currentUser();

    if (user && hasCapability(user.role, capability)) {
      return true;
    }

    if (!user) {
      return router.parseUrl('/lock');
    }

    return router.parseUrl(defaultRouteForRole(user.role));
  };
}

export const guestOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const router = inject(Router);
  const user = auth.currentUser();

  return user ? router.parseUrl(defaultRouteForRole(user.role)) : true;
};

function defaultRouteForRole(role: UserRole): string {
  return role === 'CASHIER' ? '/terminal/orders' : '/terminal/products';
}
