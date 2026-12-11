import { inject, Injectable } from '@angular/core';
import { AccessEvaluator } from '@lib/console-data-access';
import {
  ConsolePermissionInput,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  resolveLandingRoute,
} from '@lib/console-domain';
import type { AccessPermission, User, WorkspaceId } from '@lib/console-domain';

import { MOCK_DATABASE } from '../mock-database';

@Injectable()
export class MockAccessEvaluator extends AccessEvaluator {
  private readonly db = inject(MOCK_DATABASE);

  permissionsFor(
    actor: User | null,
    workspaceId: WorkspaceId | null,
  ): ReadonlySet<AccessPermission> {
    if (!actor) return new Set();
    const fresh = this.db.storeContext.actorFromStore(actor);
    if (!fresh) return new Set();
    return evaluateUserPermissions(
      fresh,
      this.db.storeContext.snapshotForActor(fresh, workspaceId),
    );
  }

  can(
    actor: User | null,
    workspaceId: WorkspaceId | null,
    permission: ConsolePermissionInput,
  ): boolean {
    if (!actor) return false;
    const fresh = this.db.storeContext.actorFromStore(actor);
    if (!fresh) return false;
    return hasEvaluatedPermission(
      fresh,
      this.db.storeContext.snapshotForActor(fresh, workspaceId),
      permission,
    );
  }

  landingRouteFor(actor: User | null, workspaceId: WorkspaceId | null): string {
    return resolveLandingRoute(this.permissionsFor(actor, workspaceId));
  }
}
