import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  CreateOrder,
  Order,
  OrderQuery,
  OrderStats,
  PaginatedOrder,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

import { OrderRepo } from '../../repos/order.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockOrderRepo extends MockBase implements OrderRepo {
  list(
    query: OrderQuery,
    opts?: RepoRequestOptions,
  ): Promise<PaginatedOrder> {
    return this.respondInPromise(
      () => this.db.getOrders(query, this.actor),
      opts?.signal,
    );
  }

  stats(query: OrderQuery, opts?: RepoRequestOptions): Promise<OrderStats> {
    return this.respondInPromise(
      () => this.db.getOrderStats(query, this.actor),
      opts?.signal,
    );
  }

  create(input: CreateOrder): Promise<Order> {
    return this.respondInPromise(() =>
      this.db.createPendingOrder(input, this.actor),
    );
  }

  updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    return this.respondInPromise(() =>
      this.db.updateOrdersStatus(input, this.actor),
    );
  }
}
