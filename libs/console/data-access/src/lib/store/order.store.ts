import { computed, inject, resource, Service, signal } from '@angular/core';
import {
  CreateOrder,
  Id,
  Order,
  OrderQuery,
  OrderStats,
  PaymentCompletion,
  PaymentRequest,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

import { OrderRepo } from '../repos/order.repo';
import { ItemsStore } from './items.store';

@Service({ autoProvided: false })
export class OrderStore extends ItemsStore<Order, OrderQuery> {
  readonly #repo = inject(OrderRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: ({ params, abortSignal }) =>
        this.#repo.list(params, { signal: abortSignal }),
      query: signal<OrderQuery>({
        search: '',
        cashierId: '',
        status: 'PENDING',
        pageIndex: 0,
        pageSize: 10,
        sort: 'time-desc',
      }),
    });
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();
  readonly statsResource = resource<OrderStats, OrderQuery>({
    params: () => this._debouncedQuery.value(),
    loader: ({ params, abortSignal }) =>
      this.#repo.stats(params, { signal: abortSignal }),
    defaultValue: {
      active: 0,
      completed: 0,
      canceled: 0,
      totalVolume: 0,
    },
  });
  readonly stats = computed(this.statsResource.value);

  readonly hasActiveQuery = computed(() => {
    const query = this.query();
    return Boolean(query.search.trim() || query.cashierId.length > 0);
  });

  reloadStats(): void {
    this.statsResource.reload();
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
