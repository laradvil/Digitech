import type { Product } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import {
  buildCreateOrderInput,
  calculateNewOrderTotals,
  NewOrderCartLine,
} from './new-order.helpers';

const coffee: Product = {
  id: 'product-coffee',
  workspaceId: 'ws-default',
  categoryIds: [],
  name: 'Coffee',
  sku: 'COFFEE',
  cost: 500,
  price: 2500,
  stock: 10,
  isActive: true,
  imagePath: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('new order draft helpers', () => {
  it('calculates totals with the shared order pricing rules', () => {
    const lines: NewOrderCartLine[] = [
      { product: coffee, quantity: 2, note: '' },
    ];

    expect(calculateNewOrderTotals(lines, 500)).toEqual({
      subtotal: 5000,
      discount: 500,
      taxRatePercent: 0,
      tax: 0,
      total: 4500,
    });
  });

  it('maps cart lines and optional customer details to the order contract', () => {
    const result = buildCreateOrderInput(
      [{ product: coffee, quantity: 2, note: '  oat milk  ' }],
      '  Alex  ',
      0,
    );

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data).toEqual({
      customerName: 'Alex',
      discount: 0,
      items: [
        {
          productId: coffee.id,
          name: coffee.name,
          unitPrice: coffee.price,
          quantity: 2,
          subtotal: 5000,
          note: 'oat milk',
        },
      ],
    });
  });

  it('rejects empty carts and non-positive quantities', () => {
    expect(buildCreateOrderInput([], '', 0).success).toBe(false);
    expect(
      buildCreateOrderInput([{ product: coffee, quantity: 0, note: '' }], '', 0)
        .success,
    ).toBe(false);
  });
});
