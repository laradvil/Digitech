import type { PaymentRequest } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import { MockDatabase } from './database';
import { loadSeed } from './seeds';

const STATIC_QRIS_PAYLOAD =
  '00020101021126180014ID.CO.QRIS.WWW5204581253033605802ID5911POSISU CAFE6007KENDARI6304AEB1';

function createPendingOrder(db: MockDatabase, cashierId: string) {
  const cashier = db.users.find((user) => user.id === cashierId)!;
  const product = db.products[0];
  return db.createPendingOrder(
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
    cashier,
  );
}

describe('MockDatabase query semantics', () => {
  it('scopes catalog reads, stats, lookups, relationships, images, and orders to the active workspace', () => {
    const db = new MockDatabase(loadSeed());
    const owner = db.users.find((user) => user.id === 'u-owner-1')!;
    const harborOwner = db.users.find((user) => user.id === 'u-owner-harbor')!;
    const admin = db.users.find((user) => user.role === 'ADMIN')!;
    const query = { search: '', pageIndex: 0, pageSize: 100, categoryIds: [], visibility: 'all' as const };

    expect(db.getProducts(query, owner).items.map(({ id }) => id)).not.toContain('p-harbor-coffee');
    expect(db.getProductCategories({ search: '', pageIndex: 0, pageSize: 100, visibility: 'all' }, owner).items.map(({ id }) => id)).not.toContain('cat-harbor');
    expect(() => db.getProductCategory('cat-harbor', owner)).toThrow('Cross-workspace access');
    expect(() => db.getProductCategory('cat-001', harborOwner)).toThrow('Cross-workspace access');
    expect(() => db.addImagePreset({ label: 'Cross-scope', tagIds: ['tag-harbor'] }, owner)).toThrow('tags no longer exist');
    const defaultCashier = db.users.find((user) => user.id === 'u-cashier-1')!;
    const harborProduct = db.products.find((item) => item.id === 'p-harbor-coffee')!;
    expect(() => db.createPendingOrder({ items: [{ productId: harborProduct.id, name: harborProduct.name, unitPrice: harborProduct.price, quantity: 1, subtotal: harborProduct.price }] }, defaultCashier)).toThrow('no longer available');

    db.storeContext.setActiveWorkspace('ws-harbor');
    expect(db.getProducts(query, admin).items.map(({ id }) => id)).toContain('p-harbor-coffee');
    expect(db.getProducts(query, admin).items.map(({ id }) => id)).not.toContain('p-001');
    expect(db.getProducts(query, harborOwner).items.map(({ id }) => id)).toContain('p-harbor-coffee');
    expect(db.getImagePresets({ search: '', pageIndex: 0, pageSize: 100 }, harborOwner).items.every((image) => image.workspaceId === 'ws-harbor')).toBe(true);

    db.storeContext.setActiveWorkspace('ws-default');
    const product = db.products.find(({ id }) => id === 'p-001')!;
    expect(() => db.createProduct({ ...product, categoryIds: ['cat-harbor'] }, owner)).toThrow('same workspace');
  });

  it('lists only active orderable products for cashiers', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const product = db.products.find((item) => item.isActive)!;

    expect(
      db
        .listOrderableProducts(product.sku.toLowerCase(), cashier)
        .map((item) => item.id),
    ).toContain(product.id);
    expect(() => db.listOrderableProducts('', owner)).toThrow();

    product.isActive = false;
    expect(
      db.listOrderableProducts('', cashier).map((item) => item.id),
    ).not.toContain(product.id);
  });

  it('lists only assigned active categories for cashier order filters', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const orderableCategories = db.listOrderableProductCategories(cashier);

    expect(orderableCategories.length).toBeGreaterThan(0);
    expect(orderableCategories.every((category) => category.active)).toBe(true);
    expect(() => db.listOrderableProductCategories(owner)).toThrow();
  });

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

  it('rejects unavailable and stale product data without creating an order', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const product = db.products.find((item) => item.isActive)!;
    const input = {
      items: [
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          quantity: 1,
          subtotal: product.price,
        },
      ],
    };
    const initialOrderCount = db.orders.length;

    product.price += 1;
    expect(() => db.createPendingOrder(input, cashier)).toThrow(
      'changed. Review the current catalog price',
    );
    expect(db.orders).toHaveLength(initialOrderCount);

    product.isActive = false;
    expect(() => db.createPendingOrder(input, cashier)).toThrow(
      'is no longer available',
    );
    expect(db.orders).toHaveLength(initialOrderCount);
  });

  it('rejects cart quantities above stock across duplicate lines', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const product = db.products.find((item) => item.isActive)!;
    product.stock = 1;
    const initialOrderCount = db.orders.length;

    expect(() =>
      db.createPendingOrder(
        {
          items: [1, 2].map(() => ({
            productId: product.id,
            name: product.name,
            unitPrice: product.price,
            quantity: 1,
            subtotal: product.price,
          })),
        },
        cashier,
      ),
    ).toThrow('stock changed');
    expect(db.orders).toHaveLength(initialOrderCount);
  });

  it('rejects item notes longer than the shared order-item contract', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const product = db.products.find((item) => item.isActive)!;

    expect(() =>
      db.createPendingOrder(
        {
          items: [
            {
              productId: product.id,
              name: product.name,
              unitPrice: product.price,
              quantity: 1,
              subtotal: product.price,
              note: 'x'.repeat(181),
            },
          ],
        },
        cashier,
      ),
    ).toThrow('Validation failed');
  });

  it('allows owners and admins to read orders but only cashiers to mutate them', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const admin = db.users.find((user) => user.role === 'ADMIN')!;
    const query = {
      search: '',
      pageIndex: 0,
      pageSize: 10,
      sort: 'time-desc' as const,
    };

    expect(() => db.getOrders(query, cashier)).not.toThrow();
    expect(() => db.getOrders(query, owner)).not.toThrow();
    expect(() => db.getOrderStats(query, owner)).not.toThrow();
    expect(() => db.getOrders(query, admin)).not.toThrow();
    expect(() => db.getOrderStats(query, admin)).not.toThrow();

    const order = createPendingOrder(db, cashier.id);
    const product = db.products[0];
    expect(() =>
      db.createPendingOrder(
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
        owner,
      ),
    ).toThrow('Cashiers only');
    expect(() =>
      db.updateOrdersStatus(
        { orderIds: [order.id], status: 'CANCELED', cancelReason: 'test' },
        owner,
      ),
    ).toThrow('Cashiers only');
    expect(() =>
      db.createPendingOrder(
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
        admin,
      ),
    ).toThrow('Cashiers only');
    expect(() =>
      db.updateOrdersStatus(
        { orderIds: [order.id], status: 'CANCELED', cancelReason: 'test' },
        admin,
      ),
    ).toThrow('Cashiers only');
  });

  it('scopes cashier order reads and stats to the signed-in cashier', () => {
    const clock = () => new Date(2026, 0, 2, 12);
    const db = new MockDatabase(loadSeed(), { clock });
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const otherCashier = db.users.find(
      (user) => user.role === 'CASHIER' && user.id !== cashier.id,
    )!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const ownOrder = createPendingOrder(db, cashier.id);
    const otherOrder = createPendingOrder(db, otherCashier.id);
    const query = {
      search: '',
      cashierId: otherCashier.id,
      pageIndex: 0,
      pageSize: 100,
      sort: 'time-desc' as const,
    };

    const cashierPage = db.getOrders(query, cashier);
    const stats = db.getOrderStats(query, cashier);
    const ownerPage = db.getOrders({ ...query, cashierId: '' }, owner);

    expect(cashierPage.items.map(({ id }) => id)).toContain(ownOrder.id);
    expect(cashierPage.items.map(({ id }) => id)).not.toContain(otherOrder.id);
    expect(stats.active).toBe(
      cashierPage.items.filter((order) => order.status === 'PENDING').length,
    );
    expect(ownerPage.items.map(({ id }) => id)).toContain(ownOrder.id);
    expect(ownerPage.items.map(({ id }) => id)).toContain(otherOrder.id);
  });

  it('rejects cashier order creation and mutations outside their assignment', () => {
    const clock = () => new Date(2026, 0, 2, 12);
    const db = new MockDatabase(loadSeed(), { clock });
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const otherCashier = db.users.find(
      (user) => user.role === 'CASHIER' && user.id !== cashier.id,
    )!;
    const product = db.products[0];
    const ownOrder = createPendingOrder(db, cashier.id);
    const otherOrder = createPendingOrder(db, otherCashier.id);
    const paymentCount = db.payments.length;

    expect(() =>
      db.createPendingOrder(
        {
          cashierId: otherCashier.id,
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
        cashier,
      ),
    ).toThrow('Cashiers can only assign orders to themselves');

    expect(() =>
      db.updateOrdersStatus(
        {
          orderIds: [otherOrder.id],
          status: 'CANCELED',
          cancelReason: 'test',
        },
        cashier,
      ),
    ).toThrow('Order is assigned to another cashier');

    expect(() =>
      db.completePayment(
        {
          orderId: otherOrder.id,
          requestId: '00000000-0000-4000-8000-000000000007',
          method: 'CASH',
          amountTendered: otherOrder.total,
        },
        cashier,
      ),
    ).toThrow('Order is assigned to another cashier');

    expect(() =>
      db.completeCashPayments([ownOrder.id, otherOrder.id], cashier),
    ).toThrow('Order is assigned to another cashier');
    expect(db.orders.find((order) => order.id === ownOrder.id)?.status).toBe(
      'PENDING',
    );
    expect(db.orders.find((order) => order.id === otherOrder.id)?.status).toBe(
      'PENDING',
    );
    expect(db.payments).toHaveLength(paymentCount);
  });

  it('does not allow another cashier to replay an existing payment', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const otherCashier = db.users.find(
      (user) => user.role === 'CASHIER' && user.id !== cashier.id,
    )!;
    const order = createPendingOrder(db, otherCashier.id);
    const request: PaymentRequest = {
      orderId: order.id,
      requestId: '00000000-0000-4000-8000-000000000008',
      method: 'CASH',
      amountTendered: order.total,
    };

    db.completePayment(request, otherCashier);

    expect(() => db.completePayment(request, cashier)).toThrow(
      'Order is assigned to another cashier',
    );
  });

  it('forces cashier order reads and stats to the current local day', () => {
    let clock = new Date(2026, 0, 2, 12);
    const db = new MockDatabase(loadSeed(), { clock: () => clock });
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;

    clock = new Date(2026, 0, 1, 12);
    const yesterdayOrder = createPendingOrder(db, cashier.id);
    clock = new Date(2026, 0, 2, 12);
    const todayOrder = createPendingOrder(db, cashier.id);
    const yesterdayStart = new Date(2026, 0, 1, 0, 0, 0, 0);
    const yesterdayEnd = new Date(2026, 0, 1, 23, 59, 59, 999);
    const query = {
      search: '',
      dateFrom: yesterdayStart.toISOString(),
      dateTo: yesterdayEnd.toISOString(),
      pageIndex: 0,
      pageSize: 100,
      sort: 'time-desc' as const,
    };

    const page = db.getOrders(query, cashier);
    const stats = db.getOrderStats(query, cashier);
    const visibleIds = page.items.map(({ id }) => id);
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const ownerPage = db.getOrders(query, owner);

    expect(visibleIds).toContain(todayOrder.id);
    expect(visibleIds).not.toContain(yesterdayOrder.id);
    expect(ownerPage.items.map(({ id }) => id)).toContain(yesterdayOrder.id);
    expect(ownerPage.items.map(({ id }) => id)).not.toContain(todayOrder.id);
    expect(stats.active + stats.completed + stats.canceled).toBe(page.total);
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

  it('records cash payment, change, transaction, receipt, and idempotent retry', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const order = createPendingOrder(db, cashier.id);
    const request: PaymentRequest = {
      orderId: order.id,
      requestId: '00000000-0000-4000-8000-000000000001',
      method: 'CASH',
      amountTendered: order.total + 100,
    };

    const completion = db.completePayment(request, cashier);
    const retry = db.completePayment(request, cashier);

    expect(completion.order.status).toBe('PAID');
    expect(completion.payment.change).toBe(100);
    expect(completion.transaction.paymentId).toBe(completion.payment.id);
    expect(completion.receipt.transactionId).toBe(completion.transaction.id);
    expect(retry).toEqual(completion);
    expect(
      db.payments.filter((payment) => payment.orderId === order.id),
    ).toHaveLength(1);
  });

  it('rejects stale orders and conflicting reuse of a payment request ID', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const order = createPendingOrder(db, cashier.id);
    const request: PaymentRequest = {
      orderId: order.id,
      requestId: '00000000-0000-4000-8000-000000000005',
      method: 'CASH',
      amountTendered: order.total,
    };
    db.completePayment(request, cashier);
    const paymentCount = db.payments.length;

    expect(() =>
      db.completePayment(
        { ...request, amountTendered: order.total + 1 },
        cashier,
      ),
    ).toThrow('already used for a different payment');
    expect(() =>
      db.completePayment(
        {
          ...request,
          requestId: '00000000-0000-4000-8000-000000000006',
        },
        cashier,
      ),
    ).toThrow('no longer pending');
    expect(db.payments).toHaveLength(paymentCount);
  });

  it('requires static QRIS attestation and rejects amount mismatches without mutation', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const order = createPendingOrder(db, cashier.id);
    const initialCounts = {
      payments: db.payments.length,
      transactions: db.transactions.length,
      receipts: db.receipts.length,
      histories: db.transactionHistories.length,
    };
    const staticRequest: PaymentRequest = {
      orderId: order.id,
      requestId: '00000000-0000-4000-8000-000000000002',
      method: 'QRIS',
      amountTendered: order.total,
      qrPayload: STATIC_QRIS_PAYLOAD,
      staticQrAttested: false,
    };

    expect(() => db.completePayment(staticRequest, cashier)).toThrow(
      'Cashier attestation is required',
    );

    const mismatchRequest: PaymentRequest = {
      ...staticRequest,
      requestId: '00000000-0000-4000-8000-000000000003',
      qrPayload:
        '00020101021226180014ID.CO.QRIS.WWW5204581253033605405123455802ID5911POSISU CAFE6007KENDARI63044E80',
      staticQrAttested: true,
    };
    expect(() => db.completePayment(mismatchRequest, cashier)).toThrow(
      'QRIS amount does not match',
    );
    expect(db.orders.find((item) => item.id === order.id)?.status).toBe(
      'PENDING',
    );
    expect(db.payments).toHaveLength(initialCounts.payments);
    expect(db.transactions).toHaveLength(initialCounts.transactions);
    expect(db.receipts).toHaveLength(initialCounts.receipts);
    expect(db.transactionHistories).toHaveLength(initialCounts.histories);
  });

  it('settles an attested static QRIS payment and rejects unauthorized actors', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const owner = db.users.find((user) => user.role === 'OWNER')!;
    const order = createPendingOrder(db, cashier.id);
    const request: PaymentRequest = {
      orderId: order.id,
      requestId: '00000000-0000-4000-8000-000000000004',
      method: 'QRIS',
      amountTendered: order.total,
      qrPayload: STATIC_QRIS_PAYLOAD,
      staticQrAttested: true,
    };

    expect(() => db.completePayment(request, owner)).toThrow('Cashiers only');
    expect(db.orders.find((item) => item.id === order.id)?.status).toBe(
      'PENDING',
    );

    const completion = db.completePayment(request, cashier);
    expect(completion.payment.method).toBe('QRIS');
    expect(completion.order.status).toBe('PAID');
  });

  it('keeps cash batch mutations atomic when a later order is missing', () => {
    const db = new MockDatabase(loadSeed());
    const cashier = db.users.find((user) => user.role === 'CASHIER')!;
    const order = createPendingOrder(db, cashier.id);
    const initialCounts = {
      payments: db.payments.length,
      transactions: db.transactions.length,
      receipts: db.receipts.length,
      histories: db.transactionHistories.length,
    };

    expect(() =>
      db.completeCashPayments([order.id, 'order-404'], cashier),
    ).toThrow('not found');
    expect(db.orders.find((item) => item.id === order.id)?.status).toBe(
      'PENDING',
    );
    expect(db.payments).toHaveLength(initialCounts.payments);
    expect(db.transactions).toHaveLength(initialCounts.transactions);
    expect(db.receipts).toHaveLength(initialCounts.receipts);
    expect(db.transactionHistories).toHaveLength(initialCounts.histories);
  });
});
