import {
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  LocalizationService,
  LockScreenService,
  ThemeService,
} from '@lib/console-core';
import {
  MockAuthRepo,
  OrderStore,
  RoleAccessService,
} from '@lib/console-data-access';
import { Lockscreen, LockscreenConfig } from '@lib/console-ui-lockscreen';
import {
  CyberGlobe,
  CyberGlobeConfig,
  CyberGridBg,
  CyberGridBgConfig,
} from '@lib/shared-ui';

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
    MatSelectModule,
    TranslocoDirective,
  ],
})
export class ShellLockscreen {
  protected readonly i18n = inject(LocalizationService);
  protected readonly theme = inject(ThemeService);
  protected readonly lockscreenPrefs = inject(LockScreenService);
  protected readonly auth = inject(MockAuthRepo);
  protected readonly access = inject(RoleAccessService);
  protected readonly orders = inject(OrderStore, { optional: true });
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly mockUsers = this.auth.mockUsers();
  protected readonly selectedUserId = signal(this.auth.currentUser()?.id ?? '');

  protected readonly unlocking = signal(false);
  protected readonly unlockFading = signal(false);
  protected readonly unlockWidgetsFading = signal(false);
  protected readonly unlockError = signal<string | null>(null);
  protected readonly signUpMode = signal(false);
  protected readonly signUpHandle = signal('');
  readonly unlockedDone = output<void>();

  protected readonly activeOrders = computed(() =>
    this.access.can('orders.read') && this.orders
      ? this.orders
          .items()
          .filter((order) => order.status === 'PENDING')
          .slice(0, 5)
      : [],
  );
  protected readonly lockscreenConfig = computed<LockscreenConfig>(() => {
    const isSignedIn = this.auth.currentUser() !== null;

    return {
      brand: 'POSISU',
      locale: this.i18n.locale(),
      lockScreenLabel: this.i18n.t('shell.lockscreen.lockScreenLabel'),
      caption: this.i18n.t('shell.lockscreen.caption'),
      unlockLabel: this.i18n.t(
        isSignedIn ? 'shell.lockscreen.unlock' : 'shell.lockscreen.login',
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

      appearance: this.theme.resolved(),
      showQueueWidget: this.lockscreenPrefs.showQueue(),
      showShiftSummaryWidget: this.lockscreenPrefs.showShiftSummary(),
      shiftSummary:
        this.access.can('orders.read') && this.auth.currentUser() && this.orders
          ? {
              cashierName: this.auth.currentUser()?.handle ?? 'Cashier',
              sales: this.orders.stats().totalVolume,
              completedOrders: this.orders.stats().completed,
              averageTicket:
                this.orders.stats().completed > 0
                  ? this.orders.stats().totalVolume /
                    this.orders.stats().completed
                  : 0,
            }
          : undefined,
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

  protected async unlockScreen(): Promise<void> {
    const userId = this.selectedUserId();
    if (!userId || this.unlocking()) return;

    this.unlockError.set(null);
    this.unlocking.set(true);
    try {
      await this.auth.signIn(userId);
      const role = this.auth.currentUser()?.role;
      if (!role) throw new Error('Authentication did not provide a user.');

      await this.cyberGlobe()?.playUnlockAnimation();
      this.unlockFading.set(true);
      await new Promise<void>((resolve) => setTimeout(resolve, 800));

      const route =
        role === 'CASHIER' ? '/terminal/orders' : '/terminal/products';
      await navigateToWorkspace(this.router, route);

      if (!this.destroyRef.destroyed) this.unlockedDone.emit();
    } catch {
      this.unlockError.set(this.i18n.t('shell.lockscreen.unlockFailed'));
    } finally {
      this.unlocking.set(false);
      this.unlockFading.set(false);
      this.unlockWidgetsFading.set(false);
    }
  }

  beginUnlockWidgetsFade(): void {
    this.unlockWidgetsFading.set(true);
  }

  protected switchMockUser(userId: string): void {
    this.selectedUserId.set(userId);
    this.unlockError.set(null);
  }

  protected async signUp(event?: Event): Promise<void> {
    event?.preventDefault();
    const handle = this.signUpHandle().trim();
    if (!handle || this.unlocking()) return;
    this.unlockError.set(null);
    this.unlocking.set(true);
    try {
      await this.auth.signUp(handle);
      await this.router.navigateByUrl('/terminal/orders');
      if (!this.destroyRef.destroyed) this.unlockedDone.emit();
    } catch {
      this.unlockError.set(this.i18n.t('shell.auth.createError'));
    } finally {
      this.unlocking.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.selectedUserId.set('');
    this.unlockError.set(null);
    await this.router.navigateByUrl('/lock');
  }
}
