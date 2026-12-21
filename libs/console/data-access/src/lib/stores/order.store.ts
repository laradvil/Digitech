import {
  computed,
  inject,
  ResourceRef,
  resource,
  Service,
  Signal,
  signal,
} from '@angular/core';
import {
  CreateOrder,
  Id,
  Order,
  OrderQuery,
  OrderStats,
  PaymentCompletion,
  PaymentRequest,
  UpdateOrdersStatus,
} from '@console/domain';

import { OrderRepo } from '../repos/order.repo';
import { AuthSessionStore } from './auth-session.store';
import { ItemsStore } from './items.store';
import { activeSessionToUser } from '../access/session-context';
import { AuthRepo } from '../repos/auth.repo';

const EMPTY_ORDER_STATS: OrderStats = {
  active: 0,
  completed: 0,
  canceled: 0,
  totalVolume: 0,
};

@Service({ autoProvided: false })
export class OrderStore extends ItemsStore<Order, OrderQuery> {
  readonly #repo = inject(OrderRepo);
  readonly statsResource: ResourceRef<OrderStats>;
  readonly stats: Signal<OrderStats>;

  constructor() {
    const auth = inject(AuthRepo);
    const sessionStore = inject(AuthSessionStore);
    // Sensitive background refreshes (list + stats) pause while the
    // Phase 00 lock overlay is open and resume automatically on unlock.
    // Identity is Phase 00-first (the Phase 00 store, legacy fallback
    // only when no Phase 00 session exists) - never legacy-only, which
    // left a Phase 00 session's orders surface empty.
    const currentUser = computed(() => {
      const session = sessionStore.session();
      if (session) {
        return session.status === 'ACTIVE'
          ? activeSessionToUser(session)
          : null;
      }
      return auth.currentUser();
    });
    const isAuthenticated = computed(
      () =>
        currentUser() !== null &&
        sessionStore.backgroundRefreshEnabled(),
    );
    super({
      debounceTime: 200,
      loader: ({ params, abortSignal }) =>
        this.#repo.list(params, { signal: abortSignal }),
      enabled: isAuthenticated,
      query: signal<OrderQuery>({
        search: '',
        cashierId: '',
        status: 'PENDING',
        pageIndex: 0,
        pageSize: 10,
        sort: 'time-desc',
      }),
    });
    this.statsResource = resource<OrderStats, OrderQuery | undefined>({
      params: () =>
        isAuthenticated() ? this._debouncedQuery.value() : undefined,
      loader: ({ params, abortSignal }) =>
        this.#repo.stats(params, { signal: abortSignal }),
      defaultValue: EMPTY_ORDER_STATS,
    });
    this.stats = computed(() =>
      !this.statsResource.error() && this.statsResource.hasValue()
        ? this.statsResource.value()
        : EMPTY_ORDER_STATS,
    );
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();

  readonly hasActiveQuery = computed(() => {
    const query = this.query();
    return Boolean(query.search.trim() || query.cashierId.length > 0);
  });

  reloadStats(): void {
    this.statsResource.reload();
  }

  refreshWorkspaceData(): void {
    const queryChanged = this.resetQuery();
    this.clear();
    this.statsResource.value.set(EMPTY_ORDER_STATS);
    if (!queryChanged) {
      this.reload();
      this.statsResource.reload();
    }
  }

  clearWorkspaceData(): void {
    this.clear();
    this.statsResource.value.set(EMPTY_ORDER_STATS);
  }

  reloadAll(): void {
    this.reload();
    this.reloadStats();
  }

  async addItem(item: CreateOrder): Promise<Order> {
    const newItem = await this.#repo.create(item);
    this.reloadAll();
    return newItem;
  }

  async updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    const orders = await this.#repo.updateOrdersStatus(input);
    this.reloadAll();
    return orders;
  }

  async completePayment(input: PaymentRequest): Promise<PaymentCompletion> {
    const completion = await this.#repo.completePayment(input);
    this.reloadAll();
    return completion;
  }

  async completeCashPayments(
    orderIds: readonly Id[],
  ): Promise<PaymentCompletion[]> {
    const completions = await this.#repo.completeCashPayments(orderIds);
    this.reloadAll();
    return completions;
  }
}
