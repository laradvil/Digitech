import { Injectable } from '@angular/core';
import type { ImageFolder, ImageFolderInput } from '@lib/shared-domain';

import { ImageFolderRepo } from '../../repos/image-folder.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockImageFolderRepo extends MockBase implements ImageFolderRepo {
  list(): Promise<ImageFolder[]> {
    return this.respondInPromise(() => this.db.listImageFolders(this.actor));
  }

  create(input: ImageFolderInput): Promise<ImageFolder> {
    return this.respondInPromise(() =>
      this.db.createImageFolder(input, this.actor),
    );
  }
}
