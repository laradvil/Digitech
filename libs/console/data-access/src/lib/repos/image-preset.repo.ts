import type {
  Id,
  ImagePreset,
  ImagePresetInput,
  ImagePresetTagsInput,
  Paginated,
  Query,
} from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class ImagePresetRepo {
  abstract list(
    query: Query,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ImagePreset>>;
  abstract create(input: ImagePresetInput): Promise<ImagePreset>;
  abstract updateTags(
    id: Id,
    input: ImagePresetTagsInput,
  ): Promise<ImagePreset>;
  abstract remove(id: Id): Promise<ImagePreset>;
}
