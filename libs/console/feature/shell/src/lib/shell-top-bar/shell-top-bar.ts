import { Component, computed, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LocalizationService, ThemeService } from '@lib/console-core';

const BRAND_LABEL = '🔸 P o s i s u 🔸';

@Component({
  selector: 'pos-console-feature-shell-top-bar',
  templateUrl: './shell-top-bar.html',
  providers: [provideTranslocoScope('shell')],
  host: {
    '[style.display]': `'block'`,
    class: 'pos-toolbar',
  },
  imports: [
    MatToolbarModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    TranslocoDirective,
  ],
})
export class ShellTopBar {
  protected readonly theme = inject(ThemeService);
  protected readonly i18n = inject(LocalizationService);

  protected readonly title = signal(BRAND_LABEL);
  readonly drawerToggle = output<void>();
  readonly lockScreen = output<void>();

  protected readonly themeToggler = computed(() => {
    const dark = this.theme.isDarkMode();
    return {
      label: dark ? 'shell.switchLight' : 'shell.switchDark',
      icon: dark ? 'light_mode' : 'dark_mode',
    };
  });
}
