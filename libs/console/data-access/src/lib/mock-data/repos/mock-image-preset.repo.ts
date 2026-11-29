import { Injectable } from '@angular/core';
import { Id, ImagePreset, ImagePresetInput, Paginated, Query } from '@lib/shared-domain';

import { ImagePresetRepo } from '../../repos/image.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockImagePresetRepo extends MockBase implements ImagePresetRepo {
  list(query: Query): Promise<Paginated<ImagePreset>> {
    return this.respondInPromise(() => {
      console.log('request `list(query)` to DB', query);
      return this.db.getImagePresets(query);
    });
  }

  create(input: ImagePresetInput): Promise<ImagePreset> {
    return this.respondInPromise(() => {
      return this.db.addImagePreset(input, this.actor);
    });
  }

  remove(id: Id): Promise<ImagePreset> {
    return this.respondInPromise(() => {
      return this.db.removeImagePreset(id, this.actor);
    });
  }
}
