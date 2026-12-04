import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
} from '@lib/console-data-access';
import { describe, expect, it } from 'vitest';

import { terminalRoutes } from './terminal.routes';

describe('terminal route providers', () => {
  it('creates console stores in the route environment', () => {
    const injector = createEnvironmentInjector(
      terminalRoutes[0].providers ?? [],
      TestBed.inject(EnvironmentInjector),
    );

    try {
      expect(injector.get(ProductCategoriesStore)).toBeInstanceOf(
        ProductCategoriesStore,
      );
      expect(injector.get(ProductStore)).toBeInstanceOf(ProductStore);
      expect(injector.get(ImagePresetsStore)).toBeInstanceOf(ImagePresetsStore);
      expect(injector.get(OrderStore)).toBeInstanceOf(OrderStore);
    } finally {
      injector.destroy();
    }
  });
});
