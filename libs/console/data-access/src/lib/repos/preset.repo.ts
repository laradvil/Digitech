import type { ColorPreset, PosIcon } from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class PresetRepo {
  abstract getIconPresets(opts?: RepoRequestOptions): Promise<PosIcon[]>;
  abstract addIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract removeIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract getColorPresets(opts?: RepoRequestOptions): Promise<ColorPreset[]>;
  abstract addColorPreset(input: ColorPreset): Promise<ColorPreset>;
  abstract removeColorPreset(hex: string): Promise<ColorPreset>;
}
