import {
  computed,
  debounced,
  Resource,
  resource,
  ResourceLoader,
  WritableResource,
  WritableSignal,
} from '@angular/core';
import { Id, Paginated, Query } from '@lib/shared-domain';

export type StoreLoaderOptions<T, Q> = {
  query: WritableSignal<Q>;
  loader: ResourceLoader<Paginated<T>, Q>;
  resourceId?: string;
  debounceTime?: number;
};

export class ItemsStore<T extends { id: Id }, Q extends Query> {
  readonly pageSizeOptions = [5, 10, 25, 50, 100];

  protected readonly _query: WritableSignal<Q>;
  protected readonly _debouncedQuery: Resource<Q>;
  protected readonly _loader: ResourceLoader<Paginated<T>, Q>;
  protected readonly _resource: WritableResource<Paginated<T> | undefined>;
  readonly initialQuery: Q;
  readonly _debounceTime = 100;

  constructor(options: StoreLoaderOptions<T, Q>) {
    this.initialQuery = options.query();
    this._query = options.query;
    this._loader = options.loader;
    this._debouncedQuery = debounced(this._query, options.debounceTime ?? 500);
    this._resource = resource<Paginated<T>, Q>({
      id: options.resourceId,
      params: () => this._debouncedQuery.value(),
      loader: this._loader,
    });
  }

  readonly items = computed(() => {
    if (!this._resource.hasValue()) return [];
    return this._resource.value().items;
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
    if (!this._resource.hasValue()) return;
    this._resource.update((resource) => {
      const items = [...resource.items, input];
      return { ...resource, items };
    });
  }

  protected update(input: T): void {
    if (!this._resource.hasValue()) return;
    this._resource.update((resource) => {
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
    if (!this._resource.hasValue()) return;
    this._resource.update((resource) => {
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
    if (!this._resource.hasValue()) return;
    this._resource.update((resource) => {
      const items = resource.items.filter((item) => item.id !== id);
      return { ...resource, items };
    });
  }
}
