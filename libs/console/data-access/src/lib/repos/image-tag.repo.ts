import type {
  Id,
  ImageTag,
  ImageTagColorInput,
  ImageTagInput,
} from '@lib/console-domain';

export abstract class ImageTagRepo {
  abstract list(): Promise<ImageTag[]>;
  abstract create(input: ImageTagInput): Promise<ImageTag>;
  abstract updateColor(id: Id, input: ImageTagColorInput): Promise<ImageTag>;
}
