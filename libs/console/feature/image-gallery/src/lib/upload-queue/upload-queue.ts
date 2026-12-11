import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LocalizationService } from '@lib/console-core';
import { PosCascadeItemDirective } from '@lib/shared-ui-common';

export type UploadQueueStatus =
  | 'queued'
  | 'processing'
  | 'uploading'
  | 'complete'
  | 'failed'
  | 'cancelled';

export interface UploadQueueTask {
  readonly id: string;
  readonly file: File;
  readonly tagIds: readonly string[];
  readonly status: UploadQueueStatus;
  readonly progress: number;
  readonly error?: string;
}

@Component({
  selector: 'pos-console-feature-image-gallery-upload-queue',
  templateUrl: 'upload-queue.html',
  styleUrl: 'upload-queue.css',
  imports: [
    MatIcon,
    MatTooltipModule,
    MatButtonModule,
    PosCascadeItemDirective,
    MatProgressBarModule,
  ],
})
export class ImageGalleryUploadQueue {
  protected readonly i18n = inject(LocalizationService);

  readonly uploadTasks = model.required<UploadQueueTask[]>();
  readonly cancelUpload = output<string>();
  readonly retryUpload = output<string>();
  readonly removeUpload = output<string>();
  readonly collapsed = signal(false);

  protected readonly finishedUploadCount = computed(
    () =>
      this.uploadTasks().filter((task) =>
        ['complete', 'failed', 'cancelled'].includes(task.status),
      ).length,
  );

  protected clearFinishedUploads(): void {
    this.uploadTasks.update((tasks) => {
      return tasks.filter(
        (task) => !['complete', 'failed', 'cancelled'].includes(task.status),
      );
    });
  }
}
