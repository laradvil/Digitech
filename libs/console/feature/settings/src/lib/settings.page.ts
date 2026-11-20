import { Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  AppLanguage,
  LocalizationService,
  LockScreenService,
  RouteTransitionService,
  ThemeMode,
  ThemeService,
} from '@lib/console-core';

@Component({
  selector: 'pos-console-feature-settings',
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.css',
  providers: [provideTranslocoScope('settings')],
  imports: [
    MatButtonToggleModule,
    MatSlideToggleModule,
    TranslocoDirective,
    MatIcon,
    MatTooltip,
  ],
})
export class SettingsPage {
  protected readonly snackBar = inject(MatSnackBar);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreen = inject(LockScreenService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly transitions = inject(RouteTransitionService);

  protected onChange(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }

  protected onLanguageChange(language: AppLanguage): void {
    this.i18n.setLanguage(language);
  }

  protected toggleTransitions(): void {
    const enabled = this.transitions.toggleEnabled();
    this.snackBar.open(
      `ROUTE TRANSITIONS: ${enabled ? 'ENABLED' : 'DISABLED'}`,
      'OK',
      {
        duration: 1800,
      },
    );
  }
}
