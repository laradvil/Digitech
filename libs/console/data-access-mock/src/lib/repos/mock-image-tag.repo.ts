import { Injectable } from '@angular/core';
import { ImageTagRepo } from '@lib/console-data-access';
import type {
  Id,
  ImageTag,
  ImageTagColorInput,
  ImageTagInput,
} from '@lib/console-domain';

import { MockBaseRepo } from './mock-base.repo';

@Injectable()
export class MockImageTagRepo extends MockBaseRepo implements ImageTagRepo {
  list(): Promise<ImageTag[]> {
    return this.respondInPromise(() => this.db.listImageTags(this.actor));
  }

  create(input: ImageTagInput): Promise<ImageTag> {
    return this.respondInPromise(() =>
      this.db.createImageTag(input, this.actor),
    );
  }

  updateColor(id: Id, input: ImageTagColorInput): Promise<ImageTag> {
    return this.respondInPromise(() =>
      this.db.updateImageTagColor(id, input, this.actor),
    );
  }
}
