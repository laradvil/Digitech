import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type { ColorPreset, PosIcon } from '@lib/shared-domain';

import { PresetRepo } from '../../repos/preset.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockPresetRepo extends MockBase implements PresetRepo {
  getIconPresets(opts?: RepoRequestOptions): Promise<PosIcon[]> {
    return this.respondInPromise(() => this.db.getIconPresets(this.actor), opts?.signal);
  }

  addIconPreset(input: PosIcon): Promise<PosIcon> {
    return this.respondInPromise(() =>
      this.db.addProductCategoryIcon(input, this.actor),
    );
  }

  removeIconPreset(input: PosIcon): Promise<PosIcon> {
    return this.respondInPromise(() =>
      this.db.removeProductCategoryIcon(input, this.actor),
    );
  }

  getColorPresets(opts?: RepoRequestOptions): Promise<ColorPreset[]> {
    return this.respondInPromise(() => this.db.getColorPresets(), opts?.signal);
  }

  addColorPreset(input: ColorPreset): Promise<ColorPreset> {
    return this.respondInPromise(() =>
      this.db.addProductCategoryColor(input, this.actor),
    );
  }

  removeColorPreset(hex: string): Promise<ColorPreset> {
    return this.respondInPromise(() =>
      this.db.removeProductCategoryColor(hex, this.actor),
    );
  }
}
