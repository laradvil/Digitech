import type { ConsolePermissionInput } from '@lib/console-domain';
import type { AccessPermission, User, WorkspaceId } from '@lib/console-domain';

export abstract class AccessEvaluator {
  abstract permissionsFor(
    actor: User | null,
    workspaceId: WorkspaceId | null,
  ): ReadonlySet<AccessPermission>;

  abstract can(
    actor: User | null,
    workspaceId: WorkspaceId | null,
    permission: ConsolePermissionInput,
  ): boolean;

  abstract landingRouteFor(
    actor: User | null,
    workspaceId: WorkspaceId | null,
  ): string;
}
