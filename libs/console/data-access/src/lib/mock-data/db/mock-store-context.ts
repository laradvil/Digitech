import type { ConsoleCapability } from '@lib/console-domain';
import { hasCapability } from '@lib/console-domain';
import { RepositoryError } from '@lib/shared-data-access';
import type { Id, Order, User } from '@lib/shared-domain';
import { ObjectUtil, TimeUtil } from '@lib/shared-utils';

export class MockStoreContext {
  private seq: number;

  constructor(
    readonly users: User[],
    private readonly clock: () => Date,
    initialSeq = 1000,
    private readonly onMutate?: () => void,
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
    return user;
  }

  requireManagement(
    actor: User | null,
    capability: 'catalog.manage' | 'images.manage' = 'catalog.manage',
  ): User {
    return this.requireCapability(actor, capability, 'Admins and owners only');
  }

  requireCashier(actor: User | null): User {
    return this.requireCapability(actor, 'orders.write', 'Cashiers only');
  }

  requireOrderViewer(actor: User | null): User {
    return this.requireCapability(
      actor,
      'orders.read',
      'Orders access is not available to this user',
    );
  }

  requireOrderAssignment(cashier: User, order: Pick<Order, 'cashierId'>): void {
    if (order.cashierId !== cashier.id) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Order is assigned to another cashier.',
      );
    }
  }

  private requireCapability(
    actor: User | null,
    capability: ConsoleCapability,
    message: string,
  ): User {
    const user = this.requireUser(actor);
    if (!hasCapability(user.role, capability)) {
      throw new RepositoryError('FORBIDDEN', message);
    }
    return user;
  }

  getUser(id: Id): User {
    return ObjectUtil.copy(this.must(this.users, id, 'User'));
  }

  resolveUserHandle(id: Id): string {
    return this.users.find((u) => u.id === id)?.handle ?? id;
  }
}
