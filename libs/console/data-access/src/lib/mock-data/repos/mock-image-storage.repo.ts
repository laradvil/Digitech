import { Injectable } from '@angular/core';
import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
import {
  ImageAsset,
  ImageUploadInput,
  ImageUploadInputSchema,
} from '@lib/shared-domain';

import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { MockBase } from '../mock-base';

const STORAGE_KEY_PREFIX = 'posisu.mock-image.';

@Injectable()
export class MockImageStorageRepo extends MockBase implements ImageStorageRepo {
  upload(input: ImageUploadInput): Promise<ImageAsset> {
    return this.respondInPromise(() => {
      this.requireManager();
      const validated = parseOrThrow(ImageUploadInputSchema, input);
      const id = crypto.randomUUID();
      const imagePath = `mock/images/${id}`;
      this.storage().setItem(`${STORAGE_KEY_PREFIX}${id}`, validated.dataUrl);

      return {
        id,
        imagePath,
        fileName: validated.fileName,
        contentType: validated.contentType,
        sizeBytes: validated.sizeBytes,
        width: validated.width,
        height: validated.height,
        previewUrl: validated.dataUrl,
        createdAt: new Date().toISOString(),
      };
    });
  }

  resolve(imagePath: string): Promise<string> {
    return this.respondInPromise(() => {
      if (!imagePath.startsWith('mock/images/')) return imagePath;
      this.requireManager();
      const id = this.pathId(imagePath);
      const dataUrl = this.storage().getItem(`${STORAGE_KEY_PREFIX}${id}`);
      if (!dataUrl) {
        throw new Error(`Mock image "${imagePath}" was not found.`);
      }
      return dataUrl;
    });
  }

  remove(imagePath: string): Promise<void> {
    return this.respondInPromise(() => {
      this.requireManager();
      const id = this.pathId(imagePath);
      this.storage().removeItem(`${STORAGE_KEY_PREFIX}${id}`);
    });
  }

  private pathId(imagePath: string): string {
    const match = /^mock\/images\/([0-9a-f-]+)$/i.exec(imagePath);
    if (!match) {
      throw new Error(`Unsupported mock image path "${imagePath}".`);
    }
    return match[1];
  }

  private requireManager(): void {
    const user = this.actor;
    if (!user) {
      throw new RepositoryError('UNAUTHENTICATED', 'Sign in to manage images.');
    }
    if (user.role !== 'ADMIN' && user.role !== 'OWNER') {
      throw new RepositoryError('FORBIDDEN', 'Administrators only.');
    }
  }

  private storage(): Storage {
    if (typeof globalThis.localStorage === 'undefined') {
      throw new Error('Browser storage is required for mock image uploads.');
    }
    return globalThis.localStorage;
  }
}
