import { Injectable, Signal, signal } from '@angular/core';
import { OrderRepo, RepoRequestOptions } from '@console/data-access';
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
} from '@console/domain';

import { MockBaseRepo } from './mock-base.repo';

@Injectable()
export class MockOrderRepo extends MockBaseRepo implements OrderRepo {
  private readonly revision = signal(0);
  readonly ordersRevision: Signal<number> = this.revision.asReadonly();

  private bumpOrdersRevision(): void {
    this.revision.update((value) => value + 1);
  }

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
    return this.respondInPromise(() => {
      const created = this.db.createPendingOrder(input, this.actor);
      this.bumpOrdersRevision();
      return created;
    });
  }

  completePayment(input: PaymentRequest): Promise<PaymentCompletion> {
    return this.respondInPromise(() => {
      const completion = this.db.completePayment(input, this.actor);
      this.bumpOrdersRevision();
      return completion;
    });
  }

  completeCashPayments(orderIds: readonly Id[]): Promise<PaymentCompletion[]> {
    return this.respondInPromise(() => {
      const completions = this.db.completeCashPayments(orderIds, this.actor);
      this.bumpOrdersRevision();
      return completions;
    });
  }

  updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    return this.respondInPromise(() => {
      const updated = this.db.updateOrdersStatus(input, this.actor);
      this.bumpOrdersRevision();
      return updated;
    });
  }
}
