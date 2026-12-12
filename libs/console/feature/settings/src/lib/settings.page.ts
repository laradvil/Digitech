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
  GlassViewService,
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
  AuthRepo,
  RoleAccessService,
  UserPreferencesRepo,
} from '@lib/console-data-access';
import type { UserPreferencesPatch, UserWidgetId } from '@lib/console-domain';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  PageHeader,
  PosCyberSurfaceDirective,
  PosTone,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui-common';

import { AccessAdministration } from './access-administration/access-administration';
import { LayoutSmoothScroll } from './states';
import { TranslationCatalogEditor } from './translation-catalog-editor/translation-catalog-editor';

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
    TranslationCatalogEditor,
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
  protected readonly glassView = inject(GlassViewService);
  protected readonly lockscreen = inject(LockScreenService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly transitions = inject(RouteTransitionService);
  protected readonly smoothScroll = inject(LayoutSmoothScroll);
  private customAccentSaveTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly inactivityTimeout = signal(15);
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
    this.persistPreferences({ uiUx: { themeMode: mode } });
  }

  protected onDensityChange(density: LayoutDensity): void {
    this.theme.setDensity(density);
    this.persistPreferences({ uiUx: { density } });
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
    this.persistPreferences({ uiUx: { accentPreset: preset } });
    this.notify.accent(
      this.i18n.t('settings.accentPresetChanged', {
        preset: this.i18n.t(`settings.accentPresets.${preset}`),
      }),
    );
  }

  protected onCustomAccentPick(role: ThemeSeedRole, hex: string): void {
    const userId = this.auth.currentUser()?.id;
    this.theme.setCustomAccent(role, hex);
    clearTimeout(this.customAccentSaveTimer);
    this.customAccentSaveTimer = setTimeout(() => {
      if (!userId || this.auth.currentUser()?.id !== userId) return;
      this.persistPreferences({
        uiUx: { customAccents: this.customAccents() },
      });
    }, 300);
  }

  protected onResetAccents(): void {
    clearTimeout(this.customAccentSaveTimer);
    this.theme.resetAccents();
    this.persistPreferences({
      uiUx: { accentPreset: 'default', customAccents: {} },
    });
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
    this.persistPreferences({ general: { language } });
  }

  protected onCurrencyChange(currency: AppCurrencyCode): void {
    this.i18n.setCurrencyCode(currency);
    this.persistPreferences({ general: { currency } });
    this.notify.info(this.i18n.t('settings.currencyChanged', { currency }));
  }

  protected toggleTransitions(): void {
    const enabled = this.transitions.toggleEnabled();
    this.persistPreferences({ uiUx: { routeTransitionsEnabled: enabled } });
    this.notify.info(
      this.i18n.t('settings.transitionsChanged', {
        status: this.i18n.t(enabled ? 'settings.enabled' : 'settings.disabled'),
      }),
    );
  }

  protected onTransitionPresetChange(
    preset: 'cyber-slide' | 'matrix-fade' | 'holo-zoom',
  ): void {
    this.transitions.switchPreset(preset);
    this.persistPreferences({ uiUx: { routeTransitionPreset: preset } });
  }

  protected onSmoothScrollChange(enabled: boolean): void {
    this.smoothScroll.setEnabled(enabled);
    this.persistPreferences({ uiUx: { smoothScrollEnabled: enabled } });
    this.notify.info(
      this.i18n.t('settings.smoothScrollChanged', {
        status: this.i18n.t(enabled ? 'settings.enabled' : 'settings.disabled'),
      }),
    );
  }

  protected onGlassViewChange(enabled: boolean): void {
    this.glassView.setEnabled(enabled);
    this.persistPreferences({ uiUx: { glassViewEnabled: enabled } });
    this.notify.info(
      this.i18n.t('settings.glassViewChanged', {
        status: this.i18n.t(enabled ? 'settings.enabled' : 'settings.disabled'),
      }),
    );
  }

  protected onWidgetChange(widget: UserWidgetId, enabled: boolean): void {
    const state =
      widget === 'active-orders'
        ? this.lockscreen.showQueue
        : this.lockscreen.showShiftSummary;
    state.set(enabled);
    const enabledWidgets: UserWidgetId[] = [];
    if (this.lockscreen.showQueue()) enabledWidgets.push('active-orders');
    if (this.lockscreen.showShiftSummary())
      enabledWidgets.push('shift-summary');
    this.persistPreferences({ widgets: { enabledWidgets } });
  }

  protected onLockscreenDecorationChange(
    decoration: 'showGrid' | 'showGlobe',
    enabled: boolean,
  ): void {
    this.lockscreen[decoration].set(enabled);
    this.persistPreferences({ widgets: { [decoration]: enabled } });
  }

  protected async onInactivityTimeoutChange(minutes: number): Promise<void> {
    const userId = this.auth.currentUser()?.id;
    if (!userId) return;
    try {
      await this.preferences.saveForCurrentUser({
        general: { inactivityTimeoutMinutes: minutes },
      });
      if (this.auth.currentUser()?.id !== userId) return;
      this.inactivityTimeout.set(minutes);
    } catch (error) {
      if (this.auth.currentUser()?.id !== userId) return;
      this.notify.error(error);
      return;
    }
    this.notify.info(
      this.i18n.t('settings.inactivityChanged', {
        minutes: this.i18n.formatNumber(minutes) ?? minutes,
      }),
    );
  }

  private persistPreferences(patch: UserPreferencesPatch): void {
    const userId = this.auth.currentUser()?.id;
    if (!userId) return;
    void this.preferences.saveForCurrentUser(patch).catch((error: unknown) => {
      if (this.auth.currentUser()?.id === userId) this.notify.error(error);
    });
  }

  private customAccents(): Partial<Record<ThemeSeedRole, string>> {
    const values: Partial<Record<ThemeSeedRole, string>> = {};
    for (const role of [
      'primary',
      'kaya',
      'sange',
      'yasha',
      'radiance',
      'dagon',
    ] as const) {
      const pair = this.theme.customAccents()[role];
      if (pair) values[role] = pair.dark;
    }
    return values;
  }
}
