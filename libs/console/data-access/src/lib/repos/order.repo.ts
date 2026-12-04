import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  CreateOrder,
  Order,
  OrderQuery,
  OrderStats,
  PaginatedOrder,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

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
  abstract updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]>;
}
