import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { LocalizationService } from '@lib/console-core';
import { OrderStore, ProductRepo } from '@lib/console-data-access';
import type { Order, Product } from '@lib/shared-domain';
import { describe, expect, it, vi } from 'vitest';

import { NewOrderDialog } from './new-order-dialog';

const product: Product = {
  id: 'product-coffee',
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

const order: Order = {
  id: 'ord-new',
  cashierId: 'cashier-1',
  items: [
    {
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity: 1,
      subtotal: product.price,
    },
  ],
  subtotal: product.price,
  discount: 0,
  tax: 0,
  total: product.price,
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function setup(addItem = vi.fn().mockResolvedValue(order)) {
  const close = vi.fn();
  const productRepo = {
    listOrderableProducts: vi.fn().mockResolvedValue([product]),
  };
  const localization = {
    t: (key: string) => key,
    tPlural: (key: string) => key,
    locale: () => 'en-US',
    formatNumber: (value: number) => String(value),
    formatCurrency: (value: number) => String(value),
  };

  TestBed.configureTestingModule({
    imports: [NewOrderDialog],
    providers: [
      { provide: MatDialogRef, useValue: { close } },
      { provide: MatDialog, useValue: { open: vi.fn() } },
      { provide: OrderStore, useValue: { addItem } },
      { provide: ProductRepo, useValue: productRepo },
      { provide: LocalizationService, useValue: localization },
    ],
  });

  const fixture = TestBed.createComponent(NewOrderDialog);
  fixture.detectChanges();
  return { fixture, addItem, close };
}

async function loadProducts(
  fixture: ReturnType<typeof setup>['fixture'],
): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

function findButton(
  fixture: ReturnType<typeof setup>['fixture'],
  label: string,
): HTMLButtonElement {
  const button = Array.from(
    fixture.nativeElement.querySelectorAll('button'),
  ).find((element: HTMLButtonElement) => element.textContent?.includes(label));
  if (!button) throw new Error(`Could not find button "${label}".`);
  return button;
}

describe('NewOrderDialog', () => {
  it('builds a cart and saves it as pending without losing line details', async () => {
    const { fixture, addItem, close } = setup();
    await loadProducts(fixture);

    fixture.nativeElement
      .querySelector('button[aria-label="console.orders.addProduct"]')
      .click();
    fixture.detectChanges();

    const quantity = fixture.nativeElement.querySelector(
      'input[aria-label="console.orders.quantityFor"]',
    ) as HTMLInputElement;
    quantity.value = '2';
    quantity.dispatchEvent(new Event('change'));

    const note = fixture.nativeElement.querySelector(
      'input[aria-label="console.orders.itemNoteFor"]',
    ) as HTMLInputElement;
    note.value = '  oat milk  ';
    note.dispatchEvent(new Event('input'));

    const customer = fixture.nativeElement.querySelector(
      'input[aria-label="console.orders.customerName"]',
    ) as HTMLInputElement;
    customer.value = '  Alex  ';
    customer.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    findButton(fixture, 'console.orders.saveAsPending').click();
    await fixture.whenStable();

    expect(addItem).toHaveBeenCalledOnce();
    expect(addItem).toHaveBeenCalledWith({
      customerName: 'Alex',
      discount: 0,
      items: [
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          quantity: 2,
          subtotal: product.price * 2,
          note: 'oat milk',
        },
      ],
    });
    expect(close).toHaveBeenCalledWith({ order, checkout: false });
  });

  it('creates the order once and hands the pending order to checkout', async () => {
    const { fixture, addItem, close } = setup();
    await loadProducts(fixture);

    fixture.nativeElement
      .querySelector('button[aria-label="console.orders.addProduct"]')
      .click();
    fixture.detectChanges();
    findButton(fixture, 'console.orders.continueToPayment').click();
    await fixture.whenStable();

    expect(addItem).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith({ order, checkout: true });
  });

  it('keeps the cart and prevents duplicate creates when saving fails', async () => {
    const addItem = vi.fn().mockRejectedValue(new Error('offline'));
    const { fixture, close } = setup(addItem);
    await loadProducts(fixture);

    fixture.nativeElement
      .querySelector('button[aria-label="console.orders.addProduct"]')
      .click();
    fixture.detectChanges();
    const saveButton = findButton(fixture, 'console.orders.saveAsPending');
    saveButton.click();
    saveButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(addItem).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'console.orders.saveFailed',
    );
    expect(
      fixture.nativeElement.querySelector(
        'input[aria-label="console.orders.quantityFor"]',
      ),
    ).not.toBeNull();
  });
});
