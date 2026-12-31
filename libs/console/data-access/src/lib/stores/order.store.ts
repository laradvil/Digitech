import {
  computed,
  effect,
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

import { AuthRepo } from '../repos/auth.repo';
import { OrderRepo } from '../repos/order.repo';
import { ItemsStore } from './items.store';

const ORDERS_LOAD_MORE_CHUNK = 10;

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
  readonly #loadedCount = signal(ORDERS_LOAD_MORE_CHUNK);

  /** True while more orders exist beyond the currently loaded window. */
  readonly hasMore = computed(() => this.items().length < this.total());

  constructor() {
    const auth = inject(AuthRepo);
    const isAuthenticated = computed(() => auth.currentUser() !== null);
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
    let previousOrdersRevision = this.#repo.ordersRevision();
    effect(() => {
      const revision = this.#repo.ordersRevision();
      if (revision === previousOrdersRevision) return;
      previousOrdersRevision = revision;
      if (!isAuthenticated()) return;
      this.reloadAll();
    });
  }

  /** Appends the next chunk by growing the loaded window (pageIndex stays 0). */
  loadMore(): void {
    if (this.isLoading() || !this.hasMore()) return;
    this.#loadedCount.update((count) => count + ORDERS_LOAD_MORE_CHUNK);
    this.patchQuery({ pageIndex: 0, pageSize: this.#loadedCount() });
  }

  /** Resets the loaded window to the first chunk (filter/sort/date changes). */
  resetPaging(): void {
    this.#loadedCount.set(ORDERS_LOAD_MORE_CHUNK);
    this.patchQuery({ pageIndex: 0, pageSize: ORDERS_LOAD_MORE_CHUNK });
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
