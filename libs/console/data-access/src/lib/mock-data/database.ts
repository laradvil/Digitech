import { InjectionToken } from '@angular/core';
import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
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
import {
  AddProductCategorySchema,
  calculateOrderTotals,
  CreateOrderSchema,
  ImagePresetInputSchema,
  ImagePresetSchema,
  OrderQuerySchema,
  OrderSchema,
  PaginatedImagePresetsSchema,
  PaginatedOrderSchema,
  PaginatedProductCategorySchema,
  PaginatedProductSchema,
  PatchProductCategorySchema,
  ProductCategoryQuerySchema,
  ProductCategorySchema,
  ProductQuerySchema,
  ProductSchema,
  QuerySchema,
  UpdateOrdersStatusSchema,
} from '@lib/shared-domain';
import { ObjectUtil, TimeUtil } from '@lib/shared-utils';

import { Seed } from './seeds';

export const MOCK_DB = new InjectionToken<MockDatabase>('MOCK_DB');

export class MockDatabase {
  users: User[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionHistories: TransactionHistory[];
  posIcons: PosIcon[];
  images: ImagePreset[];
  colors: ColorPreset[];
  private seq = 1000;

  constructor(
    seed: Seed,
    private readonly clock: () => Date = () => new Date(),
  ) {
    this.users = ObjectUtil.copy(seed.users);
    this.products = ObjectUtil.copy(seed.products);
    this.productCategories = ObjectUtil.copy(seed.productCategories);
    this.payments = ObjectUtil.copy(seed.payments);
    this.orders = ObjectUtil.copy(seed.orders);
    this.transactions = ObjectUtil.copy(seed.transactions);
    this.receipts = ObjectUtil.copy(seed.receipts);
    this.transactionHistories = ObjectUtil.copy(seed.transactionHistories);
    this.posIcons = ObjectUtil.copy(seed.posIcons);
    this.colors = ObjectUtil.copy(seed.colors);
    this.images = ObjectUtil.copy(seed.images);
  }

  // ===========================================================================
  // Small helpers
  // ===========================================================================

  private now(): string {
    return TimeUtil.toUTCNoMs(this.clock());
  }

  private nextId(prefix: string): Id {
    return `${prefix}-${++this.seq}`;
  }

  private must<T extends { id: Id }>(list: T[], id: Id, label: string): T {
    const found = list.find((x) => x.id === id);
    if (!found)
      throw new RepositoryError('NOT_FOUND', `${label} "${id}" not found`);
    return found;
  }

  /** Re-read the actor from the store so a stale client copy can never grant a role. */
  private actorFromStore(actor: User | null): User | null {
    return actor ? (this.users.find((u) => u.id === actor.id) ?? null) : null;
  }

  private requireUser(actor: User | null): User {
    const user = this.actorFromStore(actor);
    if (!user)
      throw new RepositoryError('UNAUTHENTICATED', 'Sign in to do this');
    return user;
  }

  private requireOwner(actor: User | null): User {
    const user = this.requireUser(actor);
    if (user.role !== 'OWNER')
      throw new RepositoryError('FORBIDDEN', 'Owners only');
    return user;
  }

  private isCashier(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === 'CASHIER';
  }

  private isOwner(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === 'OWNER';
  }

  private isAdmin(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === 'ADMIN';
  }

  // ===========================================================================
  // Users
  // ===========================================================================

  getUser(id: Id): User {
    return ObjectUtil.copy(this.must(this.users, id, 'User'));
  }

  // ===========================================================================
  // Orders
  // ===========================================================================
  getOrders(query: OrderQuery, actor: User | null = null): PaginatedOrder {
    const cashier = this.requireOwner(actor);
    const q = OrderQuerySchema.parse({ ...query, cashierId: cashier.id });
    const filteredItems = this.orders.filter((item) => {
      const missmatchName =
        q.search && !item.customerName?.toLowerCase().includes(q.search);
      if (missmatchName) return false;
      // if (q.status === 'PAID' && item.status !== 'PAID') return false;
      // if (q.status === 'CANCELED' && item.status !== 'CANCELED') return false;
      // if (q.status === 'PENDING' && item.status !== 'PENDING') return false;
      return true;
    });
    const start = q.pageIndex * q.pageSize;
    const resp = PaginatedOrderSchema.parse({
      items: filteredItems
        .slice(start, start + q.pageSize)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      pageSize: q.pageSize,
      pageIndex: q.pageIndex,
    });
    return resp;
  }

  createPendingOrder(input: CreateOrder, actor: User | null = null): Order {
    const cashier = this.requireOwner(actor);
    const validatedInput = CreateOrderSchema.parse({
      ...input,
      cashierId: cashier.id,
    });
    const items = validatedInput.items.map((item) => ({
      ...item,
      subtotal: item.unitPrice * item.quantity,
    }));
    const totals = calculateOrderTotals(
      items.map(({ unitPrice, quantity }) => ({ unitPrice, quantity })),
      validatedInput.discount ?? 0,
    );
    const now = new Date().toISOString();
    const nextOrderNumber =
      this.orders.reduce((highest, existingOrder) => {
        const match = /^ord-(\d+)$/.exec(existingOrder.id);
        return match ? Math.max(highest, Number(match[1])) : highest;
      }, 0) + 1;
    const validatedOrder = OrderSchema.parse({
      id: `ord-${String(nextOrderNumber).padStart(3, '0')}`,
      customerName: validatedInput.customerName?.trim() || undefined,
      cashierId: validatedInput.cashierId,
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      total: totals.total,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    });
    this.orders = [validatedOrder, ...this.orders];
    return validatedOrder;
  }

  updateOrdersStatus(
    input: UpdateOrdersStatus,
    actor: User | null = null,
  ): Order[] {
    const cashier = this.requireOwner(actor);
    const validated = UpdateOrdersStatusSchema.parse({
      ...input,
      cashierId: cashier.id,
    });
    const selectedIds = new Set(validated.orderIds);
    const orders = this.orders;
    const selectedOrders = orders.filter((order) => selectedIds.has(order.id));
    if (selectedOrders.length !== selectedIds.size) {
      throw new RepositoryError(
        'NOT_FOUND',
        'One or more orders could not be found.',
      );
    }
    const normalizedCancelReason =
      validated.status === 'CANCELED'
        ? validated.cancelReason?.trim()
        : undefined;
    if (validated.status === 'CANCELED' && !normalizedCancelReason) {
      throw new RepositoryError(
        'VALIDATION',
        'A cancellation reason is required.',
      );
    }
    const now = new Date().toISOString();
    const updates = selectedOrders.map((order) => {
      const canTransition =
        order.status === 'PENDING' &&
        (validated.status === 'PAID' || validated.status === 'CANCELED');
      if (!canTransition) {
        throw new RepositoryError(
          'VALIDATION',
          `Order ${order.id} cannot transition from ${order.status} to ${validated.status}.`,
        );
      }
      return OrderSchema.parse({
        ...order,
        status: validated.status,
        updatedAt: now,
        ...(normalizedCancelReason !== undefined
          ? { cancelReason: normalizedCancelReason }
          : {}),
      });
    });
    const updatesById = new Map(updates.map((order) => [order.id, order]));
    this.orders = orders.map((order) => updatesById.get(order.id) ?? order);
    return OrderSchema.array().parse(updates);
  }

  // ===========================================================================
  // Products
  // ===========================================================================
  getProducts(
    query: ProductQuery,
    actor: User | null = null,
  ): PaginatedProduct {
    this.requireOwner(actor);
    // console.log('BE', query);
    const q = ProductQuerySchema.parse(query);
    const filteredItems = this.products.filter((item) => {
      const missmatchName =
        q.search && !item.name.toLowerCase().includes(q.search);
      const missmatchCategories =
        q.categoryIds.length > 0 &&
        !q.categoryIds.some((id) => item.categoryIds.includes(id));
      if (missmatchName || missmatchCategories) return false;
      if (q.visibility === 'active' && !item.isActive) return false;
      if (q.visibility === 'hidden' && item.isActive) return false;
      return true;
    });
    const start = q.pageIndex * q.pageSize;
    return PaginatedProductSchema.parse({
      items: filteredItems
        .slice(start, start + q.pageSize)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      pageSize: q.pageSize,
      pageIndex: q.pageIndex,
    });
  }

  getStats(query: ProductQuery, actor: User | null = null): ProductStats {
    const resp = this.getProducts(
      { ...query, pageIndex: 0, pageSize: 1_000 },
      actor,
    );
    const total = resp.items.length;
    const active = resp.items.filter((x) => x.isActive === true).length;
    return {
      total,
      active,
      hidden: total - active,
    };
  }

  createProduct(input: AddProduct, actor: User | null = null): Product {
    this.requireOwner(actor);
    const created = ProductSchema.parse({
      ...input,
      id: crypto.randomUUID(),
      createdAt: this.now(),
      updatedAt: this.now(),
    });
    this.products = [created, ...this.products];
    return created;
  }

  updateProduct(input: Product, actor: User | null = null): Product {
    this.requireOwner(actor);
    const found = this.must(this.products, input.id, 'Products');
    const updated: Product = {
      ...found,
      ...input,
      updatedAt: this.now(),
    };
    this.products = this.products.map((item) => {
      if (item.id === input.id) item = updated;
      return item;
    });
    return updated;
  }

  patchProduct(
    id: Id,
    input: PatchProduct,
    actor: User | null = null,
  ): Product {
    this.requireOwner(actor);
    const found = this.must(this.products, id, 'Products');
    const updated: Product = {
      ...found,
      ...input,
      updatedAt: this.now(),
    };
    this.products = this.products.map((item) => {
      if (item.id === id) item = updated;
      return item;
    });
    return updated;
  }

  deleteProduct(id: Id, actor: User | null = null): Product {
    this.requireOwner(actor);
    const deleted = this.must(this.products, id, 'Products');
    this.products = this.products.filter((p) => p.id !== id);
    return deleted;
  }

  // ===========================================================================
  // Product Categories
  // ===========================================================================

  private resolveCategory(
    input: AddProductCategory,
    actor: User,
  ): ProductCategory {
    this.requireOwner(actor);
    const exists = this.productCategories.find((x) => x.name === input.name);
    if (exists) {
      throw new RepositoryError('CONFLICT', 'This name already exists!');
    }
    return parseOrThrow(ProductCategorySchema, <ProductCategory>{
      id: this.nextId('category'),
      createdAt: this.now(),
      updatedAt: this.now(),
      ...input,
    });
  }

  getProductCategories(
    query: ProductCategoryQuery,
    actor: User | null = null,
  ): Paginated<ProductCategory> {
    this.requireOwner(actor);
    const q = ProductCategoryQuerySchema.parse(query);
    const filteredItems = this.productCategories.filter((item) => {
      if (q.visibility === 'active' && !item.active) return false;
      if (q.visibility === 'with-image' && !item.imageUrl) return false;
      if (q.visibility === 'no-image' && item.imageUrl) return false;
      const name = item.name.toLowerCase();
      if (q.search) return name.includes(q.search);
      return true;
    });
    const start = q.pageIndex * q.pageSize;
    return PaginatedProductCategorySchema.parse({
      items: filteredItems
        .slice(start, start + q.pageSize)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      pageSize: q.pageSize,
      pageIndex: q.pageIndex,
    });
  }

  getProductCategory(id: Id): ProductCategory {
    return ObjectUtil.copy(
      this.must(this.productCategories, id, 'ProductCategory'),
    );
  }

  addProductCategory(
    raw: AddProductCategory,
    actor: User | null,
  ): ProductCategory {
    const input = parseOrThrow(AddProductCategorySchema, raw);
    const resolved = this.resolveCategory(input, this.requireUser(actor));
    this.productCategories.push(resolved);
    return ObjectUtil.copy(resolved);
  }

  updateProductCategory(
    id: Id,
    raw: PatchProductCategory,
    actor: User | null,
  ): ProductCategory {
    const user = this.requireUser(actor);
    if (!this.isOwner(user)) {
      throw new RepositoryError(
        'FORBIDDEN',
        "You're now allowed for such action!",
      );
    }
    const category = this.must(this.productCategories, id, 'ProductCategory');
    Object.assign(
      category,
      parseOrThrow(PatchProductCategorySchema, { ...raw }),
    );
    const index = this.productCategories.findIndex((x) => x.id === category.id);
    if (index !== -1) {
      this.productCategories[index] = category;
    }
    return ObjectUtil.copy(category);
  }

  removeProductCategory(id: string, actor: User | null): ProductCategory {
    this.requireOwner(actor);
    const hasItems = !!this.products.find((p) => p.categoryIds.includes(id));
    if (hasItems) {
      throw new RepositoryError(
        'CONFLICT',
        'This category has products assigned to it',
        [
          'Remove or change all product assigned to such category and retry this!',
        ],
      );
    }
    const found = this.productCategories.find((x) => x.id === id);
    if (found) {
      const copied = ObjectUtil.copy(found);
      this.productCategories = this.productCategories.filter(
        (x) => x.id !== found.id,
      );
      return copied;
    } else {
      throw new RepositoryError('NOT_FOUND', "This category doesn't exist!");
    }
  }

  addImagePreset(input: ImagePresetInput, actor: User | null): ImagePreset {
    this.requireOwner(actor);
    ImagePresetInputSchema.parse(input);
    const found = !!this.images.find(
      (x) => x.url?.trim() === input.url?.trim(),
    );
    if (found) {
      throw new RepositoryError('CONFLICT', 'This image has been available');
    }
    const newImagePreset = ImagePresetSchema.parse({
      ...input,
      id: crypto.randomUUID(),
      createdAt: this.now(),
    });
    this.images.push(newImagePreset);
    return newImagePreset;
  }

  // TODO: paginate images later!
  getImagePresets(query: Query): PaginatedImagePresets {
    const q = QuerySchema.parse(query);
    const filteredItems = this.images.filter((item) => {
      return q.search ? item.label?.toLowerCase().includes(q.search) : item;
    });
    const start = q.pageIndex * q.pageSize;
    return PaginatedImagePresetsSchema.parse({
      items: filteredItems
        .slice(start, start + q.pageSize)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      pageSize: q.pageSize,
      pageIndex: q.pageIndex,
    });
  }

  removeImagePreset(url: string, actor: User | null): ImagePreset {
    this.requireOwner(actor);
    const index = this.images.findIndex((x) => x.url?.trim() === url.trim());
    if (index === -1) {
      throw new RepositoryError('NOT_FOUND', "This image doesn't exist!");
    }
    const copied = ObjectUtil.copy(this.images[index]);
    this.images = this.images.filter((x) => x.url !== url);
    return copied;
  }

  addProductCategoryColor(input: ColorPreset, actor: User | null): ColorPreset {
    this.requireOwner(actor);
    const found = !!this.colors.find((x) => x.hex.trim() === input.hex.trim());
    if (found) {
      throw new RepositoryError('CONFLICT', 'This color has already available');
    }
    this.colors.push(input);
    return input;
  }

  removeProductCategoryColor(hex: string, actor: User | null): ColorPreset {
    this.requireOwner(actor);
    const found = this.colors.find(
      (x) => x.hex.toLowerCase() === hex.toLowerCase(),
    );
    if (!found) {
      throw new RepositoryError('NOT_FOUND', "This color doesn't exist!");
    }
    const copied = ObjectUtil.copy(found);
    this.colors = this.colors.filter(
      (x) => x.hex.toLowerCase() !== hex.toLowerCase(),
    );
    return copied;
  }

  addProductCategoryIcon(input: PosIcon, actor: User | null): PosIcon {
    this.requireOwner(actor);
    const found = !!this.posIcons.find((x) => x.trim() === input.trim());
    if (found) {
      throw new RepositoryError('CONFLICT', 'This icon has already available');
    }
    this.posIcons.push(input);
    return input;
  }

  removeProductCategoryIcon(iconName: PosIcon, actor: User | null): PosIcon {
    this.requireOwner(actor);
    const found = this.posIcons.find(
      (x) => x.trim().toLowerCase() === iconName.trim().toLowerCase(),
    );
    if (!found) {
      throw new RepositoryError('NOT_FOUND', "This icon doesn't exist!");
    }
    const copied = ObjectUtil.copy(found);
    this.posIcons = this.posIcons.filter(
      (x) => x.trim().toLowerCase() !== iconName.trim().toLowerCase(),
    );
    return copied;
  }
}
