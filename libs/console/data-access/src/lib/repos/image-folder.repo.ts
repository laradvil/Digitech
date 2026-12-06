import type { ImageFolder, ImageFolderInput } from '@lib/shared-domain';

export abstract class ImageFolderRepo {
  abstract list(): Promise<ImageFolder[]>;
  abstract create(input: ImageFolderInput): Promise<ImageFolder>;
}
