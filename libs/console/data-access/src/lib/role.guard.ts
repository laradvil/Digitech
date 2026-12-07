import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import type { ConsolePermissionInput } from '@lib/console-domain';
import { DEFAULT_WORKSPACE_ID } from '@lib/shared-domain';

import { AccessEvaluator } from './access-evaluator.service';
import { RoleAccessService } from './role-access.service';
import { AuthRepo } from './repos/auth.repo';

export function roleGuard(permission: ConsolePermissionInput): CanActivateFn {
  return (
    _route: ActivatedRouteSnapshot,
    _state: RouterStateSnapshot,
  ): boolean | UrlTree => {
    const auth = inject(AuthRepo);
    const evaluator = inject(AccessEvaluator);
    const router = inject(Router);
    const user = auth.currentUser();

    if (!user || user.status !== 'ACTIVE') {
      return router.parseUrl('/lock');
    }

    const workspaceId =
      auth.activeWorkspaceId?.() ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;

    if (evaluator.can(user, workspaceId, permission)) {
      return true;
    }

    return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
  };
}

export const anyAccessGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const access = inject(RoleAccessService);
  const router = inject(Router);
  const user = auth.currentUser();

  if (user?.status === 'ACTIVE' && access.permissions().size > 0) {
    return true;
  }

  return router.parseUrl('/lock');
};

export const guestOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const evaluator = inject(AccessEvaluator);
  const router = inject(Router);
  const user = auth.currentUser();

  if (!user || user.status !== 'ACTIVE') {
    return true;
  }

  const workspaceId =
    auth.activeWorkspaceId?.() ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;
  return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
};

export const globalAdminGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const router = inject(Router);
  if (auth.currentUser()?.role === 'ADMIN') return true;
  return router.parseUrl(auth.currentUser() ? '/terminal/orders' : '/lock');
};
