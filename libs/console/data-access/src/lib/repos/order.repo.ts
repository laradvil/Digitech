import { Signal } from '@angular/core';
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

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class OrderRepo {
  /**
   * Monotonic revision bumped whenever orders change (created, paid,
   * canceled, status-updated) so consumers can refresh live-updating
   * lists/stats without manual reloads. Initial value is arbitrary;
   * only changes matter.
   */
  abstract readonly ordersRevision: Signal<number>;

  abstract list(
    query: OrderQuery,
    opts?: RepoRequestOptions,
  ): Promise<PaginatedOrder>;
  abstract stats(
    query: OrderQuery,
    opts?: RepoRequestOptions,
  ): Promise<OrderStats>;
  abstract create(input: CreateOrder): Promise<Order>;
  abstract completePayment(input: PaymentRequest): Promise<PaymentCompletion>;
  abstract completeCashPayments(
    orderIds: readonly Id[],
  ): Promise<PaymentCompletion[]>;
  abstract updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]>;
}
