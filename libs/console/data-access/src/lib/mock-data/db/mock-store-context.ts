import {
  AuthorizationSnapshot,
  ConsolePermissionInput,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  isActorWorkspaceAuthorized,
} from '@lib/console-domain';
import { RepositoryError } from '@lib/shared-data-access';
import {
  AccessPermission,
  DEFAULT_WORKSPACE_ID,
  Id,
  Order,
  User,
  WorkspaceId,
} from '@lib/shared-domain';
import { ObjectUtil, TimeUtil } from '@lib/shared-utils';

export class MockStoreContext {
  private seq: number;
  private selectedAdminWorkspaceId: WorkspaceId | null = null;

  constructor(
    readonly users: User[],
    private readonly clock: () => Date,
    initialSeq = 1000,
    private readonly onMutate?: () => void,
    private readonly getAuthSnapshot?: () => Omit<
      AuthorizationSnapshot,
      'activeWorkspaceId'
    >,
  ) {
    this.seq = initialSeq;
  }

  get currentSeq(): number {
    return this.seq;
  }

  setSeq(seq: number): void {
    this.seq = seq;
  }

  now(): string {
    return TimeUtil.toUTCNoMs(this.clock());
  }

  nowDate(): Date {
    return this.clock();
  }

  nextId(prefix: string): Id {
    return `${prefix}-${++this.seq}`;
  }

  persist(): void {
    this.onMutate?.();
  }

  must<T extends { id: Id }>(list: readonly T[], id: Id, label: string): T {
    const found = list.find((x) => x.id === id);
    if (!found) {
      throw new RepositoryError('NOT_FOUND', `${label} "${id}" not found`);
    }
    return found;
  }

  /** Re-read the actor from the store so a stale client copy can never grant a role. */
  actorFromStore(actor: User | null): User | null {
    return actor ? (this.users.find((u) => u.id === actor.id) ?? null) : null;
  }

  requireUser(actor: User | null): User {
    const user = this.actorFromStore(actor);
    if (!user) {
      throw new RepositoryError('UNAUTHENTICATED', 'Sign in to do this');
    }
    if (user.status !== 'ACTIVE') {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        'Active account required to do this',
      );
    }
    return user;
  }

  resolveActorWorkspaceId(
    actor: Pick<User, 'role' | 'workspaceId'>,
  ): WorkspaceId {
    return actor.role === 'ADMIN'
      ? (this.selectedAdminWorkspaceId ?? DEFAULT_WORKSPACE_ID)
      : (actor.workspaceId ?? DEFAULT_WORKSPACE_ID);
  }

  setActiveWorkspace(workspaceId: WorkspaceId): void {
    this.selectedAdminWorkspaceId = workspaceId;
  }

  snapshotForActor(
    actor: User | null,
    activeWorkspaceId?: WorkspaceId | null,
  ): AuthorizationSnapshot {
    const base = this.getAuthSnapshot?.() ?? {
      roles: [],
      grants: [],
      assignments: [],
    };
    const resolvedWorkspaceId =
      activeWorkspaceId !== undefined
        ? activeWorkspaceId
        : actor
          ? this.resolveActorWorkspaceId(actor)
          : null;
    return {
      ...base,
      activeWorkspaceId: resolvedWorkspaceId,
    };
  }

  evaluatePermissions(
    actor: User | null,
    activeWorkspaceId?: WorkspaceId | null,
  ): ReadonlySet<AccessPermission> {
    const fresh = this.actorFromStore(actor);
    if (!fresh) return new Set();
    if (
      fresh.role === 'ADMIN' &&
      activeWorkspaceId !== undefined &&
      activeWorkspaceId !== this.resolveActorWorkspaceId(fresh)
    ) return new Set();
    return evaluateUserPermissions(
      fresh,
      this.snapshotForActor(fresh, activeWorkspaceId),
    );
  }

  hasPermission(
    actor: User | null,
    permission: ConsolePermissionInput,
    activeWorkspaceId?: WorkspaceId | null,
  ): boolean {
    const fresh = this.actorFromStore(actor);
    if (!fresh) return false;
    if (
      fresh.role === 'ADMIN' &&
      activeWorkspaceId !== undefined &&
      activeWorkspaceId !== this.resolveActorWorkspaceId(fresh)
    ) return false;
    return hasEvaluatedPermission(
      fresh,
      this.snapshotForActor(fresh, activeWorkspaceId),
      permission,
    );
  }

  requirePermission(
    actor: User | null,
    permission: ConsolePermissionInput,
    message = 'You do not have permission to perform this action.',
    targetWorkspaceId?: WorkspaceId | null,
  ): User {
    const user = this.requireUser(actor);
    const activeWorkspaceId =
      targetWorkspaceId !== undefined
        ? targetWorkspaceId
        : this.resolveActorWorkspaceId(user);
    if (
      targetWorkspaceId !== undefined &&
      (!isActorWorkspaceAuthorized(user, targetWorkspaceId) ||
        (user.role === 'ADMIN' &&
          targetWorkspaceId !== this.resolveActorWorkspaceId(user)))
    ) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Cross-workspace access is forbidden.',
      );
    }
    if (
      !hasEvaluatedPermission(
        user,
        this.snapshotForActor(user, activeWorkspaceId),
        permission,
      )
    ) {
      throw new RepositoryError('FORBIDDEN', message);
    }
    return user;
  }

  requireWorkspaceMatch(
    actor: User,
    recordWorkspaceId: WorkspaceId | undefined,
  ): void {
    const scoped = recordWorkspaceId ?? DEFAULT_WORKSPACE_ID;
    if (!isActorWorkspaceAuthorized(actor, scoped)) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Cross-workspace access is forbidden.',
      );
    }
    if (
      actor.role === 'ADMIN' &&
      scoped !== this.resolveActorWorkspaceId(actor)
    ) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Record belongs to another workspace.',
      );
    }
  }

  requireManagement(
    actor: User | null,
    permission: 'catalog:manage' | 'images:manage' = 'catalog:manage',
  ): User {
    return this.requirePermission(actor, permission, 'Admins and owners only');
  }

  requireCashier(actor: User | null): User {
    return this.requirePermission(actor, 'orders:write', 'Cashiers only');
  }

  requireOrderViewer(actor: User | null): User {
    return this.requirePermission(
      actor,
      'orders:read',
      'Orders access is not available to this user',
    );
  }

  requireOrderAssignment(
    cashier: User,
    order: Pick<Order, 'cashierId' | 'workspaceId'>,
  ): void {
    this.requireWorkspaceMatch(cashier, order.workspaceId);
    if (order.cashierId !== cashier.id) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Order is assigned to another cashier.',
      );
    }
  }

  getUser(id: Id): User {
    return ObjectUtil.copy(this.must(this.users, id, 'User'));
  }

  resolveUserHandle(id: Id): string {
    return this.users.find((u) => u.id === id)?.handle ?? id;
  }
}
