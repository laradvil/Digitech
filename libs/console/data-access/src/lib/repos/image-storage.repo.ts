import type { ImageAsset, ImageUploadInput } from '@lib/shared-domain';

export abstract class ImageStorageRepo {
  abstract upload(input: ImageUploadInput): Promise<ImageAsset>;
  abstract resolve(imagePath: string): Promise<string>;
  abstract remove(imagePath: string): Promise<void>;
}
