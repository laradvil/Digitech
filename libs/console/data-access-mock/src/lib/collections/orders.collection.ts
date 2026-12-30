import { parseOrThrowRepoError, RepoError } from '@console/data-access';
import {
  calculateOrderTotals,
  CreateOrder,
  CreateOrderSchema,
  DEFAULT_WORKSPACE_ID,
  Id,
  Order,
  OrderQuery,
  OrderQuerySchema,
  OrderStats,
  PaginatedOrder,
  Product,
  UpdateOrdersStatus,
  UpdateOrdersStatusSchema,
  User,
  WorkspaceId,
} from '@console/domain';
import { ObjectUtil } from '@shared/utils';

import { MockDataStoreContext } from './mock-data-store-context';
import { paginate } from './paginate';

export class MockOrdersCollection {
  constructor(
    public items: Order[],
    private readonly ctx: MockDataStoreContext,
    private readonly getProducts: () => readonly Product[],
  ) {}

  list(query: OrderQuery, actor: User | null = null): PaginatedOrder {
    const { query: q, workspaceId } = this.queryForViewer(query, actor);
    const filtered = this.filterBase(q, workspaceId).filter(
      (order) => !q.status || order.status === q.status,
    );
    const sorted = this.sortOrders(filtered, q.sort).map((order) =>
      this.withCashierName(order),
    );
    return paginate(sorted, q.pageIndex, q.pageSize);
  }

  stats(query: OrderQuery, actor: User | null = null): OrderStats {
    const { query: q, workspaceId } = this.queryForViewer(query, actor);
    const base = this.filterBase(q, workspaceId);
    let active = 0;
    let completed = 0;
    let canceled = 0;
    let totalVolume = 0;
    for (const order of base) {
      if (order.status === 'PENDING') active++;
      else if (order.status === 'PAID') completed++;
      else if (order.status === 'CANCELED') canceled++;
      if (!q.status || order.status === q.status) {
        totalVolume += order.total;
      }
    }
    return { active, completed, canceled, totalVolume };
  }

