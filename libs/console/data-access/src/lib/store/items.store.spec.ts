import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ItemsStore } from './items.store';

describe('ItemsStore', () => {
  it('exposes paginated resource state and reload()', async () => {
    TestBed.configureTestingModule({});

    const store = TestBed.runInInjectionContext(
      () =>
        new ItemsStore<{ id: string; name: string }, { search: string }>({
          query: signal({ search: '' }),
          loader: async () => ({
            items: [{ id: '1', name: 'Test' }],
            pageIndex: 0,
            pageSize: 5,
            total: 1,
          }),
          debounceTime: 0,
        }),
    );

    await TestBed.inject(ApplicationRef).whenStable();

    expect(store.items().map((item) => item.name)).toEqual(['Test']);
    expect(store.total()).toBe(1);
    expect(store.isLoading()).toBe(false);
    expect(store.hasValue()).toBe(true);
    expect(() => store.reload()).not.toThrow();
  });
});
