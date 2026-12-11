import type {
  ImageAsset,
  ImageUploadInput,
  ImageUploadOptions,
} from '@lib/console-domain';

export abstract class ImageStorageRepo {
  abstract upload(
    input: ImageUploadInput,
    options?: ImageUploadOptions,
  ): Promise<ImageAsset>;
  abstract resolve(imagePath: string): Promise<string>;
  abstract remove(imagePath: string): Promise<void>;
}
