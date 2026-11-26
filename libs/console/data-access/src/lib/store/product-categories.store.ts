import { computed, Service, signal } from '@angular/core';
import type {
  ColorPreset,
  Id,
  ImagePreset,
  PatchProductCategory,
  PosIcon,
  ProductCategory,
  ProductCategoryColorPreset,
} from '@lib/shared-domain';
import { EntityMap, ObjectUtil } from '@lib/shared-utils';

@Service()
export class ProductCategoriesStore {
  #categories = signal<ProductCategory[]>([]);
  #icons = signal<PosIcon[]>([]);
  #colors = signal<ProductCategoryColorPreset[]>([]);
  #images = signal<ImagePreset[]>([]);

  readonly categories = this.#categories.asReadonly();
  readonly icons = this.#icons.asReadonly();
  readonly colors = this.#colors.asReadonly();
  readonly images = this.#images.asReadonly();

  readonly categoriesMap = computed<EntityMap<ProductCategory>>(() => {
    const categories = this.categories();
    return ObjectUtil.arrayToEntityMap(categories, (x) => x.id);
  });

  readonly activeCategoriesCount = computed(() => {
    return this.categories().filter((c) => c.active).length;
  });

  setCategories(items: ProductCategory[]) {
    this.#categories.set(items);
  }

  addCategory(item: ProductCategory) {
    this.#categories.update((items) => {
      return [...items, item];
    });
  }

  updateCategory(id: Id, item: PatchProductCategory) {
    this.#categories.update((items) => {
      return items.map((x) => {
        if (id === x.id) x = { ...x, ...item };
        return x;
      });
    });
  }

  removeCategory(id: Id) {
    this.#categories.update((items) => {
      return items.filter((x) => x.id !== id);
    });
  }

  setIcons = (icons: PosIcon[]) => {
    this.#icons.set(icons);
  };

  addIcon = (input: PosIcon) => {
    this.#icons.update((items) => [...items, input]);
  };

  removeIcon(iconName: string) {
    this.#icons.update((items) => {
      return items.filter((x) => x !== iconName);
    });
  }

  setColors = (colors: ColorPreset[]) => {
    this.#colors.set(colors);
  };

  addColor = (input: ColorPreset) => {
    this.#colors.update((items) => [...items, input]);
  };

  removeColor(hex: string) {
    this.#colors.update((items) => {
      return items.filter((x) => x.hex !== hex);
    });
  }

  setImages = (images: ImagePreset[]) => {
    this.#images.set(images);
  };

  addImage = (image: ImagePreset) => {
    this.#images.update((items) => {
      return [...items, image];
    });
  };

  removeImage(url: string) {
    this.#images.update((items) => {
      return items.filter((x) => x.url !== url);
    });
  }
}
