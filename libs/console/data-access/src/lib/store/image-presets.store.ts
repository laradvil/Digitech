import { computed, inject, Service, signal } from '@angular/core';
import { Id, ImagePreset, ImagePresetInput, Query } from '@lib/shared-domain';
import { EntityMap, ObjectUtil } from '@lib/shared-utils';

import { ImagePresetRepo } from '../repos/image.repo';
import { ItemsStore } from './items.store';

@Service()
export class ImagePresetsStore extends ItemsStore<ImagePreset, Query> {
  readonly #repo = inject(ImagePresetRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: async (opts) => await this.#repo.list(opts.params),
      resourceId: 'image-presets',
      query: signal({
        sort: 'createdAt',
        pageSize: 100,
        pageIndex: 0,
        search: '',
      }),
    });
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();

  readonly itemsMap = computed<EntityMap<ImagePreset>>(() => {
    const imagePresets = this.items();
    return ObjectUtil.arrayToEntityMap(imagePresets, (x) => x.id);
  });

  async addItem(item: ImagePresetInput) {
    const newItem = await this.#repo.create(item);
    this.create(newItem);
    return newItem;
  }

  async removeItem(id: Id) {
    const removed = await this.#repo.remove(id);
    this.remove(removed.id);
    return removed;
  }
}
