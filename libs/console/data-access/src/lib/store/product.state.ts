import {
  computed,
  resource,
  ResourceLoader,
  WritableResource,
  WritableSignal,
} from '@angular/core';
import { Id } from '@lib/shared-domain';

type Paginated<T> = {
  items: T[];
  pageIndex: number;
  pageSize: number;
};

type Query = {
  search: string;
  sort: string;
  pageIndex: number;
  pageSize: number;
};

export type StoreLoaderOptions<T, Q> = {
  _query: WritableSignal<Q>;
  _loader: ResourceLoader<Paginated<T>, Q>;
};

export class ItemsStore<T extends { id: Id }, Q extends Query> {
  readonly pageSizeOptions = [4, 8, 12, 24];

  readonly _query: WritableSignal<Q>;
  readonly _loader: ResourceLoader<Paginated<T>, Q>;
  readonly resource: WritableResource<Paginated<T> | undefined>;
  readonly initialQuery: Q;

  constructor(options: StoreLoaderOptions<T, Q>) {
    this._query = options._query;
    this.initialQuery = options._query();
    this._loader = options._loader;
    this.resource = resource<Paginated<T>, Q>({
      params: () => this._query(),
      loader: this._loader,
    });
  }

  readonly items = computed(() => {
    if (!this.resource.hasValue()) return [];
    return this.resource.value().items;
  });

  readonly itemsCount = computed(() => this.items().length);

  patchQuery(patchUpdate: Partial<Q> | ((v: Q) => Q)): void {
    const updateFn =
      typeof patchUpdate === 'function'
        ? patchUpdate
        : (q: Q) => ({ ...q, ...patchUpdate });
    this._query.update(updateFn);
  }

  resetQuery(): void {
    this._query.set(this.initialQuery);
  }

  protected create(input: T): void {
    if (!this.resource.hasValue()) return;
    this.resource.update((resource) => {
      const items = [...resource.items, input];
      return { ...resource, items };
    });
  }

  protected update(input: T): void {
    if (!this.resource.hasValue()) return;
    this.resource.update((resource) => {
      const items = resource.items.map((item) => {
        if (item.id === input.id) {
          item = { ...item, ...input };
        }
        return item;
      });
      return { ...resource, items };
    });
  }

  protected patch(id: Id, input: Partial<Omit<T, 'id'>>): void {
    if (!this.resource.hasValue()) return;
    this.resource.update((resource) => {
      const items = resource.items.map((item) => {
        if (item.id === id) {
          item = { ...item, ...input };
        }
        return item;
      });
      return { ...resource, items };
    });
  }

  protected remove(id: Id): void {
    if (!this.resource.hasValue()) return;
    this.resource.update((resource) => {
      const items = resource.items.filter((item) => item.id !== id);
      return { ...resource, items };
    });
  }
}
