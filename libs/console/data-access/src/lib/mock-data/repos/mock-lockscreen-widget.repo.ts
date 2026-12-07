import { Injectable } from '@angular/core';
import { RepositoryError } from '@lib/shared-data-access';
import type { OrderQuery } from '@lib/shared-domain';

import type {
  LockScreenWidgetData,
  LockScreenWidgetRepo,
} from '../../repos/lockscreen-widget.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockLockScreenWidgetRepo
  extends MockBase
  implements LockScreenWidgetRepo
{
  getForCurrentUser(): Promise<LockScreenWidgetData> {
    const actorId = this.actor?.id ?? null;
    return this.respondInPromise(() => {
      if (!actorId || this.actor?.id !== actorId) {
        throw new RepositoryError(
          'UNAUTHENTICATED',
          'The signed-in user changed before widget data loaded.',
        );
      }
      const actor = this.db.storeContext.requireUser(
        this.db.getUser(actorId),
      );
      const workspaceId = this.db.storeContext.resolveActorWorkspaceId(actor);
      const canReadOrders = this.db.hasPermission(
        actor,
        'orders:read',
        workspaceId,
      );
      const now = this.db.storeContext.nowDate();
      const from = new Date(now.getTime());
      from.setHours(0, 0, 0, 0);
      const to = new Date(now.getTime());
      to.setHours(23, 59, 59, 999);
      const query: OrderQuery = {
        search: '',
        // `orders:read` is workspace scoped. `getOrders` applies the same
        // write and date restrictions as the regular orders boundary.
        cashierId: '',
        status: 'PENDING',
        pageIndex: 0,
        pageSize: 5,
        sort: 'time-desc',
        dateFrom: from.toISOString(),
        dateTo: to.toISOString(),
      };

      const activeOrders =
        canReadOrders &&
        this.db.hasPermission(actor, 'widgets:active-orders:read', workspaceId)
          ? this.db.getOrders(query, actor).items
          : [];

      const paidStats =
        canReadOrders &&
        this.db.hasPermission(actor, 'widgets:shift-summary:read', workspaceId)
          ? this.db.getOrderStats({ ...query, status: 'PAID' }, actor)
          : null;

      const todayShiftSummary = paidStats
        ? {
            paidOrders: paidStats.completed,
            sales: paidStats.totalVolume,
            averageTicket:
              paidStats.completed > 0
                ? paidStats.totalVolume / paidStats.completed
                : 0,
          }
        : null;

      return { activeOrders, todayShiftSummary };
    });
  }
}
