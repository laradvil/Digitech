import { Injectable } from '@angular/core';
import { hasCapability } from '@lib/console-domain';
import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
import {
  ImageAsset,
  ImageUploadInput,
  ImageUploadInputSchema,
  ImageUploadOptions,
  ImageUploadProgress,
  ImageUploadProgressSchema,
} from '@lib/shared-domain';

import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { MockBase, wait } from '../mock-base';

const STORAGE_KEY_PREFIX = 'posisu.mock-image.';

@Injectable()
export class MockImageStorageRepo extends MockBase implements ImageStorageRepo {
  async upload(
    input: ImageUploadInput,
    options: ImageUploadOptions = {},
  ): Promise<ImageAsset> {
    this.requireManager();
    const validated = parseOrThrow(ImageUploadInputSchema, input);
    const signal = options.signal;
    const report = (progress: ImageUploadProgress): void => {
      const safeProgress = ImageUploadProgressSchema.parse(progress);
      options.onProgress?.(safeProgress);
    };

    report({ stage: 'uploading', progress: 0 });
    await wait(Math.round(this.options.latencyMs * 0.25), signal);
    report({ stage: 'uploading', progress: 35 });
    await wait(Math.round(this.options.latencyMs * 0.25), signal);
    report({ stage: 'uploading', progress: 70 });
    await wait(Math.round(this.options.latencyMs * 0.5), signal);
    if (
      this.options.failureRate > 0 &&
      Math.random() < this.options.failureRate
    ) {
      throw new Error('Mock API failure');
    }

    const id = crypto.randomUUID();
    const imagePath = `mock/images/${id}`;
    this.storage().setItem(`${STORAGE_KEY_PREFIX}${id}`, validated.dataUrl);
    report({ stage: 'complete', progress: 100 });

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
  }

  resolve(imagePath: string): Promise<string> {
    return this.respondInPromise(() => {
      if (!imagePath.startsWith('mock/images/')) return imagePath;
      this.requireImageCapability('images.read', 'read');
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
    const match = /^mock\/images\/(?:[a-z0-9_-]+\/)?([0-9a-f-]+)$/i.exec(
      imagePath,
    );
    if (!match) {
      throw new Error(`Unsupported mock image path "${imagePath}".`);
    }
    return match[1];
  }

  private requireManager(): void {
    this.requireImageCapability('images.manage', 'manage');
  }

  private requireImageCapability(
    capability: 'images.read' | 'images.manage',
    action: 'read' | 'manage',
  ): void {
    const actor = this.actor;
    if (!actor) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        `Sign in to ${action} images.`,
      );
    }

    const user = this.db.users.find(({ id }) => id === actor.id);
    if (!user) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        `Sign in to ${action} images.`,
      );
    }
    if (!hasCapability(user.role, capability)) {
      throw new RepositoryError(
        'FORBIDDEN',
        `You do not have permission to ${action} images.`,
      );
    }
  }

  private storage(): Storage {
    if (typeof globalThis.localStorage === 'undefined') {
      throw new Error('Browser storage is required for mock image uploads.');
    }
    return globalThis.localStorage;
  }
}
