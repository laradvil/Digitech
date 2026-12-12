import {
  Component,
  computed,
  inject,
  output,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  GlassViewService,
  LocalizationService,
  ThemeService,
} from '@lib/console-core';
import { AuthRepo, UserPreferencesRepo } from '@lib/console-data-access';
import type { User } from '@lib/console-domain';
import { PosGlassViewDirective } from '@lib/console-ui-glass-view';

import { UserProfileDialog } from './user-profile-dialog';

const BRAND_LABEL = '✦ P o s i s u';

@Component({
  selector: 'pos-console-shell-layout-topbar',
  templateUrl: './shell-layout-topbar.html',
  styleUrl: './shell-layout-topbar.css',
  providers: [provideTranslocoScope('shell')],
  host: {
    '[style.display]': `'contents'`,
  },
  imports: [
    MatToolbarModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDialogModule,
    PosGlassViewDirective,
    TranslocoDirective,
  ],
})
export class ShellLayoutTopbar {
  protected readonly theme = inject(ThemeService);
  protected readonly glassView = inject(GlassViewService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly auth = inject(AuthRepo);
  private readonly preferences = inject(UserPreferencesRepo);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly viewContainerRef = inject(ViewContainerRef);

  protected readonly title = signal(BRAND_LABEL);
  protected readonly failedAvatarUrl = signal<string | null>(null);
  readonly drawerToggle = output<void>();
  readonly lockScreen = output<void>();

  protected readonly userInitials = computed(() => {
    const handle = this.auth.currentUser()?.handle ?? '';
    return handle
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected avatarFailed(url: string): boolean {
    return this.failedAvatarUrl() === url;
  }

  protected onAvatarError(url: string): void {
    this.failedAvatarUrl.set(url);
  }

  protected toggleTheme(): void {
    this.theme.toggle();
    void this.preferences
      .saveForCurrentUser({ uiUx: { themeMode: this.theme.mode() } })
      .catch(() => undefined);
  }

  protected showProfile(user: User): void {
    this.dialog.open(UserProfileDialog, {
      data: user,
      viewContainerRef: this.viewContainerRef,
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      maxWidth: 'min(92vw, 32rem)',
    });
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/signin');
  }

  protected readonly themeToggler = computed(() => {
    const dark = this.theme.isDarkMode();
    return {
      label: dark ? 'shell.switchLight' : 'shell.switchDark',
      icon: dark ? 'light_mode' : 'dark_mode',
    };
  });
}
