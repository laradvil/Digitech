import { signal } from '@angular/core';
import { Id } from '@lib/shared-domain';

export class ItemsStore<T extends { id: Id }> {
  readonly #items = signal<T[]>([]);
  readonly items = this.#items.asReadonly();

  protected setAll(input: T[]): void {
    this.#items.set(input);
  }

  protected create(input: T): void {
    this.#items.update((items) => {
      return [...items, input];
    });
  }

  protected update(input: T): void {
    this.#items.update((items) => {
      return items.map((item) => {
        if (item.id === input.id) {
          item = { ...item, ...input };
        }
        return item;
      });
    });
  }

  protected patch(id: Id, input: Partial<Omit<T, 'id'>>): void {
    this.#items.update((items) => {
      return items.map((item) => {
        if (item.id === id) {
          item = { ...item, ...input };
        }
        return item;
      });
    });
  }

  protected remove(id: Id): void {
    this.#items.update((items) => {
      return items.filter((item) => item.id !== id);
    });
  }
}
