import {
  CreateOrder,
  Order,
  OrderQuery,
  PaginatedOrder,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

export abstract class OrderRepo {
  abstract list(query: OrderQuery): Promise<PaginatedOrder>;
  abstract create(input: CreateOrder): Promise<Order>;
  abstract updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]>;
}
