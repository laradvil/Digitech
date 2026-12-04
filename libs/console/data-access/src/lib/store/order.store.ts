import { computed, inject, Service, signal } from '@angular/core';
import {
  CreateOrder,
  Order,
  OrderQuery,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

import { OrderRepo } from '../repos/order.repo';
import { ItemsStore } from './items.store';

@Service()
export class OrderStore extends ItemsStore<Order, OrderQuery> {
  readonly #repo = inject(OrderRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: async (opts) => await this.#repo.list(opts.params),
      query: signal<OrderQuery>({
        search: '',
        cashierId: '',
        pageIndex: 0,
        pageSize: 5,
        sort: 'createdAt',
      }),
    });
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();

  readonly hasActiveQuery = computed(() => {
    const query = this.query();
    return query.search.trim() || query.cashierId.length > 0;
  });

  reloadItems(): void {
    this._resource.reload();
  }

  async addItem(item: CreateOrder) {
    const newItem = await this.#repo.create(item);
    this.create(newItem);
    return newItem;
  }

  async updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    const orders = await this.#repo.updateOrdersStatus(input);
    const updatesById = new Map(orders.map((x) => [x.id, x]));
    if (!this._resource.hasValue()) return [];
    this._resource.update((resource) => {
      const items = resource.items.map(
        (item) => updatesById.get(item.id) ?? item,
      );
      return { ...resource, items };
    });
    return orders;
  }
}
