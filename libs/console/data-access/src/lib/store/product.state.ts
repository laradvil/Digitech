import { computed, signal } from '@angular/core';
import { Id, PatchProduct, Product, ProductStats } from '@lib/shared-domain';

export interface ProductState {
  added: readonly Product[];
  updatedById: Readonly<Record<string, Product>>;
  deletedIds: ReadonlySet<string>;
  statsDelta: ProductStats;
}

export const PRODUCT_STATE: ProductState = {
  added: [],
  updatedById: {},
  deletedIds: new Set<string>(),
  statsDelta: { total: 0, active: 0, hidden: 0 },
};

export type ProductActionAdd = {
  readonly opId: string;
  readonly kind: 'add';
  readonly product: Product;
  readonly isActive: boolean;
};

export type ProductActionUpdate = {
  readonly opId: string;
  readonly kind: 'update';
  readonly id: Id;
  readonly changes: PatchProduct;
  readonly previousProduct: Product | undefined;
};

export type ProductActionPatchActive = {
  readonly opId: string;
  readonly kind: 'patchActive';
  readonly id: Id;
  readonly isActive: boolean;
  readonly previousIsActive: boolean | undefined;
};

export type ProductActionDelete = {
  readonly opId: string;
  readonly kind: 'delete';
  readonly id: Id;
  readonly previousProduct: Product | undefined;
  readonly wasOptimisticallyAdded: boolean;
};

export type ProductActions =
  | ProductActionAdd
  | ProductActionUpdate
  | ProductActionPatchActive
  | ProductActionDelete;

export class ProductStatePendingMixin {
  readonly actions = signal<readonly ProductActions[]>([]);

  /** True when at least one add/update/patchActive/delete is currently in-flight. */
  readonly isMutating = computed(() => this.actions().length > 0);

  /** True specifically when a new product creation (`add`) is in-flight. */
  readonly isAdding = computed(() =>
    this.actions().some((op) => op.kind === 'add'),
  );

  /** Set of product IDs with an active update, patchActive, or delete in-flight. */
  readonly pendingProductIds = computed<ReadonlySet<Product['id']>>(() => {
    const ids = new Set<Product['id']>();
    for (const op of this.actions()) {
      const isValidOp =
        op.kind === 'update' ||
        op.kind === 'patchActive' ||
        op.kind === 'delete';
      if (isValidOp) {
        ids.add(op.id);
      }
    }
    return ids;
  });

  /** Returns a reactive signal indicating whether a specific product has an in-flight mutation. */
  isProductPending(id: Product['id']) {
    return computed(() => this.pendingProductIds().has(id));
  }

  /** Optional: returns the active mutation kind for a product (e.g. 'patchActive' | 'delete' | 'update'). */
  productPendingKind(id: Product['id']) {
    return computed<ProductActions['kind'] | undefined>(() => {
      const ops = this.actions();
      for (let i = ops.length - 1; i >= 0; i--) {
        const op = ops[i];
        const isValidOp =
          op.kind === 'patchActive' ||
          op.kind === 'delete' ||
          op.kind === 'update';
        if (isValidOp && op.id === id) return op.kind;
      }
      return undefined;
    });
  }
}
