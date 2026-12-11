import { computed, inject, resource, Service, signal } from '@angular/core';
import type {
  AddProductCategory,
  ProductCategoryColorPreset as ColorPreset,
  Id,
  PatchProductCategory,
  PosIcon,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/console-domain';
import { EntityMap, ObjectUtil } from '@lib/shared-utils';

import { PresetRepo } from '../repos/preset.repo';
import { ProductCategoryRepo } from '../repos/product-category.repo';
import { ItemsStore } from './items.store';

@Service({ autoProvided: false })
export class ProductCategoriesStore extends ItemsStore<
  ProductCategory,
  ProductCategoryQuery
> {
  readonly #repo = inject(ProductCategoryRepo);
  readonly #presetRepo = inject(PresetRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: ({ params, abortSignal }) =>
        this.#repo.list(params, { signal: abortSignal }),
      resourceId: 'product-categories',
      query: signal({
        visibility: 'all',
        sort: 'createdAt',
        pageSize: 100,
        pageIndex: 0,
        search: '',
      }),
    });
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();

  readonly itemsMap = computed<EntityMap<ProductCategory>>(() => {
    const categories = this.items();
    return ObjectUtil.arrayToEntityMap(categories, (x) => x.id);
  });

  readonly iconsResource = resource({
    id: 'product-category-icons',
    loader: ({ abortSignal }) =>
      this.#presetRepo.getIconPresets({ signal: abortSignal }),
  });

  readonly colorsResource = resource({
    id: 'product-category-colors',
    loader: ({ abortSignal }) =>
      this.#presetRepo.getColorPresets({ signal: abortSignal }),
  });

  readonly icons = computed(() => {
    return this.iconsResource.hasValue() ? this.iconsResource.value() : [];
  });

  readonly colors = computed(() => {
    return this.colorsResource.hasValue() ? this.colorsResource.value() : [];
  });

  readonly activeItemsCount = computed(() => {
    return this.items().filter((c) => c.active).length;
  });

  refreshWorkspaceData(): void {
    const queryChanged = this.resetQuery();
    this.clear();
    if (!queryChanged) this.reload();
    this.iconsResource.value.set([]);
    this.iconsResource.reload();
  }

  clearWorkspaceData(): void {
    this.clear();
    this.iconsResource.value.set([]);
  }

  async addItem(item: AddProductCategory): Promise<ProductCategory> {
    const newItem = await this.#repo.create(item);
    this.reload();
    return newItem;
  }

  async patchItem(
    id: Id,
    changes: PatchProductCategory,
  ): Promise<ProductCategory> {
    const updated = await this.#repo.patch(id, changes);
    this.update(updated);
    return updated;
  }

  async removeItem(id: Id): Promise<ProductCategory> {
    const removed = await this.#repo.remove(id);
    this.reload();
    return removed;
  }

  addIcon = async (input: PosIcon): Promise<PosIcon> => {
    const newIcon = await this.#presetRepo.addIconPreset(input);
    if (this.iconsResource.hasValue()) {
      this.iconsResource.update((icons) => [...icons, newIcon]);
    }
    return newIcon;
  };

  removeIcon = async (iconName: string): Promise<void> => {
    const removedIcon = await this.#presetRepo.removeIconPreset(iconName);
    if (this.iconsResource.hasValue()) {
      this.iconsResource.update((icons) =>
        icons.filter((x) => x !== removedIcon),
      );
    }
  };

  addColor = async (input: ColorPreset): Promise<ColorPreset> => {
    const newItem = await this.#presetRepo.addColorPreset(input);
    if (this.colorsResource.hasValue()) {
      this.colorsResource.update((colors) => [...colors, newItem]);
    }
    return newItem;
  };

  removeColor = async (hex: string): Promise<void> => {
    const removedItem = await this.#presetRepo.removeColorPreset(hex);
    if (this.colorsResource.hasValue()) {
      this.colorsResource.update((colors) =>
        colors.filter((x) => x.hex !== removedItem.hex),
      );
    }
  };
}
