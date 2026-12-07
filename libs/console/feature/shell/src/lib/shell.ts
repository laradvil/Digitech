import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { BreakpointService } from '@lib/console-core';
import {
  AuthRepo,
  RoleAccessService,
  UserPreferencesRepo,
} from '@lib/console-data-access';
import type { AccessPermission } from '@lib/shared-domain';
import { ShellLoader, ShellLoaderService } from '@lib/shared-ui';

import { ScrollRuler } from './scroll-ruler/scroll-ruler';
import { createShellLockState } from './shell-lock-state';
import { ShellLockscreen } from './shell-lockscreen/shell-lockscreen';
import { ShellTopBar } from './shell-top-bar/shell-top-bar';
import { SmoothScroll } from './smooth-scroll';

interface NavItem {
  readonly path: string;
  readonly labelKey?: string;
  readonly label?: string;
  readonly icon: string;
  readonly capability: AccessPermission;
}

@Component({
  selector: 'pos-console-feature-shell',
  styleUrl: './shell.css',
  templateUrl: './shell.html',
  host: { class: 'pos-app-shell' },
  providers: [provideTranslocoScope('shell')],
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    TranslocoDirective,
    ShellTopBar,
    ShellLockscreen,
    ScrollRuler,
    SmoothScroll,
    ShellLoader,
  ],
})
export class Shell {
  readonly auth = inject(AuthRepo);
  readonly access = inject(RoleAccessService);
  private readonly preferences = inject(UserPreferencesRepo);
  readonly breakpoint = inject(BreakpointService);
  readonly loaders = inject(ShellLoaderService);
  private readonly router = inject(Router);

  readonly lockState = createShellLockState(
    this.auth.currentUser,
    this.auth.requiresReauthentication,
  );
  readonly sidenav = viewChild.required(MatSidenav);

  private lastActivityAt = Date.now();
  private readonly inactivityTimer = globalThis.setInterval(() => {
    const userId = this.auth.currentUser()?.id;
    if (!userId || this.lockState.isLocked()) return;
    void this.preferences
      .getForCurrentUser()
      .then((preferences) => {
        if (this.auth.currentUser()?.id !== userId) return;
        const timeoutMinutes =
          preferences?.general.inactivityTimeoutMinutes ?? 15;
        if (Date.now() - this.lastActivityAt >= timeoutMinutes * 60_000) {
          this.lockState.lock();
          this.lastActivityAt = Date.now();
        }
      })
      .catch(() => undefined);
  }, 30_000);

  constructor() {
    globalThis.addEventListener?.('beforeunload', () => {
      globalThis.clearInterval(this.inactivityTimer);
    });

    effect(() => {
      this.auth.sessionRevision?.();
      const user = this.auth.currentUser();
      if (!user || user.status !== 'ACTIVE') {
        void this.router.navigateByUrl('/lock');
        return;
      }
      const currentUrl = this.router.url;
      const matched = this.allNavItems.find((item) =>
        currentUrl.startsWith(item.path),
      );
      if (matched && !this.access.can(matched.capability)) {
        void this.router.navigateByUrl(this.access.landingRoute());
      }
    });
  }

  @HostListener('document:pointerdown')
  @HostListener('document:keydown')
  protected recordActivity(): void {
    this.lastActivityAt = Date.now();
  }

  private readonly allNavItems: readonly NavItem[] = [
    {
      path: '/terminal/orders',
      labelKey: 'shell.nav.orders',
      icon: 'point_of_sale',
      capability: 'orders:read',
    },
    {
      path: '/terminal/products',
      labelKey: 'shell.nav.product-catalog',
      icon: 'inventory_2',
      capability: 'catalog:manage',
    },
    {
      path: '/terminal/product-categories',
      labelKey: 'shell.nav.product-categories',
      icon: 'category',
      capability: 'catalog:manage',
    },
    {
      path: '/terminal/image-gallery',
      labelKey: 'shell.nav.image-gallery',
      icon: 'perm_media',
      capability: 'images:manage',
    },
    {
      path: '/terminal/users',
      labelKey: 'shell.nav.users',
      icon: 'group',
      capability: 'users:manage',
    },
    {
      path: '/terminal/settings',
      labelKey: 'shell.nav.settings',
      icon: 'settings',
      capability: 'settings:access',
    },
  ];

  protected readonly navItems = computed<readonly NavItem[]>(() =>
    this.allNavItems.filter((item) => this.access.can(item.capability)),
  );

  protected onNavigate(): void {
    if (!this.breakpoint.lg()) {
      this.sidenav().close();
    }
  }

  protected lockScreen(): void {
    this.lockState.lock();
  }

  protected unlockScreen(): void {
    this.lockState.unlock();
  }
}
