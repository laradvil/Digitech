import { signal, ViewContainerRef } from '@angular/core';
import type { ResourceRef, Signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
} from '@lib/console-core';
import {
  OrderStore,
  ProductCategoryRepo,
  ProductRepo,
} from '@lib/console-data-access';
import type { Order, Product, ProductCategory } from '@lib/shared-domain';
import { ShellLoaderService } from '@lib/shared-ui-common';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { NewOrderCartLine } from '../new-order.helpers';
import { NewOrderPage } from './new-order-page';

const coffee: Product = {
  id: 'product-coffee',
  workspaceId: 'ws-default',
  categoryIds: ['category-drinks'],
  name: 'Coffee',
  sku: 'COFFEE',
  cost: 500,
  price: 2500,
  stock: 2,
  isActive: true,
  imagePath: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const drinks: ProductCategory = {
  id: 'category-drinks',
  workspaceId: 'ws-default',
  name: 'Drinks',
  color: '#16A3FF',
  icon: 'restaurant',
  code: 'DRINKS',
  active: true,
  imagePath: '',
  imageUrl: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const tea: Product = {
  ...coffee,
  id: 'product-tea',
  categoryIds: ['category-tea'],
  name: 'Tea',
  sku: 'TEA',
};

const teaCategory: ProductCategory = {
  ...drinks,
  id: 'category-tea',
  name: 'Tea',
  code: 'TEA',
};

const pendingOrder: Order = {
  id: 'ord-new',
  workspaceId: 'ws-default',
  cashierId: 'cashier-1',
  items: [
    {
      productId: coffee.id,
      name: coffee.name,
      unitPrice: coffee.price,
      quantity: 1,
      subtotal: coffee.price,
    },
  ],
  subtotal: coffee.price,
  discount: 0,
  tax: 0,
  total: coffee.price,
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

interface NewOrderPageTestApi {
  products: ResourceRef<Product[]>;
  categories: ResourceRef<ProductCategory[]>;
  visibleProducts: Signal<Product[]>;
  cart: Signal<NewOrderCartLine[]>;
  cartExpanded: WritableSignal<boolean>;
  cartInputError: Signal<string>;
  addProduct(product: Product): void;
  selectCategory(categoryId: string, selected: boolean): void;
  adjustQuantity(productId: string, change: -1 | 1): void;
  setQuantity(productId: string, event: Event): void;
  saveAsPending(): Promise<void>;
  canDeactivate(): Promise<boolean>;
}

function setup(
  addItem = vi.fn().mockResolvedValue(pendingOrder),
  productList: Product[] = [coffee],
  categoryList: ProductCategory[] = [drinks],
  isMobile = true,
) {
  TestBed.resetTestingModule();
  const navigate = vi.fn().mockResolvedValue(true);
  const dialogOpen = vi.fn().mockReturnValue({
    afterClosed: () => of(true),
  });
  const products = {
    listOrderableProducts: vi.fn().mockResolvedValue(productList),
  };
  const categories = {
    listOrderable: vi.fn().mockResolvedValue(categoryList),
  };
  const orderLoading = signal(false);
  const shellLoader = {
    openTopLine: vi.fn(),
    closeTopLine: vi.fn(),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: MatDialog, useValue: { open: dialogOpen } },
      { provide: Router, useValue: { navigate } },
      {
        provide: OrderStore,
        useValue: { addItem, isLoading: orderLoading.asReadonly() },
      },
      { provide: ProductRepo, useValue: products },
      { provide: ProductCategoryRepo, useValue: categories },
      { provide: ShellLoaderService, useValue: shellLoader },
      {
        provide: BreakpointService,
        useValue: { isMobile: signal(isMobile) },
      },
      {
        provide: LocalizationService,
        useValue: {
          t: (key: string) => key,
          tPlural: (key: string) => key,
          locale: () => 'en-US',
          formatNumber: (value: number) => String(value),
          formatCurrency: (value: number) => String(value),
        },
      },
      {
        provide: NotificationService,
        useValue: { success: vi.fn(), error: vi.fn() },
      },
      { provide: ViewContainerRef, useValue: {} },
    ],
  });

  const component = TestBed.runInInjectionContext(
    () => new NewOrderPage(),
  ) as unknown as NewOrderPageTestApi;
  return {
    component,
    navigate,
    dialogOpen,
    products,
    categories,
    addItem,
    orderLoading,
    shellLoader,
  };
}

async function loadResources(
  component: NewOrderPageTestApi,
  expectedProducts: Product[],
  expectedCategories: ProductCategory[],
): Promise<void> {
  await vi.waitFor(() => {
    expect(component.products.value()).toEqual(expectedProducts);
    expect(component.categories.value()).toEqual(expectedCategories);
  });
}

