import { InjectionToken } from "@angular/core";

import { parseOrThrow, RepositoryError } from "@lib/shared-data-access";
import type {
  Id,
  Order,
  Payment,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
} from "@lib/shared-domain";
import {
  ProductCategoryInput,
  ProductCategoryInputSchema,
  ProductCategorySchema,
} from "@lib/shared-domain";
import { ObjectUtil, TimeUtil } from "@lib/shared-utils";
import { Seed } from "./seeds";

export const MOCK_DB = new InjectionToken<MockDatabase>("MOCK_DB");

export class MockDatabase {
  readonly users: User[];
  readonly products: Product[];
  readonly productCategories: ProductCategory[];
  readonly payments: Payment[];
  readonly orders: Order[];
  readonly transactions: Transaction[];
  readonly receipts: Receipt[];
  readonly transactionsHistory: TransactionHistory;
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
    this.transactionsHistory = ObjectUtil.copy(seed.transactionsHistory);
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
    if (!found) throw new RepositoryError("NOT_FOUND", `${label} "${id}" not found`);
    return found;
  }

  /** Re-read the actor from the store so a stale client copy can never grant a role. */
  private actorFromStore(actor: User | null): User | null {
    return actor ? (this.users.find((u) => u.id === actor.id) ?? null) : null;
  }

  private requireUser(actor: User | null): User {
    const user = this.actorFromStore(actor);
    if (!user) throw new RepositoryError("UNAUTHENTICATED", "Sign in to do this");
    return user;
  }

  private requireOwner(actor: User | null): User {
    const user = this.requireUser(actor);
    if (user.role !== "OWNER") throw new RepositoryError("FORBIDDEN", "Owners only");
    return user;
  }

  private isCashier(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === "CASHIER";
  }

  private isOwner(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === "OWNER";
  }

  private isAdmin(actor: User | null): boolean {
    const user = this.actorFromStore(actor);
    return !!user && user.role === "ADMIN";
  }

  // ===========================================================================
  // Users
  // ===========================================================================

  getUser(id: Id): User {
    return ObjectUtil.copy(this.must(this.users, id, "User"));
  }

  // ===========================================================================
  // Product Categories
  // ===========================================================================

  private resolveCategory(input: ProductCategoryInput, actor: User): ProductCategory {
    this.requireOwner(actor);
    const exists = this.productCategories.find((x) => x.name === input.name);
    if (exists) {
      throw new RepositoryError("CONFLICT", "This name already exists!");
    }
    return parseOrThrow(ProductCategorySchema, {
      id: this.nextId("category"),
      ...input,
    });
  }

  getProductCategory(id: Id): ProductCategory {
    return ObjectUtil.copy(this.must(this.productCategories, id, "ProductCategory"));
  }

  addProductCategory(raw: ProductCategoryInput, actor: User | null): ProductCategory {
    const input = parseOrThrow(ProductCategoryInputSchema, raw);
    const resolved = this.resolveCategory(input, this.requireUser(actor));
    this.productCategories.push(resolved);
    return ObjectUtil.copy(resolved);
  }

  updateProductCategory(id: Id, patch: ProductCategoryInput, actor: User | null): ProductCategory {
    const user = this.requireUser(actor);
    if (!this.isOwner(user)) {
      throw new RepositoryError("FORBIDDEN", "You're now allowed for such action!");
    }
    const category = this.must(this.productCategories, id, "ProductCategory");
    Object.assign(category, parseOrThrow(ProductCategorySchema, { ...patch }));
    const index = this.productCategories.findIndex((x) => x.id === category.id);
    if (index !== -1) {
      this.productCategories[index] = category;
    }
    return ObjectUtil.copy(category);
  }

  removeProductCategory(id: string, actor: User | null): ProductCategory {
    this.requireOwner(actor);
    const hasItems = !!this.products.find((p) => p.categoryId === id);
    if (hasItems) {
      throw new RepositoryError("CONFLICT", "This category has products assigned to it", [
        "Remove or change all product assigned to such category and retry this!",
      ]);
    }
    const index = this.productCategories.findIndex((x) => x.id === id);
    if (index !== -1) {
      const copied = ObjectUtil.copy(this.productCategories[index]);
      delete this.productCategories[index];
      return copied;
    } else {
      throw new RepositoryError("NOT_FOUND", "This category doesn't exist!");
    }
  }
}
