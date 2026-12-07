import { Injectable } from '@angular/core';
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

const LEGACY_STORAGE_KEY_PREFIX = 'posisu.mock-image.';
const storageKey = (workspaceId: string, id: string): string =>
  `posisu.mock-image.${workspaceId}.${id}`;

@Injectable()
export class MockImageStorageRepo extends MockBase implements ImageStorageRepo {
  async upload(
    input: ImageUploadInput,
    options: ImageUploadOptions = {},
  ): Promise<ImageAsset> {
    const { workspaceId } = this.requireImageActor('images:manage', 'manage');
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
    this.storage().setItem(storageKey(workspaceId, id), validated.dataUrl);
    report({ stage: 'complete', progress: 100 });

    return {
      id,
      workspaceId,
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
      const { workspaceId } = this.requireImageActor('images:read', 'read');
      const id = this.pathId(imagePath);
      const dataUrl = this.storage().getItem(storageKey(workspaceId, id)) ??
        (workspaceId === 'ws-default'
          ? this.storage().getItem(`${LEGACY_STORAGE_KEY_PREFIX}${id}`)
          : null);
      if (!dataUrl) {
        throw new Error(`Mock image "${imagePath}" was not found.`);
      }
      return dataUrl;
    });
  }

  remove(imagePath: string): Promise<void> {
    return this.respondInPromise(() => {
      const { workspaceId } = this.requireImageActor('images:manage', 'manage');
      const id = this.pathId(imagePath);
      this.storage().removeItem(storageKey(workspaceId, id));
      if (workspaceId === 'ws-default') {
        this.storage().removeItem(`${LEGACY_STORAGE_KEY_PREFIX}${id}`);
      }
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

  private requireImageActor(
    permission: 'images:read' | 'images:manage',
    action: 'read' | 'manage',
  ): { workspaceId: string } {
    const actor = this.actor;
    if (!actor) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        `Sign in to ${action} images.`,
      );
    }

    const user = this.db.users.find(({ id }) => id === actor.id);
    if (!user || user.status !== 'ACTIVE') {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        `Sign in to ${action} images.`,
      );
    }
    const workspaceId = this.db.storeContext.resolveActorWorkspaceId(user);
    if (!this.db.hasPermission(user, permission, workspaceId)) {
      throw new RepositoryError(
        'FORBIDDEN',
        `You do not have permission to ${action} images.`,
      );
    }
    return { workspaceId };
  }

  private storage(): Storage {
    if (typeof globalThis.localStorage === 'undefined') {
      throw new Error('Browser storage is required for mock image uploads.');
    }
    return globalThis.localStorage;
  }
}