describe('NewOrderPage', () => {
  it('shows and hides only the shell top-line loader while orders are loading', async () => {
    const { orderLoading, shellLoader } = setup();

    shellLoader.closeTopLine.mockClear();
    orderLoading.set(true);

    await vi.waitFor(() => {
      expect(shellLoader.openTopLine).toHaveBeenCalledWith(
        'console.orders.refreshing',
        'console.orders.loading',
      );
    });

    orderLoading.set(false);

    await vi.waitFor(() => {
      expect(shellLoader.closeTopLine).toHaveBeenCalled();
    });
  });

  it('loads categories and filters orderable products by selected categories', async () => {
    const { component, products, categories } = setup(
      vi.fn().mockResolvedValue(pendingOrder),
      [coffee, tea],
      [drinks, teaCategory],
    );
    await loadResources(component, [coffee, tea], [drinks, teaCategory]);

    expect(products.listOrderableProducts).toHaveBeenCalledOnce();
    expect(categories.listOrderable).toHaveBeenCalledOnce();

    component.selectCategory(teaCategory.id, true);
    expect(component.visibleProducts()).toEqual([tea]);
    component.selectCategory('', false);
    expect(component.visibleProducts()).toEqual([tea]);
    component.selectCategory('', true);
    expect(component.visibleProducts()).toEqual([coffee, tea]);
    component.selectCategory(drinks.id, true);
    expect(component.visibleProducts()).toEqual([coffee]);
    component.selectCategory(teaCategory.id, true);
    expect(component.visibleProducts()).toEqual([coffee, tea]);
    component.selectCategory(teaCategory.id, false);
    expect(component.visibleProducts()).toEqual([coffee]);
    component.selectCategory(drinks.id, false);
    expect(component.visibleProducts()).toEqual([coffee, tea]);
  });

  it('starts the cart collapsed on mobile and expanded on desktop', () => {
    const mobile = setup();
    const desktop = setup(
      vi.fn().mockResolvedValue(pendingOrder),
      [coffee],
      [drinks],
      false,
    );

    expect(mobile.component.cartExpanded()).toBe(false);
    expect(desktop.component.cartExpanded()).toBe(true);
  });

  it('limits cart quantity to stock and reports an invalid quantity', async () => {
    const { component } = setup();
    await loadResources(component, [coffee], [drinks]);
    component.addProduct(coffee);

    const input = document.createElement('input');
    input.value = '3';
    const change = new Event('change', { bubbles: true });
    input.dispatchEvent(change);
    component.setQuantity(coffee.id, change);

    expect(component.cart()[0]?.quantity).toBe(1);
    expect(component.cartInputError()).toBe('console.orders.stockLimit');
  });

  it('increments and decrements cart quantity within its bounds', async () => {
    const { component } = setup();
    await loadResources(component, [coffee], [drinks]);
    component.addProduct(coffee);

    component.adjustQuantity(coffee.id, -1);
    expect(component.cart()[0]?.quantity).toBe(1);

    component.adjustQuantity(coffee.id, 1);
    component.adjustQuantity(coffee.id, 1);
    expect(component.cart()[0]?.quantity).toBe(2);
    expect(component.cartInputError()).toBe('');
  });

  it('saves once as pending and navigates to the pending orders page', async () => {
    const { component, addItem, navigate, dialogOpen } = setup();
    await loadResources(component, [coffee], [drinks]);
    component.addProduct(coffee);

    const firstSave = component.saveAsPending();
    const duplicateSave = component.saveAsPending();
    await Promise.all([firstSave, duplicateSave]);

    expect(addItem).toHaveBeenCalledOnce();
    expect(addItem).toHaveBeenCalledWith({
      customerName: undefined,
      discount: 0,
      items: [
        {
          productId: coffee.id,
          name: coffee.name,
          unitPrice: coffee.price,
          quantity: 1,
          subtotal: coffee.price,
          note: undefined,
        },
      ],
    });
    expect(navigate).toHaveBeenCalledWith(['/terminal/orders']);
    expect(dialogOpen).not.toHaveBeenCalled();
  });

  it('preserves the cart after a save failure and requires discard confirmation', async () => {
    const addItem = vi.fn().mockRejectedValue(new Error('offline'));
    const { component, dialogOpen } = setup(addItem);
    await loadResources(component, [coffee], [drinks]);
    component.addProduct(coffee);
    await component.saveAsPending();

    expect(addItem).toHaveBeenCalledOnce();
    expect(component.cart()).toHaveLength(1);
    await expect(component.canDeactivate()).resolves.toBe(true);
    expect(dialogOpen).toHaveBeenCalledOnce();

    dialogOpen.mockReturnValue({ afterClosed: () => of(false) });
    await expect(component.canDeactivate()).resolves.toBe(false);
  });
});
