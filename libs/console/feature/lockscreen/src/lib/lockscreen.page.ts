import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import {
  LockScreenService,
  LocalizationService,
  ThemeService,
} from '@console/core';
import {
  AuthRepo,
  ConsoleTranslationCatalog,
  LockScreenWidgetRepo,
  RoleAccessService,
  SessionReturnRouteService,
} from '@console/data-access';
import type { LockScreenWidgetData } from '@console/data-access';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@console/domain';
import { Lockscreen, LockscreenConfig } from '@console/ui-lockscreen';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { CyberGlobe, CyberGlobeConfig } from '@shared/ui-cyber-globe';
import { CyberGridBg, CyberGridBgConfig } from '@shared/ui-cyber-grid-bg';

import { applyCachedAppearance } from './cached-appearance';
import { enterConsole } from './enter-console';

const LOCKSCREEN_LOCATIONS = [
  { name: 'Kendari', latitude: -3.9985, longitude: 122.5129, color: '#00e5ff' },
  {
    name: 'Melbourne',
    latitude: -37.8136,
    longitude: 144.9631,
    color: '#ff6b6b',
  },
  { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503, color: '#7c9cff' },
  { name: 'Seoul', latitude: 37.5665, longitude: 126.978, color: '#ff4fd8' },
  { name: 'Detroit', latitude: 42.3314, longitude: -83.0458, color: '#9cff57' },
  { name: 'Moscow', latitude: 55.7558, longitude: 37.6173, color: '#a78bfa' },
  { name: 'Dubai', latitude: 25.2048, longitude: 55.2708, color: '#ffb000' },
  {
    name: 'Cape Town',
    latitude: -33.9249,
    longitude: 18.4241,
    color: '#43f29c',
  },
  {
    name: 'Buenos Aires',
    latitude: -34.6037,
    longitude: -58.3816,
    color: '#ff4f81',
  },
] as const satisfies CyberGlobeConfig['locations'];

