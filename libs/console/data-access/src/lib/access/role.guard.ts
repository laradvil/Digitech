import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import type { ConsolePermissionInput } from '@lib/console-domain';
import { DEFAULT_WORKSPACE_ID } from '@lib/console-domain';

import { AuthRepo } from '../repos/auth.repo';
import { AccessEvaluator } from './access-evaluator.service';
import { RoleAccessService } from './role-access.service';
import { SessionReturnRouteService } from './session-return-route.service';

export function roleGuard(permission: ConsolePermissionInput): CanActivateFn {
  return (
    _route: ActivatedRouteSnapshot,
    _state: RouterStateSnapshot,
  ): boolean | UrlTree => {
    const auth = inject(AuthRepo);
    const evaluator = inject(AccessEvaluator);
    const router = inject(Router);
    const returnRoute = inject(SessionReturnRouteService);
    const user = auth.currentUser();

    if (!user || user.status !== 'ACTIVE') {
      return router.parseUrl('/signin');
    }
    if (auth.requiresReauthentication()) {
      returnRoute.remember(_state.url);
      return router.parseUrl('/signin:lock');
    }

    const workspaceId =
      auth.activeWorkspaceId?.() ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;

    if (evaluator.can(user, workspaceId, permission)) {
      return true;
    }

    return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
  };
}

export const anyAccessGuard: CanActivateFn = (
  _route,
  state,
): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const access = inject(RoleAccessService);
  const router = inject(Router);
  const returnRoute = inject(SessionReturnRouteService);
  const user = auth.currentUser();

  if (
    user?.status === 'ACTIVE' &&
    !auth.requiresReauthentication() &&
    access.permissions().size > 0
  ) {
    return true;
  }

  if (user?.status === 'ACTIVE' && auth.requiresReauthentication()) {
    returnRoute.remember(state.url);
  }

  return router.parseUrl(
    user?.status === 'ACTIVE' && auth.requiresReauthentication()
      ? '/signin:lock'
      : '/signin',
  );
};

export const signedOutOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const evaluator = inject(AccessEvaluator);
  const router = inject(Router);
  const user = auth.currentUser();

  if (!user) return true;
  if (auth.requiresReauthentication()) return router.parseUrl('/signin:lock');
  if (user.status !== 'ACTIVE') return router.parseUrl('/signin');

  const workspaceId =
    auth.activeWorkspaceId?.() ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;
  return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
};

export const lockedSessionGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const evaluator = inject(AccessEvaluator);
  const router = inject(Router);
  const user = auth.currentUser();
  if (!user) return router.parseUrl('/signin');
  if (user.status !== 'ACTIVE') return router.parseUrl('/signin');
  if (auth.requiresReauthentication()) return true;
  const workspaceId =
    auth.activeWorkspaceId?.() ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;
  return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
};

export const globalAdminGuard: CanActivateFn = (
  _route,
  state,
): boolean | UrlTree => {
  const auth = inject(AuthRepo);
  const router = inject(Router);
  const returnRoute = inject(SessionReturnRouteService);
  const user = auth.currentUser();
  if (!user) return router.parseUrl('/signin');
  if (user.status !== 'ACTIVE') return router.parseUrl('/signin');
  if (auth.requiresReauthentication()) {
    returnRoute.remember(state.url);
    return router.parseUrl('/signin:lock');
  }
  if (user.role === 'ADMIN') return true;
  return router.parseUrl('/terminal/orders');
};
