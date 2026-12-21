import { computed, inject, Service } from '@angular/core';
import {
  type ConsolePermissionInput,
  toAccessPermission,
} from '@console/domain';
import {
  type AccessPermission,
  DEFAULT_WORKSPACE_ID,
  type User,
  type UserRole,
  type WorkspaceId,
} from '@console/domain';

import { AuthRepo } from '../repos/auth.repo';
import { AuthSessionStore } from '../stores/auth-session.store';
import { AccessEvaluator } from './access-evaluator.service';
import { activeSessionToUser } from './session-context';

/**
 * Phase 00-first access resolution: when a Phase 00 session exists it
 * is the only source (mirroring `resolveSessionContext` in the guards);
 * the legacy `AuthRepo` user is consulted only when no Phase 00 session
 * has been established (preserved legacy console behaviour).
 */
@Service({ autoProvided: false })
export class RoleAccessService {
  private readonly auth = inject(AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly evaluator = inject(AccessEvaluator);

  private readonly resolvedUser = computed<User | null>(() => {
    this.auth.sessionRevision?.();
    const session = this.store.session();
    if (session) {
      return session.status === 'ACTIVE'
        ? activeSessionToUser(session)
        : null;
    }
    return this.auth.currentUser();
  });

  readonly role = computed<UserRole | null>(
    () => this.resolvedUser()?.role ?? null,
  );

  readonly activeWorkspaceId = computed<WorkspaceId | null>(() => {
    const user = this.resolvedUser();
    if (!user) return null;
    const session = this.store.session();
    if (session) {
      // The session's selected workspace is context for a global ADMIN
      // (whose user.workspaceId is null), so it takes precedence.
      const selected =
        session.status === 'ACTIVE' || session.status === 'LOCKED'
          ? session.activeWorkspaceId
          : null;
      return selected ?? user.workspaceId ?? DEFAULT_WORKSPACE_ID;
    }
    return (
      this.auth.activeWorkspaceId?.() ??
      user.workspaceId ??
      DEFAULT_WORKSPACE_ID
    );
  });

  readonly permissions = computed<ReadonlySet<AccessPermission>>(() => {
    this.auth.sessionRevision?.();
    return this.evaluator.permissionsFor(
      this.resolvedUser(),
      this.activeWorkspaceId(),
    );
  });

  can(permission: ConsolePermissionInput): boolean {
    return this.permissions().has(toAccessPermission(permission));
  }

  landingRoute(): string {
    return this.evaluator.landingRouteFor(
      this.resolvedUser(),
      this.activeWorkspaceId(),
    );
  }
}
