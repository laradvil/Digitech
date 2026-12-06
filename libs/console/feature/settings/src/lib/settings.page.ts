import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltip } from '@angular/material/tooltip';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  ACCENT_PRESETS,
  AccentPresetId,
  AppCurrencyCode,
  AppLanguage,
  LayoutDensity,
  LocalizationService,
  LockScreenService,
  NotificationService,
  RouteTransitionService,
  ThemeMode,
  ThemeSeedRole,
  ThemeService,
} from '@lib/console-core';
import {
  PageHeader,
  PosCyberSurfaceDirective,
  PosTone,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';

interface AccentRoleOption {
  readonly role: ThemeSeedRole;
  readonly label: string;
  readonly tone: PosTone | null;
  readonly defaultHexDark: string;
  readonly defaultHexLight: string;
}

const ACCENT_ROLE_OPTIONS: readonly AccentRoleOption[] = [
  {
    role: 'primary',
    label: 'Primary',
    tone: null,
    defaultHexDark: '#00e5ff',
    defaultHexLight: '#0057d9',
  },
  {
    role: 'kaya',
    label: 'Kaya (Info)',
    tone: 'kaya',
    defaultHexDark: '#38bdf8',
    defaultHexLight: '#0284c7',
  },
  {
    role: 'sange',
    label: 'Sange (Accent)',
    tone: 'sange',
    defaultHexDark: '#ff7a2f',
    defaultHexLight: '#c2410c',
  },
  {
    role: 'yasha',
    label: 'Yasha (Success)',
    tone: 'yasha',
    defaultHexDark: '#22e58b',
    defaultHexLight: '#0f764a',
  },
  {
    role: 'radiance',
    label: 'Radiance (Warn)',
    tone: 'radiance',
    defaultHexDark: '#fbbf24',
    defaultHexLight: '#b45309',
  },
  {
    role: 'dagon',
    label: 'Dagon (Danger)',
    tone: 'dagon',
    defaultHexDark: '#ff4d6d',
    defaultHexLight: '#be123c',
  },
];

@Component({
  selector: 'pos-console-feature-settings',
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.css',
  providers: [provideTranslocoScope('settings')],
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIcon,
    MatSlideToggleModule,
    MatTooltip,
    PageHeader,
    PosCyberSurfaceDirective,
    PosToneDirective,
    StatusBadge,
    TranslocoDirective,
  ],
})
export class SettingsPage {
  private readonly notify = inject(NotificationService);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreen = inject(LockScreenService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly transitions = inject(RouteTransitionService);
  protected readonly inactivityTimeout = signal(
    Number(localStorage.getItem('console.inactivityTimeoutMinutes')) || 15,
  );

  protected readonly accentPresets = Object.values(ACCENT_PRESETS);
  protected readonly accentRoles = ACCENT_ROLE_OPTIONS;

  protected readonly hasCustomAccents = computed(
    () =>
      this.theme.accentPreset() !== 'default' ||
      Object.keys(this.theme.customAccents()).length > 0,
  );

  protected onChange(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }

  protected onDensityChange(density: LayoutDensity): void {
    this.theme.setDensity(density);
    this.notify.info(
      this.i18n.t(
        density === 'loose'
          ? 'settings.looseDensityChanged'
          : 'settings.compactDensityChanged',
      ),
    );
  }

  protected onPresetChange(preset: AccentPresetId): void {
    this.theme.setAccentPreset(preset);
    this.notify.accent(
      this.i18n.t('settings.accentPresetChanged', {
        preset: this.i18n.t(`settings.accentPresets.${preset}`),
      }),
    );
  }

  protected onCustomAccentPick(role: ThemeSeedRole, hex: string): void {
    this.theme.setCustomAccent(role, hex);
  }

  protected onResetAccents(): void {
    this.theme.resetAccents();
    this.notify.success(this.i18n.t('settings.accentsRestored'));
  }

  protected currentAccentValue(option: AccentRoleOption): string {
    const seed = this.theme.effectiveAccentSeeds()[option.role];
    if (seed) {
      return this.theme.isDarkMode() ? seed.dark : seed.light;
    }
    return this.theme.isDarkMode()
      ? option.defaultHexDark
      : option.defaultHexLight;
  }

  protected onLanguageChange(language: AppLanguage): void {
    this.i18n.setLanguage(language);
  }

  protected onCurrencyChange(currency: AppCurrencyCode): void {
    this.i18n.setCurrencyCode(currency);
    this.notify.info(this.i18n.t('settings.currencyChanged', { currency }));
  }

  protected toggleTransitions(): void {
    const enabled = this.transitions.toggleEnabled();
    this.notify.info(
      this.i18n.t('settings.transitionsChanged', {
        status: this.i18n.t(enabled ? 'settings.enabled' : 'settings.disabled'),
      }),
    );
  }

  protected onInactivityTimeoutChange(minutes: number): void {
    this.inactivityTimeout.set(minutes);
    localStorage.setItem('console.inactivityTimeoutMinutes', String(minutes));
    this.notify.info(
      this.i18n.t('settings.inactivityChanged', {
        minutes: this.i18n.formatNumber(minutes) ?? minutes,
      }),
    );
  }
}
