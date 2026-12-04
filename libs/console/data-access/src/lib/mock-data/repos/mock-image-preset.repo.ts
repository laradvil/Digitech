import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  Id,
  ImagePreset,
  ImagePresetInput,
  Paginated,
  Query,
} from '@lib/shared-domain';

import { ImagePresetRepo } from '../../repos/image.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockImagePresetRepo extends MockBase implements ImagePresetRepo {
  list(
    query: Query,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ImagePreset>> {
    return this.respondInPromise(
      () => this.db.getImagePresets(query, this.actor),
      opts?.signal,
    );
  }

  create(input: ImagePresetInput): Promise<ImagePreset> {
    return this.respondInPromise(() =>
      this.db.addImagePreset(input, this.actor),
    );
  }

  remove(id: Id): Promise<ImagePreset> {
    return this.respondInPromise(() =>
      this.db.removeImagePreset(id, this.actor),
    );
  }
}
