import { InjectionToken } from '@angular/core';
import type {
  AddProduct,
  AddProductCategory,
  ColorPreset,
  CreateOrder,
  Id,
  ImagePreset,
  ImagePresetInput,
  Order,
  OrderQuery,
  OrderStats,
  Paginated,
  PaginatedImagePresets,
  PaginatedOrder,
  PaginatedProduct,
  PatchProduct,
  PatchProductCategory,
  Payment,
  PosIcon,
  Product,
  ProductCategory,
  ProductCategoryQuery,
  ProductQuery,
  ProductStats,
  Query,
  Receipt,
  Transaction,
  TransactionHistory,
  UpdateOrdersStatus,
  User,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockCategoriesCollection } from './db/categories.collection';
import { MockStoreContext } from './db/mock-store-context';
import { MockOrdersCollection } from './db/orders.collection';
import { MockPresetsCollection } from './db/presets.collection';
import { MockProductsCollection } from './db/products.collection';
import type { Seed } from './seeds';

export const MOCK_DB = new InjectionToken<MockDatabase>('MOCK_DB');

const DEFAULT_STORAGE_KEY = 'console.mockDb.v1';

export interface MockDatabaseOptions {
  readonly clock?: () => Date;
  readonly persistDb?: boolean;
  readonly storageKey?: string;
}

interface PersistedSnapshot {
  readonly seq: number;
  readonly data: Seed;
}

export class MockDatabase {
  private readonly initialSeed: Seed;
  private readonly clock: () => Date;
  private readonly persistDb: boolean;
  private readonly storageKey: string;

  private ctx!: MockStoreContext;
  private ordersCol!: MockOrdersCollection;
  private productsCol!: MockProductsCollection;
  private categoriesCol!: MockCategoriesCollection;
  private presetsCol!: MockPresetsCollection;

  payments!: Payment[];
  transactions!: Transaction[];
  receipts!: Receipt[];
  transactionHistories!: TransactionHistory[];

  constructor(seed: Seed, options: MockDatabaseOptions = {}) {
    this.initialSeed = ObjectUtil.copy(seed);
    this.clock = options.clock ?? (() => new Date());
    this.persistDb = options.persistDb ?? false;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;

    const restored = this.readSnapshot();
    this.hydrate(
      restored ? restored.data : ObjectUtil.copy(this.initialSeed),
      restored?.seq ?? 1000,
    );
  }

  get users(): User[] {
    return this.ctx.users;
  }

  get orders(): Order[] {
    return this.ordersCol.items;
  }

  get products(): Product[] {
    return this.productsCol.items;
  }

  get productCategories(): ProductCategory[] {
    return this.categoriesCol.items;
  }

  get images(): ImagePreset[] {
    return this.presetsCol.images;
  }

  get colors(): ColorPreset[] {
    return this.presetsCol.colors;
  }

  get posIcons(): PosIcon[] {
    return this.presetsCol.posIcons;
  }

  reset(): void {
    if (this.persistDb) {
      try {
        localStorage.removeItem(this.storageKey);
      } catch {
        // ignore storage errors
      }
    }
    this.hydrate(ObjectUtil.copy(this.initialSeed), 1000);
  }

  // ===========================================================================
  // Users
  // ===========================================================================

  getUser(id: Id): User {
    return this.ctx.getUser(id);
  }

  // ===========================================================================
  // Orders
  // ===========================================================================

  getOrders(query: OrderQuery, actor: User | null = null): PaginatedOrder {
    return this.ordersCol.list(query, actor);
  }

  getOrderStats(query: OrderQuery, actor: User | null = null): OrderStats {
    return this.ordersCol.stats(query, actor);
  }

  createPendingOrder(input: CreateOrder, actor: User | null = null): Order {
    return this.ordersCol.createPending(input, actor);
  }

  updateOrdersStatus(
    input: UpdateOrdersStatus,
    actor: User | null = null,
  ): Order[] {
    return this.ordersCol.updateStatus(input, actor);
  }

  // ===========================================================================
  // Products
  // ===========================================================================

  getProducts(query: ProductQuery, actor: User | null = null): PaginatedProduct {
    return this.productsCol.list(query, actor);
  }

  getStats(query: ProductQuery, actor: User | null = null): ProductStats {
    return this.productsCol.stats(query, actor);
  }

  createProduct(input: AddProduct, actor: User | null = null): Product {
    return this.productsCol.create(input, actor);
  }

  updateProduct(input: Product, actor: User | null = null): Product {
    return this.productsCol.update(input, actor);
  }

