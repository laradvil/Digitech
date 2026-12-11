import { computed, inject, Service, signal } from '@angular/core';
import {
  Id,
  ImagePreset,
  ImagePresetInput,
  ImagePresetTagsInput,
  Query,
} from '@lib/console-domain';
import { EntityMap, ObjectUtil } from '@lib/shared-utils';

import { ImagePresetRepo } from '../repos/image-preset.repo';
import { ItemsStore } from './items.store';

@Service({ autoProvided: false })
export class ImagePresetsStore extends ItemsStore<ImagePreset, Query> {
  readonly #repo = inject(ImagePresetRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: ({ params, abortSignal }) =>
        this.#repo.list(params, { signal: abortSignal }),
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

  refreshWorkspaceData(): void {
    const queryChanged = this.resetQuery();
    this.clear();
    if (!queryChanged) this.reload();
  }

  clearWorkspaceData(): void {
    this.clear();
  }

  async addItem(item: ImagePresetInput): Promise<ImagePreset> {
    const newItem = await this.#repo.create(item);
    this.reload();
    return newItem;
  }

  async updateTags(id: Id, input: ImagePresetTagsInput): Promise<ImagePreset> {
    const updatedItem = await this.#repo.updateTags(id, input);
    this.reload();
    return updatedItem;
  }

  async removeItem(id: Id): Promise<ImagePreset> {
    const removed = await this.#repo.remove(id);
    this.reload();
    return removed;
  }

  async removeByUrl(url: string): Promise<ImagePreset | null> {
    const normalized = url.trim();
    const match = this.items().find(
      (x) => (x.url?.trim() ?? '') === normalized,
    );
    if (!match) return null;
    return this.removeItem(match.id);
  }
}
