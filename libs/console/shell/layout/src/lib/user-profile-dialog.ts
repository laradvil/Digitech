import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { LocalizationService } from '@lib/console-core';
import type { User } from '@lib/console-domain';

@Component({
  selector: 'pos-console-shell-user-profile-dialog',
  template: `
    <div class="flex items-start gap-4 p-6">
      <span
        class="bg-primary-container text-on-primary-container flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold"
      >
        @if (user.avatarUrl) {
          <img
            class="size-full object-cover"
            [src]="user.avatarUrl"
            [alt]="user.handle + ' avatar'"
          />
        } @else {
          <span aria-hidden="true">{{ initials() }}</span>
        }
      </span>

      <div class="min-w-0 flex-1">
        <h2 mat-dialog-title class="m-0 truncate p-0">{{ user.handle }}</h2>
        <p class="text-on-surface-variant mt-1">{{ user.role }}</p>
        @if (user.bio) {
          <p class="mt-4 whitespace-pre-wrap">{{ user.bio }}</p>
        }
        <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-on-surface-variant">
            {{ i18n.t('shell.profile.userId') }}
          </dt>
          <dd class="m-0 break-all">{{ user.id }}</dd>
          <dt class="text-on-surface-variant">
            {{ i18n.t('shell.profile.role') }}
          </dt>
          <dd class="m-0">{{ user.role }}</dd>
        </dl>
      </div>
    </div>

    <div mat-dialog-actions align="end" class="px-6 pb-5">
      <button matButton type="button" (click)="dialogRef.close()">
        {{ i18n.t('shell.profile.close') }}
      </button>
    </div>
  `,
  imports: [MatButtonModule, MatDialogModule, MatIconModule],
})
/*
 * @deprecated Put this in users
 * */
export class UserProfileDialog {
  protected readonly i18n = inject(LocalizationService);
  protected readonly user = inject<User>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject(MatDialogRef<UserProfileDialog>);
  protected readonly initials = computed(() =>
    this.user.handle
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join(''),
  );
}