  createPending(input: CreateOrder, actor: User | null = null): Order {
    const cashier = this.ctx.requireCashier(actor);
    const validatedInput = parseOrThrowRepoError(CreateOrderSchema, input);
    if (validatedInput.cashierId && validatedInput.cashierId !== cashier.id) {
      throw new RepoError(
        'FORBIDDEN',
        'Cashiers can only assign orders to themselves.',
      );
    }
    const productsById = new Map(
      this.getProducts().map((product) => [product.id, product] as const),
    );
    const workspaceId = this.ctx.resolveActorWorkspaceId(cashier);
    const requestedQuantities = new Map<Id, number>();
    for (const item of validatedInput.items) {
      const product = productsById.get(item.productId);
      if (
        !product ||
        product.workspaceId !== workspaceId ||
        !product.isActive
      ) {
        throw new RepoError(
          'NOT_FOUND',
          `Product ${item.productId} is no longer available.`,
        );
      }
      if (item.name !== product.name || item.unitPrice !== product.price) {
        throw new RepoError(
          'CONFLICT',
          `Product ${item.productId} changed. Review the current catalog price and try again.`,
        );
      }
      requestedQuantities.set(
        item.productId,
        (requestedQuantities.get(item.productId) ?? 0) + item.quantity,
      );
    }
    for (const [productId, quantity] of requestedQuantities) {
      const product = productsById.get(productId);
      if (product && quantity > product.stock) {
        throw new RepoError(
          'CONFLICT',
          `Product ${productId} stock changed. Review the cart quantities and try again.`,
        );
      }
    }
    const items = validatedInput.items.map((item) => ({
      ...item,
      subtotal: item.unitPrice * item.quantity,
    }));
    const totals = calculateOrderTotals(
      items.map(({ unitPrice, quantity }) => ({ unitPrice, quantity })),
      validatedInput.discount ?? 0,
      validatedInput.taxRatePercent,
    );
    const now = this.ctx.now();
    const created: Order = {
      id: this.ctx.nextId('ord'),
      workspaceId,
      customerName: validatedInput.customerName?.trim() || undefined,
      cashierId: cashier.id,
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      taxRatePercent: totals.taxRatePercent,
      total: totals.total,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    this.items = [created, ...this.items];
    this.ctx.persist();
    return ObjectUtil.copy(this.withCashierName(created));
  }

  updateStatus(input: UpdateOrdersStatus, actor: User | null = null): Order[] {
    const cashier = this.ctx.requireCashier(actor);
    const validated = parseOrThrowRepoError(UpdateOrdersStatusSchema, input);
    const selectedIds = new Set(validated.orderIds);
    const selectedOrders = this.items.filter((order) =>
      selectedIds.has(order.id),
    );
    if (selectedOrders.length !== selectedIds.size) {
      throw new RepoError(
        'NOT_FOUND',
        'One or more orders could not be found.',
      );
    }
    for (const order of selectedOrders) {
      this.ctx.requireOrderAssignment(cashier, order);
    }
    const normalizedCancelReason = validated.cancelReason?.trim();
    if (!normalizedCancelReason) {
      throw new RepoError('VALIDATION', 'A cancellation reason is required.');
    }
    const now = this.ctx.now();
    const updates = selectedOrders.map((order): Order => {
      if (order.status !== 'PENDING') {
        throw new RepoError(
          'VALIDATION',
          `Order ${order.id} cannot transition from ${order.status} to ${validated.status}.`,
        );
      }
      return {
        ...order,
        status: 'CANCELED',
        updatedAt: now,
        cancelReason: normalizedCancelReason,
      };
    });
    const updatesById = new Map(updates.map((order) => [order.id, order]));
    this.items = this.items.map((order) => updatesById.get(order.id) ?? order);
    this.ctx.persist();
    return ObjectUtil.copy(updates.map((order) => this.withCashierName(order)));
  }

  private filterBase(q: OrderQuery, workspaceId: WorkspaceId): Order[] {
    const fromMs = q.dateFrom ? Date.parse(q.dateFrom) : null;
    const toMs = q.dateTo ? Date.parse(q.dateTo) : null;
    return this.items.filter((item) => {
      if ((item.workspaceId ?? DEFAULT_WORKSPACE_ID) !== workspaceId) {
        return false;
      }
      if (q.cashierId && item.cashierId !== q.cashierId) {
        return false;
      }
      if (q.search) {
        const matchesCustomer =
          item.customerName?.toLowerCase().includes(q.search) ?? false;
        const matchesId = item.id.toLowerCase().includes(q.search);
        if (!matchesCustomer && !matchesId) return false;
      }
      if (fromMs !== null || toMs !== null) {
        const createdMs = Date.parse(item.createdAt);
        if (fromMs !== null && createdMs < fromMs) return false;
        if (toMs !== null && createdMs > toMs) return false;
      }
      return true;
    });
  }

  private queryForViewer(
    query: OrderQuery,
    actor: User | null,
  ): { query: OrderQuery; workspaceId: WorkspaceId } {
    const user = this.ctx.requireOrderViewer(actor);
    const workspaceId = this.ctx.resolveActorWorkspaceId(user);
    const validated = parseOrThrowRepoError(OrderQuerySchema, query);
    const scoped = this.ctx.hasPermission(user, 'orders:write', workspaceId)
      ? { ...validated, cashierId: user.id }
      : validated;
    if (this.ctx.hasPermission(user, 'orders:filter-any-date', workspaceId)) {
      return { query: scoped, workspaceId };
    }
    const now = new Date(this.ctx.now());
    const dateFrom = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );
    const dateTo = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );
    return {
      query: {
        ...scoped,
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
      },
      workspaceId,
    };
  }

  private sortOrders(
    list: readonly Order[],
    sort: OrderQuery['sort'],
  ): Order[] {
    return [...list].sort((a, b) => {
      if (sort === 'time-asc') {
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      }
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }

  private withCashierName(order: Order): Order {
    return {
      ...order,
      cashierName:
        order.cashierName ?? this.ctx.resolveUserHandle(order.cashierId),
    };
  }
}
