import { inject, Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  Id,
  ImagePreset,
  ImagePresetInput,
  ImagePresetTagsInput,
  Paginated,
  Query,
} from '@lib/shared-domain';

import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { ImagePresetRepo } from '../../repos/image.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockImagePresetRepo extends MockBase implements ImagePresetRepo {
  private readonly imageStorage = inject(ImageStorageRepo);

  list(
    query: Query,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ImagePreset>> {
    return this.respondInPromise(
      () => this.db.getImagePresets(query, this.actor),
      opts?.signal,
    ).then(async (page) => ({
      ...page,
      items: await Promise.all(
        page.items.map((image) => this.withPreview(image)),
      ),
    }));
  }

  create(input: ImagePresetInput): Promise<ImagePreset> {
    const stored = input.imagePath?.startsWith('mock/images/')
      ? { ...input, url: '' }
      : input;
    return this.respondInPromise(() =>
      this.db.addImagePreset(stored, this.actor),
    ).then((image) => this.withPreview(image));
  }

  updateTags(id: Id, input: ImagePresetTagsInput): Promise<ImagePreset> {
    return this.respondInPromise(() =>
      this.db.updateImagePresetTags(id, input, this.actor),
    ).then((image) => this.withPreview(image));
  }

  remove(id: Id): Promise<ImagePreset> {
    return this.respondInPromise(() =>
      this.db.removeImagePreset(id, this.actor),
    );
  }

  private async withPreview(image: ImagePreset): Promise<ImagePreset> {
    if (!image.imagePath) return image;
    return { ...image, url: await this.imageStorage.resolve(image.imagePath) };
  }
}
