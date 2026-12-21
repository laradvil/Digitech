import { inject, Injectable } from '@angular/core';
import {
  AccessEvaluator,
  activeSessionToUser,
  AuthSessionStore,
} from '@console/data-access';
import {
  ConsolePermissionInput,
  createUserRoleAssignmentSeed,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  resolveLandingRoute,
} from '@console/domain';
import type {
  AccessPermission,
  AuthorizationSnapshot,
  User,
  WorkspaceId,
} from '@console/domain';

import { MOCK_DATABASE } from '../mock-database';

/**
 * Dev-mock access evaluator with the Phase 00 actor bridge.
 *
 * The access layer normally re-reads the actor from the legacy store by
 * exact `User.id`; Phase 00 accounts may live only in the Phase 00 auth
 * contracts. When the requested actor is the current `ACTIVE` Phase 00
 * session's actor, the identity is resolved from that session instead
 * (`AuthSessionStore` -> `activeSessionToUser`), and its role assignment
 * is overlaid in-memory from the built-in role for that role/workspace -
 * permissions still come only from the seeded roles/grants, and nothing
 * is written into the legacy store by this resolution.
 */
@Injectable()
export class MockAccessEvaluator extends AccessEvaluator {
  private readonly db = inject(MOCK_DATABASE);
  private readonly sessionStore = inject(AuthSessionStore);

  permissionsFor(
    actor: User | null,
    workspaceId: WorkspaceId | null,
  ): ReadonlySet<AccessPermission> {
    const resolved = this.resolveActor(actor);
    if (!resolved) return new Set();
    return evaluateUserPermissions(
      resolved,
      this.snapshotFor(resolved, workspaceId),
    );
  }

  can(
    actor: User | null,
    workspaceId: WorkspaceId | null,
    permission: ConsolePermissionInput,
  ): boolean {
    const resolved = this.resolveActor(actor);
    if (!resolved) return false;
    return hasEvaluatedPermission(
      resolved,
      this.snapshotFor(resolved, workspaceId),
      permission,
    );
  }

  landingRouteFor(actor: User | null, workspaceId: WorkspaceId | null): string {
    return resolveLandingRoute(this.permissionsFor(actor, workspaceId));
  }

  /** Phase 00 session actor first, then the legacy store. */
  private resolveActor(actor: User | null): User | null {
    if (!actor) return null;
    const session = this.sessionStore.session();
    if (session?.status === 'ACTIVE') {
      const sessionUser = activeSessionToUser(session);
      if (sessionUser.id === actor.id) return sessionUser;
    }
    return this.db.storeContext.actorFromStore(actor);
  }

  /**
   * Legacy snapshot for stored actors; for session-resolved Phase 00
   * actors without a store record, overlay the built-in role assignment so
   * the evaluator can resolve the role (grants are not duplicated).
   */
  private snapshotFor(
    actor: User,
    workspaceId: WorkspaceId | null,
  ): AuthorizationSnapshot {
    const snapshot = this.db.storeContext.snapshotForActor(
      actor,
      workspaceId,
    );
    if (this.db.storeContext.actorFromStore(actor)) return snapshot;
    return {
      ...snapshot,
      assignments: [
        ...snapshot.assignments,
        createUserRoleAssignmentSeed(actor, actor.id, actor.createdAt),
      ],
    };
  }
}
