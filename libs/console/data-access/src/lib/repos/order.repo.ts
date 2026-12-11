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

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class OrderRepo {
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
