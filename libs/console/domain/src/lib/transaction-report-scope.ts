import type { AccessPermission, User, WorkspaceId } from '@lib/shared-domain';

export type TransactionReportScope =
  | { readonly kind: 'denied' }
  | {
      readonly kind: 'cashier';
      readonly workspaceId: WorkspaceId;
      readonly cashierId: string;
      readonly todayOnly: true;
    }
  | {
      readonly kind: 'workspace';
      readonly workspaceId: WorkspaceId;
      readonly todayOnly: false;
    };

/**
 * Resolve a report read scope from the trusted actor, active workspace, and
 * effective grants. Repository implementations must call this at each read.
 */
export function resolveTransactionReportScope(params: {
  readonly actor: User | null | undefined;
  readonly activeWorkspaceId: WorkspaceId | null;
  readonly permissions: ReadonlySet<AccessPermission>;
}): TransactionReportScope {
  const { actor, activeWorkspaceId, permissions } = params;
  if (
    !actor ||
    actor.status !== 'ACTIVE' ||
    !permissions.has('reports:read') ||
    activeWorkspaceId === null
  ) {
    return { kind: 'denied' };
  }

  if (actor.role === 'ADMIN') {
    return {
      kind: 'workspace',
      workspaceId: activeWorkspaceId,
      todayOnly: false,
    };
  }

  if (actor.workspaceId !== activeWorkspaceId) {
    return { kind: 'denied' };
  }

  if (actor.role !== 'CASHIER' && permissions.has('orders:filter-any-date')) {
    return {
      kind: 'workspace',
      workspaceId: activeWorkspaceId,
      todayOnly: false,
    };
  }

  // Without an explicit workspace-wide date grant, reads stay self-scoped and Today-only.
  return {
    kind: 'cashier',
    workspaceId: activeWorkspaceId,
    cashierId: actor.id,
    todayOnly: true,
  };
}
