import {
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  Service,
  signal,
} from '@angular/core';
import {
  AddProduct,
  Id,
  PaginatedProduct,
  PaginatedProductSchema,
  PatchProduct,
  PatchProductSchema,
  Product,
  ProductQuery,
  ProductStatsSchema,
} from '@lib/shared-domain';

import { ProductRepo } from '../repos/product.repo';
import { ProductStatePendingMixin } from './product.state';

const RELOAD_DEBOUNCE_MS = 120;

@Service()
export class ProductStore extends ProductStatePendingMixin {
  readonly #destroyRef = inject(DestroyRef);
  readonly #repo = inject(ProductRepo);
  readonly #query = signal<ProductQuery | undefined>(undefined);
  readonly #refreshTick = signal(0);

  #reloadTimer: ReturnType<typeof setTimeout> | undefined;

  #clearReloadTimer(): void {
    if (this.#reloadTimer !== undefined) {
      clearTimeout(this.#reloadTimer);
      this.#reloadTimer = undefined;
    }
  }

  constructor() {
    super();
    this.#destroyRef.onDestroy(() => {
      this.#clearReloadTimer();
    });
  }

  setQuery(query: ProductQuery | undefined): void {
    this.actions.set([]);
    this.#query.set(query);
  }

  readonly #list = this.#repo.pageResource(this.#query, this.#refreshTick);
  readonly #stats = this.#repo.statsResource(this.#refreshTick);

  readonly #page = linkedSignal<
    PaginatedProduct | undefined | null,
    PaginatedProduct | undefined
  >({
    computation: (next, previous) => {
      return next === null ? undefined : (next ?? previous?.value);
    },
    source: () => {
      return this.#list.status() === 'idle'
        ? null
        : this.#list.hasValue()
          ? this.#list.value()
          : undefined;
    },
  });

  /** Materialized view of server page + all currently active optimistic ops. */
  readonly #materialized = computed(() => {
    const baseItems = this.#page()?.items ?? [];
    const baseTotal = this.#page()?.total ?? 0;
    const ops = this.actions();
    const addedItems: Product[] = [];
    const deletedServerIds = new Set<string>();

    let items: Product[] = [...baseItems];
    let totalDelta = 0;
    let activeDelta = 0;
    let hiddenDelta = 0;

    const getActiveFlag = (
      p: Partial<Product> | undefined,
    ): boolean | undefined => {
      return p ? Boolean((p as { isActive?: boolean }).isActive) : undefined;
    };

    for (const op of ops) {
      switch (op.kind) {
        case 'add': {
          addedItems.unshift(op.product);
          totalDelta += 1;
          if (op.isActive) activeDelta += 1;
          else hiddenDelta += 1;
          break;
        }
        case 'update': {
          const prevActive = getActiveFlag(op.previousProduct);
          const nextActive = getActiveFlag(op.changes);
          if (
            prevActive !== undefined &&
            nextActive !== undefined &&
            prevActive !== nextActive
          ) {
            activeDelta += nextActive ? 1 : -1;
            hiddenDelta += nextActive ? -1 : 1;
          }
          items = items.map((p) =>
            p.id === op.id ? { ...p, ...op.changes } : p,
          );
          for (let i = 0; i < addedItems.length; i++) {
            if (addedItems[i].id === op.id) {
              addedItems[i] = { ...addedItems[i], ...op.changes };
            }
          }
          break;
        }
        case 'patchActive': {
          if (
            op.previousIsActive !== undefined &&
            op.previousIsActive !== op.isActive
          ) {
            activeDelta += op.isActive ? 1 : -1;
            hiddenDelta += op.isActive ? -1 : 1;
          }
          items = items.map((p) => {
            return p.id === op.id ? { ...p, isActive: op.isActive } : p;
          });
          for (let i = 0; i < addedItems.length; i++) {
            if (addedItems[i].id === op.id) {
              addedItems[i] = {
                ...addedItems[i],
                isActive: op.isActive,
              };
            }
          }
          break;
        }
        case 'delete': {
          const prevActive = getActiveFlag(op.previousProduct);
          if (op.previousProduct) {
            totalDelta -= 1;
            if (prevActive) activeDelta -= 1;
            else hiddenDelta -= 1;
          }
          if (op.wasOptimisticallyAdded) {
            const idx = addedItems.findIndex((p) => p.id === op.id);
            if (idx !== -1) addedItems.splice(idx, 1);
          } else {
            deletedServerIds.add(op.id);
          }
          break;
        }
      }
    }

    const visibleExisting = items.filter((p) => !deletedServerIds.has(p.id));
    const q = this.#query();
    const visibleAdded = q && q.pageIndex === 1 ? addedItems : [];
    const merged = [...visibleAdded, ...visibleExisting];

    const ResponseSchema = PaginatedProductSchema.extend({
      statsDelta: ProductStatsSchema,
    });
    const response = ResponseSchema.parse({
      items: q ? merged.slice(0, q.pageSize) : merged,
      total: Math.max(0, baseTotal + totalDelta),
      pageIndex: q?.pageIndex ?? 1,
      pageSize: q?.pageSize ?? 10,
      statsDelta: {
        total: totalDelta,
        active: activeDelta,
        hidden: hiddenDelta,
      },
    });
    return response;
  });

  readonly products = computed<readonly Product[]>(
    () => this.#materialized().items,
  );

  readonly total = computed(() => this.#materialized().total);
  readonly loading = this.#list.isLoading;
  readonly error = this.#list.error;
  readonly isResolved = computed(() => this.#list.status() === 'resolved');

  readonly totalCount = computed(() =>
    Math.max(
      0,
      this.#stats.value().total + this.#materialized().statsDelta.total,
    ),
  );

  readonly activeCount = computed(() =>
    Math.max(
      0,
      this.#stats.value().active + this.#materialized().statsDelta.active,
    ),
  );

  readonly hiddenCount = computed(() =>
    Math.max(
      0,
      this.#stats.value().hidden + this.#materialized().statsDelta.hidden,
    ),
  );

  /**
   * Coalesces rapid reload() calls (e.g., when several mutations finish back-to-back)
   * into a single refresh after a short quiet period.
   */
  reload(debounceMs: number = RELOAD_DEBOUNCE_MS): void {
    this.#clearReloadTimer();
    if (debounceMs <= 0) {
      this.#refreshTick.update((n) => n + 1);
      return;
    }
    this.#reloadTimer = setTimeout(() => {
      this.#reloadTimer = undefined;
      this.#refreshTick.update((n) => n + 1);
    }, debounceMs);
  }

  /** Triggers an immediate refresh without waiting for any pending debounce window. */
  reloadNow(): void {
    this.reload(0);
  }

  #removeOp(opId: string): void {
    this.actions.update((list) => list.filter((op) => op.opId !== opId));
  }

  #findCurrentProduct(id: Id): Product | undefined {
    return this.#materialized().items.find((p) => p.id === id);
  }

  async add(input: AddProduct): Promise<void> {
    const opId = crypto.randomUUID();
    const now = new Date().toISOString();
    const isActive = Boolean(input.isActive ?? true);

    const optimisticProduct: Product = {
      ...input,
      id: `temp-${opId}`,
      createdAt: now,
      updatedAt: now,
    };

    this.actions.update((list) => [
      ...list,
      {
        opId,
        kind: 'add',
        product: optimisticProduct,
        isActive,
      },
    ]);

    try {
      await this.#repo.create(input);
      this.#removeOp(opId);
      this.reload();
    } catch (err) {
      this.#removeOp(opId);
      throw err;
    }
  }

  async update(id: Id, input: PatchProduct): Promise<void> {
    const opId = crypto.randomUUID();
    const patch = PatchProductSchema.parse(input);
    const previousProduct = this.#findCurrentProduct(id);
    this.actions.update((list) => [
      ...list,
      {
        opId,
        kind: 'update',
        id,
        changes: patch,
        previousProduct,
      },
    ]);

    try {
      await this.#repo.update(id, input);
      this.#removeOp(opId);
      this.reload();
    } catch (err) {
      this.#removeOp(opId);
      throw err;
    }
  }

  async setActive(id: Product['id'], isActive: boolean): Promise<void> {
    const opId = crypto.randomUUID();
    const current = this.#findCurrentProduct(id);
    const previousIsActive = current ? Boolean(current.isActive) : undefined;
    this.actions.update((list) => [
      ...list,
      {
        opId,
        kind: 'patchActive',
        id,
        isActive,
        previousIsActive,
      },
    ]);

    try {
      await this.#repo.patchActive(id, isActive);
      this.#removeOp(opId);
      this.reload();
    } catch (err) {
      this.#removeOp(opId);
      throw err;
    }
  }

  async remove(id: Product['id']): Promise<void> {
    const opId = crypto.randomUUID();
    const previousProduct = this.#findCurrentProduct(id);
    const wasOptimisticallyAdded = this.actions().some(
      (op) => op.kind === 'add' && op.product.id === id,
    );

    this.actions.update((list) => [
      ...list,
      {
        opId,
        kind: 'delete',
        id,
        previousProduct,
        wasOptimisticallyAdded,
      },
    ]);

    try {
      await this.#repo.delete(id);
      this.#removeOp(opId);
      this.reload();
    } catch (err) {
      this.#removeOp(opId);
      throw err;
    }
  }
}
