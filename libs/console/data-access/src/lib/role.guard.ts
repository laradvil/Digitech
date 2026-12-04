import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import type { UserRole } from '@lib/shared-domain';

import { AuthRepo } from './repos/auth.repo';

export function roleGuard(allowedRoles: readonly UserRole[]): CanActivateFn {
  return (
    _route: ActivatedRouteSnapshot,
    _state: RouterStateSnapshot,
  ): boolean | UrlTree => {
    const auth = inject(AuthRepo);
    const router = inject(Router);
    const user = auth.currentUser();

    if (user && allowedRoles.includes(user.role)) {
      return true;
    }

    if (!user) {
      return false;
    }

    return router.parseUrl(
      user.role === 'CASHIER' ? '/terminal/orders' : '/terminal/products',
    );
  };
}
