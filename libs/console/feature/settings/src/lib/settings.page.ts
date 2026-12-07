import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltip } from '@angular/material/tooltip';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  BreakpointService,
  ACCENT_PRESETS,
  AccentPresetId,
  AppCurrencyCode,
  AppLanguage,
  LayoutDensity,
  LocalizationService,
  LockScreenService,
  NotificationService,
  RouteTransitionService,
  SmoothScrollPreferenceService,
  ThemeMode,
  ThemeSeedRole,
  ThemeService,
} from '@lib/console-core';
import {
  AuthRepo,
  RoleAccessService,
  UserPreferencesRepo,
} from '@lib/console-data-access';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  PageHeader,
  PosCyberSurfaceDirective,
  PosTone,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';

import { AccessAdministration } from './access-administration/access-administration';

interface AccentRoleOption {
  readonly role: ThemeSeedRole;
  readonly label: string;
  readonly tone: PosTone | null;
  readonly defaultHexDark: string;
  readonly defaultHexLight: string;
}

type SettingsCategory =
  | 'general'
  | 'ui-ux'
  | 'widgets'
  | 'access'
  | 'translation';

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
    SimpleTabs,
    StatusBadge,
    AccessAdministration,
    TranslocoDirective,
  ],
})
export class SettingsPage {
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthRepo);
  private readonly preferences = inject(UserPreferencesRepo);
  protected readonly breakpoint = inject(BreakpointService);
  protected readonly access = inject(RoleAccessService);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreen = inject(LockScreenService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly transitions = inject(RouteTransitionService);
  protected readonly smoothScroll = inject(SmoothScrollPreferenceService);
  protected readonly inactivityTimeout = signal(
    15,
  );
  protected readonly activeCategory = signal<SettingsCategory>('general');
  protected readonly canEditTranslations = computed(() =>
    this.access.can('translations:manage'),
  );

  protected readonly settingsCategories = computed<
    TabOptions<SettingsCategory>
  >(() => {
    const categories: TabOptions<SettingsCategory>[number][] = [
      {
        label: this.i18n.t('settings.categories.general'),
        icon: 'settings',
        value: 'general',
      },
      {
        label: this.i18n.t('settings.categories.uiUx'),
        icon: 'palette',
        value: 'ui-ux',
      },
      {
        label: this.i18n.t('settings.categories.widgets'),
        icon: 'widgets',
        value: 'widgets',
      },
    ];

    if (this.access.can('access:manage')) {
      categories.push({
        label: this.i18n.t('settings.categories.access'),
        icon: 'admin_panel_settings',
        value: 'access',
      });
    }

    if (this.canEditTranslations()) {
      categories.push({
        label: this.i18n.t('settings.categories.translation'),
        icon: 'translate',
        value: 'translation',
      });
    }

    return categories;
  });

  protected readonly visibleCategory = computed(() => {
    const category = this.activeCategory();
    if (
      (category === 'access' && !this.access.can('access:manage')) ||
      (category === 'translation' && !this.canEditTranslations())
    ) {
      return 'general';
    }
    return category;
  });

  protected readonly accentPresets = Object.values(ACCENT_PRESETS);
  protected readonly accentRoles = ACCENT_ROLE_OPTIONS;

  protected readonly hasCustomAccents = computed(
    () =>
      this.theme.accentPreset() !== 'default' ||
      Object.keys(this.theme.customAccents()).length > 0,
  );

  constructor() {
    const userId = this.auth.currentUser()?.id;
    if (userId) {
      void this.preferences
        .getForCurrentUser()
        .then((preferences) => {
          if (this.auth.currentUser()?.id === userId && preferences) {
            this.inactivityTimeout.set(
              preferences.general.inactivityTimeoutMinutes,
            );
          }
        })
        .catch(() => undefined);
    }
  }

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

  protected onSmoothScrollChange(enabled: boolean): void {
    this.smoothScroll.setEnabled(enabled);
    this.notify.info(
      this.i18n.t('settings.smoothScrollChanged', {
        status: this.i18n.t(enabled ? 'settings.enabled' : 'settings.disabled'),
      }),
    );
  }

  protected async onInactivityTimeoutChange(minutes: number): Promise<void> {
    try {
      await this.preferences.saveForCurrentUser({
        general: { inactivityTimeoutMinutes: minutes },
      });
      this.inactivityTimeout.set(minutes);
    } catch (error) {
      this.notify.error(error);
      return;
    }
    this.notify.info(
      this.i18n.t('settings.inactivityChanged', {
        minutes: this.i18n.formatNumber(minutes) ?? minutes,
      }),
    );
  }
}
