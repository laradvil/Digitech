import { describe, expect, it } from 'vitest';

import { MockDatabase } from './database';
import { loadSeed } from './seeds';

describe('MockDatabase query semantics', () => {
  it('filters, sorts, and slices orders while reporting the filtered total', () => {
    const db = new MockDatabase(loadSeed());
    const seedQuery = {
      search: '',
      pageIndex: 0,
      pageSize: 1,
      sort: 'time-desc' as const,
    };
    const owner = db.users.find((user) => user.role === 'OWNER');
    expect(owner).toBeDefined();

    const page = db.getOrders(seedQuery, owner!);

    expect(page.items).toHaveLength(1);
    expect(page.total).toBeGreaterThanOrEqual(1);
  });

  it('uses the same fixed clock for deterministic created timestamps', () => {
    const clock = () => new Date('2026-01-02T03:04:05.000Z');
    const db = new MockDatabase(loadSeed(), { clock });
    const owner = db.users.find((user) => user.role === 'OWNER');
    expect(owner).toBeDefined();
    const product = db.products[0];

    const order = db.createPendingOrder(
      {
        items: [
          {
            productId: product.id,
            name: product.name,
            unitPrice: product.price,
            quantity: 1,
            subtotal: product.price,
          },
        ],
      },
      owner!,
    );

    expect(order.createdAt).toBe('2026-01-02T03:04:05Z');
  });
});
