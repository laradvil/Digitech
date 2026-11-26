import { computed, inject, resource, Service, signal } from '@angular/core';
import type {
  AddProductCategory,
  ProductCategoryColorPreset as ColorPreset,
  Id,
  ImagePreset,
  PatchProductCategory,
  PosIcon,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/shared-domain';
import { EntityMap, ObjectUtil } from '@lib/shared-utils';

import { ProductCategoryRepo } from '../repos/product-category.repo';
import { ItemsStore } from './product.state';

@Service()
export class ProductCategoriesStore extends ItemsStore<
  ProductCategory,
  ProductCategoryQuery
> {
  readonly #repo = inject(ProductCategoryRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: async (opts) => await this.#repo.list(opts.params),
      resourceId: "product-categories",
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
    loader: async () => await this.#repo.getIconPresets(),
  });

  readonly colorsResource = resource({
    id: 'product-category-colors',
    loader: async () => await this.#repo.getColorPresets(),
  });

  readonly imagesResource = resource({
    id: 'product-category-images',
    loader: async () => await this.#repo.getImagePresets(),
  });

  readonly icons = computed(() => {
    return this.iconsResource.hasValue() ? this.iconsResource.value() : [];
  });

  readonly colors = computed(() => {
    return this.colorsResource.hasValue() ? this.colorsResource.value() : [];
  });

  readonly images = computed(() => {
    return this.imagesResource.hasValue() ? this.imagesResource.value() : [];
  });

  readonly activeItemsCount = computed(() => {
    return this.items().filter((c) => c.active).length;
  });

  async addItem(item: AddProductCategory) {
    const newItem = await this.#repo.create(item);
    this.create(newItem);
    return newItem;
  }

  async patchItem(id: Id, changes: PatchProductCategory) {
    const updated = await this.#repo.patch(id, changes);
    this.update(updated);
    return updated;
  }

  async removeItem(id: Id) {
    const removed = await this.#repo.remove(id);
    this.remove(removed.id);
    return removed;
  }

  addIcon = async (input: PosIcon) => {
    const newIcon = await this.#repo.addIconPreset(input);
    if (this.iconsResource.hasValue()) {
      this.iconsResource.update((icons) => [...icons, newIcon]);
    }
    return newIcon;
  };

  removeIcon = async (iconName: string) => {
    const removedIcon = await this.#repo.removeIconPreset(iconName);
    if (this.iconsResource.hasValue()) {
      this.iconsResource.update((icons) => {
        return icons.filter((x) => x !== removedIcon);
      });
    }
  };

  addColor = async (input: ColorPreset) => {
    const newItem = await this.#repo.addColorPreset(input);
    if (this.colorsResource.hasValue()) {
      this.colorsResource.update((colors) => {
        return [...colors, newItem];
      });
    }
    return newItem;
  };

  removeColor = async (hex: string) => {
    const removedItem = await this.#repo.removeColorPreset(hex);
    if (this.colorsResource.hasValue()) {
      this.colorsResource.update((colors) => {
        return colors.filter((x) => x.hex !== removedItem.hex);
      });
    }
  };

  addImage = async (image: ImagePreset) => {
    const newItem = await this.#repo.addImagePreset(image);
    if (this.imagesResource.hasValue()) {
      this.imagesResource.update((images) => [...images, newItem]);
    }
    return newItem;
  };

  removeImage = async (url: string) => {
    const removed = await this.#repo.removeImagePreset(url);
    if (this.imagesResource.hasValue()) {
      this.imagesResource.update((images) => {
        return images.filter((x) => x.url !== removed.url);
      });
    }
    return removed;
  };
}
