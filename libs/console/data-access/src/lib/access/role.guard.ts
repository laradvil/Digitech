import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import type {
  ActiveSessionState,
  ConsolePermissionInput,
  User,
} from '@console/domain';
import { DEFAULT_WORKSPACE_ID } from '@console/domain';

import { AuthRepo } from '../repos/auth.repo';
import { AccessEvaluator } from './access-evaluator.service';
import { RoleAccessService } from './role-access.service';
import { SessionReturnRouteService } from './session-return-route.service';
import { AuthSessionStore } from '../stores/auth-session.store';

const SIGN_IN_URL = '/auth/sign-in';
const LOCK_URL = '/signin:lock';

interface ResolvedSessionContext {
  readonly user: User | null;
  readonly locked: boolean;
}

/**
 * Resolves the current session context from the shared Phase 00 session
 * store (populated by the `Phase00AuthRepo` sign-in flow and revalidated
 * at startup), falling back to the legacy `AuthRepo` user when the
 * Phase 00 flow has not established a session.
 */
function resolveSessionContext(): ResolvedSessionContext {
  const store = inject(AuthSessionStore);
  const session = store.session();
  if (session) {
    switch (session.status) {
      case 'ACTIVE': {
        return { user: activeSessionToUser(session), locked: false };
      }
      case 'LOCKED':
        return { user: null, locked: true };
      default:
        return { user: null, locked: false };
    }
  }
  const auth = inject(AuthRepo);
  return {
    user: auth.currentUser(),
    locked: auth.requiresReauthentication(),
  };
}

/**
 * Maps an `ACTIVE` session state to the legacy `User` view the guards
 * evaluate. The session is trusted; remaining display fields are
 * convenience only (the trusted boundary owns identity).
 */
function activeSessionToUser(session: ActiveSessionState): User {
  const actor = session.actor;
  const isGlobal = actor.scope === 'GLOBAL';
  return {
    id: session.id,
    handle: actor.email,
    displayName: actor.email,
    email: actor.email,
    role: isGlobal ? 'ADMIN' : actor.workspaceRole,
    status: 'ACTIVE',
    workspaceId: isGlobal ? null : actor.workspaceId,
    avatarUrl: null,
    bio: null,
    createdAt: session.authenticatedAt,
  };
}

function workspaceIdFor(user: User): string | null {
  return user.workspaceId ?? (user.role === 'ADMIN' ? DEFAULT_WORKSPACE_ID : null);
}

export function roleGuard(permission: ConsolePermissionInput): CanActivateFn {
  return (
    _route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): boolean | UrlTree => {
    const evaluator = inject(AccessEvaluator);
    const router = inject(Router);
    const returnRoute = inject(SessionReturnRouteService);
    const { user, locked } = resolveSessionContext();

    if (locked) {
      returnRoute.remember(state.url);
      return router.parseUrl(LOCK_URL);
    }
    if (!user || user.status !== 'ACTIVE') {
      return router.parseUrl(SIGN_IN_URL);
    }

    const workspaceId = workspaceIdFor(user);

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
  const access = inject(RoleAccessService);
  const router = inject(Router);
  const returnRoute = inject(SessionReturnRouteService);
  const { user, locked } = resolveSessionContext();

  if (locked) {
    returnRoute.remember(state.url);
    return router.parseUrl(LOCK_URL);
  }
  if (user?.status === 'ACTIVE' && access.permissions().size > 0) {
    return true;
  }

  return router.parseUrl(SIGN_IN_URL);
};

export const signedOutOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const evaluator = inject(AccessEvaluator);
  const router = inject(Router);
  const { user, locked } = resolveSessionContext();

  if (locked) return router.parseUrl(LOCK_URL);
  if (!user) return true;
  if (user.status !== 'ACTIVE') return router.parseUrl(SIGN_IN_URL);

  const workspaceId = workspaceIdFor(user);
  return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
};

export const lockedSessionGuard: CanActivateFn = (): boolean | UrlTree => {
  const evaluator = inject(AccessEvaluator);
  const router = inject(Router);
  const { user, locked } = resolveSessionContext();

  if (locked) return true;
  if (!user || user.status !== 'ACTIVE') {
    return router.parseUrl(SIGN_IN_URL);
  }

  const workspaceId = workspaceIdFor(user);
  return router.parseUrl(evaluator.landingRouteFor(user, workspaceId));
};

/**
 * Entry guard for authenticated credential-change surfaces: an `ACTIVE`
 * session only (`FRONTEND-STATE-MACHINE.md` §5.5). `MFA_PENDING` finishes
 * the second factor first, `LOCKED` goes to the lock overlay, and anything
 * else returns to sign-in.
 */
export const activeSessionGuard: CanActivateFn = (): boolean | UrlTree => {
  const store = inject(AuthSessionStore);
  const router = inject(Router);

  switch (store.session()?.status) {
    case 'ACTIVE':
      return true;
    case 'MFA_PENDING':
      return router.parseUrl('/auth/admin-mfa');
    case 'LOCKED':
      return router.parseUrl(LOCK_URL);
    default:
      return router.parseUrl(SIGN_IN_URL);
  }
};

/**
 * Entry guard for the `admin-mfa` screen (`FRONTEND-STATE-MACHINE.md` §5.2):
 * only an `MFA_PENDING` session may render the TOTP challenge. An `ACTIVE`
 * session belongs in the console, a `LOCKED` one on the lock overlay, and
 * anything else at sign-in.
 */
export const mfaPendingGuard: CanActivateFn = (): boolean | UrlTree => {
  const store = inject(AuthSessionStore);
  const router = inject(Router);

  switch (store.session()?.status) {
    case 'MFA_PENDING':
      return true;
    case 'ACTIVE':
      return router.parseUrl('/console');
    case 'LOCKED':
      return router.parseUrl(LOCK_URL);
    default:
      return router.parseUrl(SIGN_IN_URL);
  }
};

export const globalAdminGuard: CanActivateFn = (
  _route,
  state,
): boolean | UrlTree => {
  const router = inject(Router);
  const returnRoute = inject(SessionReturnRouteService);
  const { user, locked } = resolveSessionContext();

  if (locked) {
    returnRoute.remember(state.url);
    return router.parseUrl(LOCK_URL);
  }
  if (!user || user.status !== 'ACTIVE') {
    return router.parseUrl(SIGN_IN_URL);
  }
  if (user.role === 'ADMIN') return true;
  return router.parseUrl('/orders');
};