@Component({
  selector: 'pos-console-feature-lockscreen-page',
  templateUrl: './lockscreen.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    CyberGlobe,
    CyberGridBg,
    Lockscreen,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoDirective,
  ],
})
export class ConsoleLockscreenPage {
  protected readonly i18n = inject(LocalizationService);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreenPrefs = inject(LockScreenService);
  protected readonly auth = inject(AuthRepo);
  protected readonly access = inject(RoleAccessService);
  private readonly widgetRepo = inject(LockScreenWidgetRepo);
  private readonly workspaceCatalogs = inject(ConsoleTranslationCatalog);
  private readonly router = inject(Router);
  private readonly returnRoute = inject(SessionReturnRouteService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly password = signal('');
  protected readonly passwordVisible = signal(false);
  protected readonly unlocking = signal(false);
  protected readonly unlockFading = signal(false);
  protected readonly unlockWidgetsFading = signal(false);
  protected readonly unlockError = signal<string | null>(null);
  protected readonly cooldownMessage = signal<string | null>(null);
  protected readonly widgetData = signal<LockScreenWidgetData>({
    activeOrders: [],
    todayShiftSummary: null,
  });
  private widgetLoadVersion = 0;

  protected readonly activeOrders = computed(() =>
    this.auth.currentUser() &&
    this.lockscreenPrefs.showQueue() &&
    this.access.can('widgets:active-orders:read') &&
    this.access.can('orders:read')
      ? this.widgetData().activeOrders
      : [],
  );

  protected readonly otherTabletUsers = computed(() =>
    this.auth
      .tabletUsers()
      .filter((known) => known.id !== this.auth.currentUser()?.id),
  );

  protected readonly todayShiftSummary = computed(() => {
    const summary = this.widgetData().todayShiftSummary;
    if (
      !summary ||
      !this.auth.currentUser() ||
      !this.lockscreenPrefs.showShiftSummary() ||
      !this.access.can('widgets:shift-summary:read') ||
      !this.access.can('orders:read')
    ) {
      return undefined;
    }
    return {
      cashierName: this.i18n.t('shell.lockscreen.workspaceSummary'),
      sales: summary.sales,
      completedOrders: summary.paidOrders,
      averageTicket: summary.averageTicket,
    };
  });

  protected readonly lockscreenConfig = computed<LockscreenConfig>(() => ({
    brand: 'POSISU',
    locale: this.i18n.locale(),
    lockScreenLabel: this.i18n.t('shell.lockscreen.lockScreenLabel'),
    caption: this.i18n.t('shell.lockscreen.caption'),
    unlockLabel: this.i18n.t('shell.lockscreen.unlock'),
    busyLabel: this.i18n.t('shell.lockscreen.opening'),
    connectedLabel: this.i18n.t('shell.lockscreen.connected'),
    queueTitle: this.i18n.t('shell.lockscreen.queue'),
    queueActiveLabel: this.i18n.t('shell.lockscreen.active'),
    keyboardHint: this.i18n.t('shell.lockscreen.keyboardHint'),
    localTimeLabel: this.i18n.t('shell.lockscreen.localTime'),
    shiftLabel: this.i18n.t('shell.lockscreen.shift'),
    shiftSalesToday: this.i18n.t('shell.lockscreen.shiftSalesToday'),
    paidOrdersLabel: this.i18n.t('shell.lockscreen.paidOrders'),
    averageTicketLabel: this.i18n.t('shell.lockscreen.averageTicket'),
    queueItems: this.activeOrders().map((order) => ({
      id: order.id,
      title: `Order ${order.id}`,
      detail: `${order.items.length} item${order.items.length === 1 ? '' : 's'}`,
      status: order.status,
    })),
    queueEmptyTitle: this.i18n.t('shell.lockscreen.queueEmpty'),
    queueEmptyDescription: this.i18n.t(
      'shell.lockscreen.queueEmptyDescription',
    ),
    backgrounds: [],
    projectedBackgroundOrder: 10,
    appearance: this.theme.resolved(),
    showQueueWidget:
      this.lockscreenPrefs.showQueue() &&
      this.access.can('widgets:active-orders:read') &&
      this.access.can('orders:read'),
    showShiftSummaryWidget:
      this.lockscreenPrefs.showShiftSummary() &&
      this.access.can('widgets:shift-summary:read') &&
      this.access.can('orders:read'),
    shiftSummary: this.todayShiftSummary(),
  }));

  protected readonly gridConfig = computed<CyberGridBgConfig>(() => ({
    colorscheme: 'dark',
    lineColor: '#00e5ff',
    glowColor: '#ff3bd4',
    opacity: 0.42,
    cellSize: 54,
    perspective: 540,
    layerOrder: 0,
    appearance: this.theme.resolved(),
  }));

  protected readonly globeConfig = computed<CyberGlobeConfig>(() => ({
    colorscheme: 'dark',
    locations: LOCKSCREEN_LOCATIONS,
    routeMode: 'loop',
    controls: { pointer: true, wheel: true, keyboard: true },
    layerOrder: 1,
    appearance: this.theme.resolved(),
  }));

  private readonly cyberGlobe = viewChild(CyberGlobe);

  constructor() {
    applyCachedAppearance(this.auth, this.theme);
    effect(() => {
      const userId = this.auth.currentUser()?.id ?? null;
      const workspaceId = this.auth.activeWorkspaceId();
      const language = this.i18n.language();
      this.i18n.catalogRevision();
      void this.workspaceCatalogs.refresh(userId, workspaceId, language);
    });

    effect(() => {
      const userId = this.auth.currentUser()?.id;
      const permissions = this.access.permissions();
      const hasEligibleWidget =
        permissions.has('orders:read') &&
        ((this.lockscreenPrefs.showQueue() &&
          permissions.has('widgets:active-orders:read')) ||
          (this.lockscreenPrefs.showShiftSummary() &&
            permissions.has('widgets:shift-summary:read')));
      const version = ++this.widgetLoadVersion;

      if (!userId || !hasEligibleWidget) {
        this.widgetData.set({ activeOrders: [], todayShiftSummary: null });
        return;
      }

      void this.widgetRepo
        .getForCurrentUser()
        .then((data) => {
          if (
            this.widgetLoadVersion === version &&
            this.auth.currentUser()?.id === userId
          ) {
            this.widgetData.set(data);
          }
        })
        .catch(() => {
          if (
            this.widgetLoadVersion === version &&
            this.auth.currentUser()?.id === userId
          ) {
            this.widgetData.set({ activeOrders: [], todayShiftSummary: null });
          }
        });
    });
  }

  protected canUnlock(): boolean {
    const passwordLength = this.password().trim().length;
    return (
      !this.unlocking() &&
      passwordLength >= PASSWORD_MIN_LENGTH &&
      passwordLength <= PASSWORD_MAX_LENGTH
    );
  }

  protected hasPasswordError(): boolean {
    const passwordLength = this.password().trim().length;
    return (
      passwordLength > 0 &&
      (passwordLength < PASSWORD_MIN_LENGTH ||
        passwordLength > PASSWORD_MAX_LENGTH)
    );
  }

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected clearError(): void {
    this.unlockError.set(null);
    this.cooldownMessage.set(null);
  }

  protected async unlockScreen(): Promise<void> {
    if (!this.canUnlock()) return;

    const resumeRoute = this.returnRoute.peek();
    this.clearError();
    this.unlocking.set(true);
    try {
      await this.auth.reauthenticateWithPassword({ password: this.password() });
    } catch {
      const cooldown = await this.auth
        .getPasswordCooldownState(this.auth.currentUser()?.handle ?? '')
        .catch(() => null);
      if (cooldown?.isLockedOut) {
        this.cooldownMessage.set(this.i18n.t('shell.auth.cooldown'));
      } else {
        this.unlockError.set(this.i18n.t('shell.auth.invalidCredentials'));
      }
      this.unlocking.set(false);
      return;
    }

    if (!this.auth.currentUser()) {
      this.unlockError.set(this.i18n.t('shell.auth.invalidCredentials'));
      this.unlocking.set(false);
      return;
    }

    try {
      const animated = await this.playUnlockAnimation();
      if (animated) {
        this.unlockFading.set(true);
        await new Promise<void>((resolve) => setTimeout(resolve, 800));
      }
      await enterConsole(
        this.router,
        resumeRoute ?? this.access.landingRoute(),
      );
      this.returnRoute.take();
    } catch {
      this.unlockError.set(this.i18n.t('shell.lockscreen.unlockFailed'));
    } finally {
      if (!this.destroyRef.destroyed) {
        this.unlocking.set(false);
        this.unlockFading.set(false);
        this.unlockWidgetsFading.set(false);
      }
    }
  }

  protected beginUnlockWidgetsFade(): void {
    this.unlockWidgetsFading.set(true);
  }

  protected async switchToUser(handle: string): Promise<void> {
    if (this.unlocking()) return;
    await this.auth.signOut();
    await this.router.navigate(['/signin'], {
      queryParams: { identifier: handle },
    });
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.clearError();
    await this.router.navigateByUrl('/signin');
  }

  private async playUnlockAnimation(): Promise<boolean> {
    if (!this.lockscreenPrefs.showGlobe()) return false;
    const animation = this.cyberGlobe()?.playUnlockAnimation();
    if (!animation) return false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        animation,
        new Promise<void>((resolve) => {
          timeout = setTimeout(resolve, 4_500);
        }),
      ]);
      return true;
    } catch {
      return false;
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }
}
