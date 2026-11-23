import { Injectable, resource, ResourceRef, Signal } from '@angular/core';
import {
  AddProduct,
  Id,
  PaginatedProduct,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
} from '@lib/shared-domain';
import { lastValueFrom } from 'rxjs';

import { ProductRepo } from '../../repos/product.repo';
import { MockBase } from '../mock-base';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class MockProductRepo extends MockBase implements ProductRepo {
  pageResource(
    query: Signal<ProductQuery | undefined>,
    refreshTick: Signal<number>,
  ): ResourceRef<PaginatedProduct | undefined> {
    return resource({
      params: () => {
        const q = query();
        return q ? { query: q, tick: refreshTick() } : undefined;
      },
      loader: async ({ params, abortSignal }): Promise<PaginatedProduct> => {
        await delay(200);
        if (abortSignal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        return await lastValueFrom(
          this.respond(() => {
            return this.db.getProducts(params.query, this.actor);
          }),
        );
      },
    });
  }

  statsResource(refreshTick: Signal<number>): ResourceRef<ProductStats> {
    return resource({
      params: () => refreshTick(),
      defaultValue: { total: 0, active: 0, hidden: 0 },
      loader: async (): Promise<ProductStats> => {
        await delay(100);
        return await lastValueFrom(
          this.respond(() => this.db.getStats(this.actor)),
        );
      },
    });
  }

  async create(input: AddProduct): Promise<Product> {
    await delay(150);
    return await lastValueFrom(
      this.respond(() => {
        return this.db.createProduct(input, this.actor);
      }),
    );
  }

  async update(id: Id, changes: PatchProduct): Promise<Product> {
    await delay(150);
    return await lastValueFrom(
      this.respond(() => {
        return this.db.patchProduct(id, changes, this.actor);
      }),
    );
  }

  async patchActive(id: Product['id'], isActive: boolean): Promise<Product> {
    await delay(150);
    return await lastValueFrom(
      this.respond(() => {
        return this.db.patchProductActive(id, isActive, this.actor);
      }),
    );
  }

  async delete(id: Product['id']): Promise<Product> {
    await delay(150);
    return await lastValueFrom(
      this.respond(() => {
        return this.db.deleteProduct(id, this.actor);
      }),
    );
  }
}
