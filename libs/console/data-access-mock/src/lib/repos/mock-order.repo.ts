import { Injectable } from '@angular/core';
import { OrderRepo, RepoRequestOptions } from '@lib/console-data-access';
import type {
  CreateOrder,
  Id,
  Order,
  OrderQuery,
  OrderStats,
  PaymentCompletion,
  PaymentRequest,
  PaginatedOrder,
  UpdateOrdersStatus,
} from '@lib/console-domain';

import { MockBaseRepo } from './mock-base.repo';

@Injectable()
export class MockOrderRepo extends MockBaseRepo implements OrderRepo {
  list(query: OrderQuery, opts?: RepoRequestOptions): Promise<PaginatedOrder> {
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

  completePayment(input: PaymentRequest): Promise<PaymentCompletion> {
    return this.respondInPromise(() =>
      this.db.completePayment(input, this.actor),
    );
  }

  completeCashPayments(orderIds: readonly Id[]): Promise<PaymentCompletion[]> {
    return this.respondInPromise(() =>
      this.db.completeCashPayments(orderIds, this.actor),
    );
  }

  updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    return this.respondInPromise(() =>
      this.db.updateOrdersStatus(input, this.actor),
    );
  }
}
