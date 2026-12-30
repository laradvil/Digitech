import { computed, inject, Service } from '@angular/core';
import type { ConsolePermissionInput } from '@console/domain';
import type { AccessPermission, UserRole, WorkspaceId } from '@console/domain';
import { toAccessPermission } from '@console/domain/access-policy';
import { DEFAULT_WORKSPACE_ID } from '@console/domain/constants';

import { AuthRepo } from '../repos/auth.repo';
import { AccessEvaluator } from './access-evaluator.service';

@Service({ autoProvided: false })
export class RoleAccessService {
  private readonly auth = inject(AuthRepo);
  private readonly evaluator = inject(AccessEvaluator);

  readonly role = computed<UserRole | null>(
    () => this.auth.currentUser()?.role ?? null,
  );

  readonly activeWorkspaceId = computed<WorkspaceId | null>(() => {
    const user = this.auth.currentUser();
    if (!user) return null;
    return (
      this.auth.activeWorkspaceId?.() ??
      user.workspaceId ??
      DEFAULT_WORKSPACE_ID
    );
  });

  readonly permissions = computed<ReadonlySet<AccessPermission>>(() => {
    this.auth.sessionRevision?.();
    return this.evaluator.permissionsFor(
      this.auth.currentUser(),
      this.activeWorkspaceId(),
    );
  });

  can(permission: ConsolePermissionInput): boolean {
    return this.permissions().has(toAccessPermission(permission));
  }

  landingRoute(): string {
    return this.evaluator.landingRouteFor(
      this.auth.currentUser(),
      this.activeWorkspaceId(),
    );
  }
}