  patchProduct(
    id: Id,
    input: PatchProduct,
    actor: User | null = null,
  ): Product {
    return this.productsCol.patch(id, input, actor);
  }

  deleteProduct(id: Id, actor: User | null = null): Product {
    return this.productsCol.remove(id, actor);
  }

  // ===========================================================================
  // Product Categories
  // ===========================================================================

  getProductCategories(
    query: ProductCategoryQuery,
    actor: User | null = null,
  ): Paginated<ProductCategory> {
    return this.categoriesCol.list(query, actor);
  }

  getProductCategory(id: Id): ProductCategory {
    return this.categoriesCol.byId(id);
  }

  addProductCategory(
    raw: AddProductCategory,
    actor: User | null,
  ): ProductCategory {
    return this.categoriesCol.create(raw, actor);
  }

  updateProductCategory(
    id: Id,
    raw: PatchProductCategory,
    actor: User | null,
  ): ProductCategory {
    return this.categoriesCol.update(id, raw, actor);
  }

  removeProductCategory(id: Id, actor: User | null): ProductCategory {
    return this.categoriesCol.remove(id, actor, (categoryId) =>
      this.productsCol.hasAssignedCategory(categoryId),
    );
  }

  // ===========================================================================
  // Presets (Images, Colors, Icons)
  // ===========================================================================

  getImagePresets(
    query: Query,
    actor: User | null = null,
  ): PaginatedImagePresets {
    return this.presetsCol.listImages(query, actor);
  }

  addImagePreset(input: ImagePresetInput, actor: User | null): ImagePreset {
    return this.presetsCol.addImage(input, actor);
  }

  removeImagePreset(id: Id, actor: User | null): ImagePreset {
    return this.presetsCol.removeImage(id, actor);
  }

  getIconPresets(): PosIcon[] {
    return this.presetsCol.getIcons();
  }

  addProductCategoryIcon(input: PosIcon, actor: User | null): PosIcon {
    return this.presetsCol.addIcon(input, actor);
  }

  removeProductCategoryIcon(iconName: PosIcon, actor: User | null): PosIcon {
    return this.presetsCol.removeIcon(iconName, actor);
  }

  getColorPresets(): ColorPreset[] {
    return this.presetsCol.getColors();
  }

  addProductCategoryColor(input: ColorPreset, actor: User | null): ColorPreset {
    return this.presetsCol.addColor(input, actor);
  }

  removeProductCategoryColor(hex: string, actor: User | null): ColorPreset {
    return this.presetsCol.removeColor(hex, actor);
  }

  // ===========================================================================
  // Hydration & Persistence
  // ===========================================================================

  private hydrate(data: Seed, seq: number): void {
    this.payments = data.payments;
    this.transactions = data.transactions;
    this.receipts = data.receipts;
    this.transactionHistories = data.transactionHistories;

    this.ctx = new MockStoreContext(data.users, this.clock, seq, () =>
      this.writeSnapshot(),
    );
    this.ordersCol = new MockOrdersCollection(data.orders, this.ctx);
    this.productsCol = new MockProductsCollection(data.products, this.ctx);
    this.categoriesCol = new MockCategoriesCollection(
      data.productCategories,
      this.ctx,
    );
    this.presetsCol = new MockPresetsCollection(
      data.images,
      data.colors,
      data.posIcons,
      this.ctx,
    );
  }

  private readSnapshot(): PersistedSnapshot | null {
    if (!this.persistDb) return null;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedSnapshot>;
      if (
        typeof parsed.seq !== 'number' ||
        !parsed.data ||
        !Array.isArray(parsed.data.orders) ||
        !Array.isArray(parsed.data.products)
      ) {
        return null;
      }
      return parsed as PersistedSnapshot;
    } catch {
      return null;
    }
  }

  private writeSnapshot(): void {
    if (!this.persistDb) return;
    try {
      const snapshot: PersistedSnapshot = {
        seq: this.ctx.currentSeq,
        data: {
          users: this.users,
          products: this.products,
          productCategories: this.productCategories,
          payments: this.payments,
          orders: this.orders,
          transactions: this.transactions,
          receipts: this.receipts,
          transactionHistories: this.transactionHistories,
          posIcons: this.posIcons,
          colors: this.colors,
          images: this.images,
        },
      };
      localStorage.setItem(this.storageKey, JSON.stringify(snapshot));
    } catch {
      // ignore: persistence is a convenience only
    }
  }
}
