import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  DEV_LOCKSCREEN_QA_CONFIG,
  LockScreenService,
  LocalizationService,
  ThemeService,
} from '@lib/console-core';
import {
  AuthRepo,
  LockScreenWidgetRepo,
  RoleAccessService,
  SessionReturnRouteService,
} from '@lib/console-data-access';
import type { LockScreenWidgetData } from '@lib/console-data-access';
import { Lockscreen, LockscreenConfig } from '@lib/console-ui-lockscreen';
import { CyberGlobe, CyberGlobeConfig } from '@lib/shared-ui-cyber-globe';
import { CyberGridBg, CyberGridBgConfig } from '@lib/shared-ui-cyber-grid-bg';

import { WorkspaceTranslationCatalogService } from '../workspace-translation-catalog.service';
import { navigateToWorkspace } from './navigate-to-workspace';

export const LOCKSCREEN_LOCATIONS = [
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
  selector: 'pos-console-feature-shell-lockscreen',
  templateUrl: './shell-lockscreen.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    CyberGlobe,
    CyberGridBg,
    Lockscreen,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    TranslocoDirective,
  ],
})
export class ShellLockscreen {
  protected readonly i18n = inject(LocalizationService);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreenPrefs = inject(LockScreenService);
  protected readonly auth = inject(AuthRepo);
  private readonly devLockscreenQa = inject(DEV_LOCKSCREEN_QA_CONFIG);
  protected readonly access = inject(RoleAccessService);
  private readonly widgetRepo = inject(LockScreenWidgetRepo);
  private readonly workspaceCatalogs = inject(
    WorkspaceTranslationCatalogService,
  );
  private readonly router = inject(Router);
  private readonly returnRoute = inject(SessionReturnRouteService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly identifier = signal('');
  protected readonly pin = signal('');
  protected readonly activationCode = signal('');
  protected readonly activationPin = signal('');
  protected readonly authMode = signal<'sign-in' | 'activate'>('sign-in');
  protected readonly unlocking = signal(false);
  protected readonly unlockFading = signal(false);
  protected readonly unlockWidgetsFading = signal(false);
  protected readonly unlockError = signal<string | null>(null);
  protected readonly cooldownMessage = signal<string | null>(null);
  protected readonly widgetData = signal<LockScreenWidgetData>({
    activeOrders: [],
    todayShiftSummary: null,
  });
  protected readonly devQaAccounts = computed(() =>
    !this.auth.currentUser() &&
    this.authMode() === 'sign-in' &&
    this.devLockscreenQa.enabled
      ? this.devLockscreenQa.accounts
      : [],
  );
  private widgetLoadVersion = 0;
  readonly unlockedDone = output<void>();

  protected readonly activeOrders = computed(() =>
    this.auth.currentUser() &&
    this.lockscreenPrefs.showQueue() &&
    this.access.can('widgets:active-orders:read') &&
    this.access.can('orders:read') &&
    this.widgetData()
      ? this.widgetData().activeOrders
      : [],
  );
  protected readonly todayShiftSummary = computed(() => {
    const summary = this.widgetData().todayShiftSummary;
    const user = this.auth.currentUser();
    if (
      !summary ||
      !user ||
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
  protected readonly lockscreenConfig = computed<LockscreenConfig>(() => {
    const isSignedIn = this.auth.currentUser() !== null;

    return {
      brand: 'POSISU',
      locale: this.i18n.locale(),
      lockScreenLabel: this.i18n.t('shell.lockscreen.lockScreenLabel'),
      caption: this.i18n.t('shell.lockscreen.caption'),
      unlockLabel: this.i18n.t(
        isSignedIn
          ? 'shell.lockscreen.unlock'
          : this.authMode() === 'activate'
            ? 'shell.auth.finishActivation'
            : 'shell.lockscreen.login',
      ),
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

      appearance: isSignedIn ? this.theme.resolved() : 'dark',
      showQueueWidget:
        isSignedIn &&
        this.lockscreenPrefs.showQueue() &&
        this.access.can('widgets:active-orders:read') &&
        this.access.can('orders:read'),
      showShiftSummaryWidget:
        isSignedIn &&
        this.lockscreenPrefs.showShiftSummary() &&
        this.access.can('widgets:shift-summary:read') &&
        this.access.can('orders:read'),
      shiftSummary: this.todayShiftSummary(),
    };
  });

  protected readonly gridConfig = computed<CyberGridBgConfig>(() => ({
    colorscheme: 'dark',
    lineColor: '#00e5ff',
    glowColor: '#ff3bd4',
    opacity: 0.42,
    cellSize: 54,
    perspective: 540,
    layerOrder: 0,
    appearance: this.auth.currentUser() ? this.theme.resolved() : 'dark',
  }));

  protected readonly globeConfig = computed<CyberGlobeConfig>(() => ({
    colorscheme: 'dark',
    locations: LOCKSCREEN_LOCATIONS,
    routeMode: 'loop',
    controls: { pointer: true, wheel: true, keyboard: true },
    layerOrder: 1,
    appearance: this.auth.currentUser() ? this.theme.resolved() : 'dark',
  }));

  private readonly cyberGlobe = viewChild(CyberGlobe);

  constructor() {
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

    effect(() => {
      const user = this.auth.currentUser();
      if (!user) {
        this.identifier.set('');
        this.pin.set('');
        this.activationCode.set('');
        this.activationPin.set('');
        this.authMode.set('sign-in');
        this.unlockError.set(null);
        this.cooldownMessage.set(null);
      } else {
        this.identifier.set(user.handle);
      }
    });
  }

  protected async unlockScreen(): Promise<void> {
    if (this.unlocking()) return;

    const resumingSession = this.auth.currentUser() !== null;
    const resumeRoute = resumingSession ? this.returnRoute.peek() : null;
    this.unlockError.set(null);
    this.cooldownMessage.set(null);
    this.unlocking.set(true);
    try {
      if (this.auth.currentUser()) {
        await this.auth.reauthenticateWithPin({ pin: this.pin() });
      } else if (this.authMode() === 'activate') {
        await this.auth.activateWithPin({
          identifier: this.identifier(),
          activationCode: this.activationCode(),
          pin: this.activationPin(),
        });
      } else {
        await this.auth.signInWithPin({
          identifier: this.identifier(),
          pin: this.pin(),
        });
      }
      if (!this.auth.currentUser()) {
        throw new Error('Authentication did not provide an active user.');
      }
      if (resumingSession) this.returnRoute.take();

      const animated = await this.playUnlockAnimation();
      if (animated) {
        this.unlockFading.set(true);
        await new Promise<void>((resolve) => setTimeout(resolve, 800));
      }

      const route =
        resumingSession && resumeRoute
          ? resumeRoute
          : this.access.landingRoute();
      await navigateToWorkspace(this.router, route);
      if (!this.destroyRef.destroyed) this.unlockedDone.emit();
    } catch {
      const shouldCheckCooldown =
        this.auth.currentUser() !== null || this.authMode() === 'sign-in';
      const cooldown = shouldCheckCooldown
        ? await this.auth
            .getPinCooldownState(
              this.auth.currentUser()?.handle ?? this.identifier(),
            )
            .catch(() => null)
        : null;
      if (cooldown?.isLockedOut) {
        this.cooldownMessage.set(this.i18n.t('shell.auth.cooldown'));
      } else {
        this.unlockError.set(
          this.i18n.t(
            this.authMode() === 'activate' && !this.auth.currentUser()
              ? 'shell.auth.activationFailed'
              : 'shell.auth.invalidCredentials',
          ),
        );
      }
    } finally {
      this.unlocking.set(false);
      this.unlockFading.set(false);
      this.unlockWidgetsFading.set(false);
    }
  }

  beginUnlockWidgetsFade(): void {
    this.unlockWidgetsFading.set(true);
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
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }

  protected changeAuthMode(mode: 'sign-in' | 'activate'): void {
    this.authMode.set(mode);
    this.unlockError.set(null);
    this.cooldownMessage.set(null);
  }

  protected useDevQaAccount(identifier: string, pin: string): void {
    this.authMode.set('sign-in');
    this.identifier.set(identifier);
    this.pin.set(pin);
    this.clearError();
  }

  protected clearError(): void {
    this.unlockError.set(null);
    this.cooldownMessage.set(null);
  }

  protected async signOut(): Promise<void> {
    // Only visit the pending-orders route when the New Order route guard needs
    // to confirm whether an unsaved draft should be discarded.
    await this.auth.signOut();
    this.unlockError.set(null);
    this.cooldownMessage.set(null);
    await this.router.navigateByUrl('/signin');
  }

  protected canUnlock(): boolean {
    if (this.unlocking()) return false;
    if (this.auth.currentUser()) return /^\d{6}$/.test(this.pin());
    if (this.authMode() === 'activate') {
      return (
        this.identifier().trim().length >= 2 &&
        this.activationCode().trim().length >= 6 &&
        /^\d{6}$/.test(this.activationPin())
      );
    }
    return this.identifier().trim().length >= 2 && /^\d{6}$/.test(this.pin());
  }

  protected hasIdentifierError(): boolean {
    const value = this.identifier().trim();
    return value.length > 0 && value.length < 2;
  }

  protected hasPinError(value: string): boolean {
    return value.length > 0 && !/^\d{6}$/.test(value);
  }

  protected hasActivationCodeError(): boolean {
    const value = this.activationCode().trim();
    return value.length > 0 && value.length < 6;
  }
}
