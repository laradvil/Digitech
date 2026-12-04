import type { RepoRequestOptions } from '@lib/shared-data-access';
import type { ColorPreset, PosIcon } from '@lib/shared-domain';

export abstract class PresetRepo {
  abstract getIconPresets(opts?: RepoRequestOptions): Promise<PosIcon[]>;
  abstract addIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract removeIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract getColorPresets(opts?: RepoRequestOptions): Promise<ColorPreset[]>;
  abstract addColorPreset(input: ColorPreset): Promise<ColorPreset>;
  abstract removeColorPreset(hex: string): Promise<ColorPreset>;
}
