import {
  computed,
  debounced,
  Resource,
  resource,
  ResourceLoader,
  Signal,
  WritableResource,
  WritableSignal,
} from '@angular/core';
import { Id, Paginated, Query } from '@lib/console-domain';

export type StoreLoaderOptions<T, Q> = {
  query: WritableSignal<Q>;
  loader: ResourceLoader<Paginated<T>, Q>;
  resourceId?: string;
  debounceTime?: number;
  enabled?: Signal<boolean>;
};

export class ItemsStore<T extends { id: Id }, Q extends Query> {
  readonly pageSizeOptions = [5, 10, 25, 50, 100];

  protected readonly _query: WritableSignal<Q>;
  protected readonly _debouncedQuery: Resource<Q>;
  protected readonly _loader: ResourceLoader<Paginated<T>, Q>;
  protected readonly _resource: WritableResource<Paginated<T> | undefined>;
  readonly initialQuery: Q;

  constructor(options: StoreLoaderOptions<T, Q>) {
    this.initialQuery = options.query();
    this._query = options.query;
    this._loader = options.loader;
    this._debouncedQuery = debounced(this._query, options.debounceTime ?? 500);
    this._resource = resource<Paginated<T>, Q | undefined>({
      id: options.resourceId,
      params: () =>
        options.enabled && !options.enabled()
          ? undefined
          : this._debouncedQuery.value(),
      loader: (request) => {
        if (request.params === undefined) {
          throw new Error('Store loader requires query parameters.');
        }
        return this._loader({ ...request, params: request.params });
      },
    });
  }

  readonly items = computed(() => {
    if (!this._resource.hasValue()) return [];
    return this._resource.value().items;
  });

  readonly total = computed(() => {
    if (!this._resource.hasValue()) return 0;
    return this._resource.value().total;
  });

  readonly itemsCount = computed(() => this.items().length);
  readonly isLoading = computed(() => this._resource.isLoading());
  readonly error = computed(() => this._resource.error());
  readonly hasValue = computed(() => this._resource.hasValue());

  reload(): void {
    this._resource.reload();
  }

  clear(): void {
    this._resource.set(undefined);
  }

  clearAndReload(): void {
    this.clear();
    this._resource.reload();
  }

  patchQuery(patchUpdate: Partial<Q> | ((v: Q) => Q)): void {
    const updateFn =
      typeof patchUpdate === 'function'
        ? patchUpdate
        : (q: Q) => ({ ...q, ...patchUpdate });
    this._query.update(updateFn);
  }

  resetQuery(): boolean {
    if (this._query() === this.initialQuery) return false;
    this._query.set(this.initialQuery);
    return true;
  }

  protected create(input: T): void {
    if (!this._resource.hasValue()) return;
    this._resource.update((res) => {
      const items = [input, ...res.items];
      return { ...res, items, total: res.total + 1 };
    });
  }

  protected update(input: T): void {
    if (!this._resource.hasValue()) return;
    this._resource.update((res) => {
      const items = res.items.map((item) =>
        item.id === input.id ? { ...item, ...input } : item,
      );
      return { ...res, items };
    });
  }

  protected patch(id: Id, input: Partial<Omit<T, 'id'>>): void {
    if (!this._resource.hasValue()) return;
    this._resource.update((res) => {
      const items = res.items.map((item) =>
        item.id === id ? { ...item, ...input } : item,
      );
      return { ...res, items };
    });
  }

  protected remove(id: Id): void {
    if (!this._resource.hasValue()) return;
    this._resource.update((res) => {
      const items = res.items.filter((item) => item.id !== id);
      return { ...res, items, total: Math.max(0, res.total - 1) };
    });
  }
}
