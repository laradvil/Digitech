import { inject } from '@angular/core';
import type { ActiveSessionState, User } from '@console/domain';

import { AuthRepo } from '../repos/auth.repo';
import { AuthSessionStore } from '../stores/auth-session.store';

export interface ResolvedSessionContext {
  readonly user: User | null;
  readonly locked: boolean;
}

/**
 * Resolves the current session context from the shared Phase 00 session
 * store (populated by the `Phase00AuthRepo` sign-in flow and revalidated
 * at startup), falling back to the legacy `AuthRepo` user only when no
 * Phase 00 session exists (preserved legacy console behaviour).
 *
 * This is the single Phase 00-first resolution used by the route guards
 * and by shell consumers (redirect effect, access service, topbar), so
 * a Phase 00 `ACTIVE` session is never invisible to a consumer that
 * only knew how to read the legacy user.
 */
export function resolveSessionContext(): ResolvedSessionContext {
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
 * Maps an `ACTIVE` session state to the legacy `User` view consumers
 * evaluate. The session is trusted; remaining display fields are
 * convenience only (the trusted boundary owns identity).
 */
export function activeSessionToUser(session: ActiveSessionState): User {
  const actor = session.actor;
  const isGlobal = actor.scope === 'GLOBAL';
  return {
    // The actor id (not the opaque session id): access evaluators and
    // providers resolve the actor from the store by `User.id`.
    id: actor.userId,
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
