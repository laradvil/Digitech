import { Injectable } from '@angular/core';
import { PresetRepo, type RepoRequestOptions } from '@lib/console-data-access';
import type { ColorPreset, PosIcon } from '@lib/console-domain';

import { MockBaseRepo } from './mock-base.repo';

@Injectable()
export class MockPresetRepo extends MockBaseRepo implements PresetRepo {
  getIconPresets(opts?: RepoRequestOptions): Promise<PosIcon[]> {
    return this.respondInPromise(
      () => this.db.getIconPresets(this.actor),
      opts?.signal,
    );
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
