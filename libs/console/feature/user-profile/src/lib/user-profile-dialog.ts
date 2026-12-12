import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import type { User } from '@lib/console-domain';
import { StatusBadge, type PosTone } from '@lib/shared-ui-common';

const ROLE_LABEL_KEYS: Record<User['role'], string> = {
  ADMIN: 'shell.profile.roles.ADMIN',
  OWNER: 'shell.profile.roles.OWNER',
  CASHIER: 'shell.profile.roles.CASHIER',
};

const STATUS_LABEL_KEYS: Record<User['status'], string> = {
  ACTIVE: 'shell.profile.status.ACTIVE',
  PENDING_ACTIVATION: 'shell.profile.status.PENDING_ACTIVATION',
  SUSPENDED: 'shell.profile.status.SUSPENDED',
};

const STATUS_TONES: Record<User['status'], PosTone> = {
  ACTIVE: 'kaya',
  PENDING_ACTIVATION: 'radiance',
  SUSPENDED: 'dagon',
};

@Component({
  selector: 'pos-console-user-profile-dialog',
  templateUrl: './user-profile-dialog.html',
  styleUrl: './user-profile-dialog.css',
  providers: [provideTranslocoScope('shell')],
  imports: [MatButtonModule, MatDialogModule, MatIconModule, StatusBadge],
})
export class UserProfileDialog {
  protected readonly i18n = inject(LocalizationService);
  protected readonly user = inject<User>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject(MatDialogRef<UserProfileDialog>);

  protected readonly initials = computed(() =>
    this.user.displayName
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join(''),
  );

  protected readonly statusLabel = computed(() =>
    this.i18n.t(STATUS_LABEL_KEYS[this.user.status]),
  );

  protected readonly roleLabel = computed(() =>
    this.i18n.t(ROLE_LABEL_KEYS[this.user.role]),
  );

  protected readonly statusTone = STATUS_TONES[this.user.status];

  protected readonly workspaceLabel = computed(
    () => this.user.workspaceId ?? this.i18n.t('shell.profile.globalWorkspace'),
  );

  protected avatarFailed(url: string): boolean {
    return this.avatarFailure() === url;
  }

  protected onAvatarError(url: string): void {
    this.avatarFailure.set(url);
  }

  private readonly avatarFailure = signal<string | null>(null);
}
