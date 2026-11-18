import { Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';

import {
  AppLanguage,
  LocalizationService,
  LockScreenService,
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
    MatIconModule,
    MatSlideToggleModule,
    TranslocoDirective,
  ],
})
export class SettingsPage {
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreen = inject(LockScreenService);
  protected readonly i18n = inject(LocalizationService);

  protected onChange(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }

  protected onLanguageChange(language: AppLanguage): void {
    this.i18n.setLanguage(language);
  }
}
