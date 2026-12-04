import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  Id,
  ImagePreset,
  ImagePresetInput,
  Paginated,
  Query,
} from '@lib/shared-domain';

export abstract class ImagePresetRepo {
  abstract list(
    query: Query,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ImagePreset>>;
  abstract create(input: ImagePresetInput): Promise<ImagePreset>;
  abstract remove(id: Id): Promise<ImagePreset>;
}
