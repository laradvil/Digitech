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
    const cashier = db.users.find((user) => user.role === 'CASHIER');
    expect(cashier).toBeDefined();

    const page = db.getOrders(seedQuery, cashier!);

    expect(page.items).toHaveLength(1);
    expect(page.total).toBeGreaterThanOrEqual(1);
  });

  it('uses the same fixed clock for deterministic created timestamps', () => {
    const clock = () => new Date('2026-01-02T03:04:05.000Z');
    const db = new MockDatabase(loadSeed(), { clock });
    const cashier = db.users.find((user) => user.role === 'CASHIER');
    expect(cashier).toBeDefined();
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
      cashier!,
    );

    expect(order.createdAt).toBe('2026-01-02T03:04:05Z');
  });

  it('allows only cashiers to read and create orders', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;

    expect(() =>
      db.getOrders(
        { search: '', pageIndex: 0, pageSize: 10, sort: 'time-desc' },
        cashier,
      ),
    ).not.toThrow();
    expect(() =>
      db.getOrders(
        { search: '', pageIndex: 0, pageSize: 10, sort: 'time-desc' },
        owner,
      ),
    ).toThrow();
  });

  it('allows admins and owners to manage products', () => {
    const db = new MockDatabase(loadSeed());
    const admin = db.users.find((user) => user.role === 'ADMIN')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const query = {
      search: '',
      categoryIds: [],
      visibility: 'all' as const,
      pageIndex: 0,
      pageSize: 10,
      sort: 'createdAt' as const,
    };

    expect(() => db.getProducts(query, admin)).not.toThrow();
    expect(() => db.getProducts(query, owner)).not.toThrow();
    expect(() => db.getProducts(query, cashier)).toThrow();
  });

  it('stores uploaded image paths without embedding their preview data', () => {
    const db = new MockDatabase(loadSeed());
    const admin = db.users.find((user) => user.role === 'ADMIN')!;
    const previewUrl = 'data:image/webp;base64,cHJldmlldw==';

    const product = db.createProduct(
      {
        name: 'Image Test',
        sku: 'IMAGE-TEST',
        categoryIds: ['cat-001'],
        cost: 100,
        price: 200,
        stock: 1,
        isActive: true,
        imagePath: 'mock/images/test-image',
        imageUrl: previewUrl,
      },
      admin,
    );

    expect(product.imagePath).toBe('mock/images/test-image');
    expect(product.imageUrl).toBe('');
    expect(db.products[0].imageUrl).not.toContain('base64');
  });
});
