import { Injectable } from '@angular/core';
import type {
  Id,
  ImageTag,
  ImageTagColorInput,
  ImageTagInput,
} from '@lib/shared-domain';

import { ImageTagRepo } from '../../repos/image-tag.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockImageTagRepo extends MockBase implements ImageTagRepo {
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
