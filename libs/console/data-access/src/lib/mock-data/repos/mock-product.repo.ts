import { Injectable } from '@angular/core';
import {
  CreateOrder,
  Order,
  OrderQuery,
  PaginatedOrder,
  UpdateOrdersStatus,
} from '@lib/shared-domain';

import { OrderRepo } from '../../repos/order.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockOrderRepo extends MockBase implements OrderRepo {
  list(query: OrderQuery): Promise<PaginatedOrder> {
    return this.respondInPromise(() => {
      console.log('request `list(query)` to DB', query);
      return this.db.getOrders(query, this.actor);
    });
  }

  create(input: CreateOrder): Promise<Order> {
    return this.respondInPromise(() => {
      return this.db.createPendingOrder(input, this.actor);
    });
  }

  updateOrdersStatus(input: UpdateOrdersStatus): Promise<Order[]> {
    return this.respondInPromise(() => {
      return this.db.updateOrdersStatus(input, this.actor);
    });
  }
}
