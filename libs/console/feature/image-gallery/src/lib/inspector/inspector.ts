import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatOptionModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LocalizationService } from '@lib/console-core';
import type { ImagePreset, ImageTag } from '@lib/console-domain';
import {
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
} from '@lib/shared-ui-common';

import { getGalleryImageName } from '../image-gallery.helpers';

@Component({
  selector: 'pos-console-feature-image-gallery-inspector',
  templateUrl: './inspector.html',
  styleUrl: './inspector.css',
  imports: [
    DatePipe,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatOptionModule,
    MatSelectModule,
    MatTooltipModule,
    PosCascadeItemDirective,
    PosCyberSurfaceDirective,
  ],
})
export class ImageGalleryInspector {
  protected readonly i18n = inject(LocalizationService);

  readonly image = input.required<ImagePreset | null>();
  readonly tags = input.required<ImageTag[]>();
  readonly tagToAdd = model.required<string>();
  readonly isUpdatingTags = input.required<boolean>();
  readonly imageErrors = input.required<ReadonlySet<string>>();
  readonly sheetOpen = input(false);
  readonly close = output<void>();
  readonly crop = output<ImagePreset>();
  readonly remove = output<ImagePreset>();
  readonly removeTag = output<{ image: ImagePreset; tagId: string }>();
  readonly addTag = output<ImagePreset>();
  readonly imageError = output<string>();

  protected readonly imageName = getGalleryImageName;
  protected readonly assignedTags = computed(() => {
    const image = this.image();
    if (!image) return [];
    const assignedIds = new Set(image.tagIds ?? []);
    return this.tags().filter((tag) => assignedIds.has(tag.id));
  });
  protected readonly availableTags = computed(() => {
    const image = this.image();
    if (!image) return [];
    const assignedIds = new Set(image.tagIds ?? []);
    return this.tags().filter((tag) => !assignedIds.has(tag.id));
  });
}
