import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { BreakpointService } from '@lib/console-core';
import { AuthRepo } from '@lib/console-data-access';
import type { UserRole } from '@lib/shared-domain';

import { ScrollRuler } from './scroll-ruler/scroll-ruler';
import { ShellLockscreen } from './shell-lockscreen/shell-lockscreen';
import { ShellTopBar } from './shell-top-bar/shell-top-bar';
import { SmoothScroll } from './smooth-scroll';

interface NavItem {
  readonly path: string;
  readonly labelKey: string;
  readonly icon: string;
  readonly roles: readonly UserRole[];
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
  ],
})
export class Shell {
  readonly auth = inject(AuthRepo);
  protected breakpoint = inject(BreakpointService);
  protected readonly isLocked = signal(this.auth.currentUser() === null);
  protected readonly sidenav = viewChild.required(MatSidenav);
  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const items: readonly NavItem[] = [
      {
        path: '/terminal/orders',
        labelKey: 'shell.nav.orders',
        icon: 'point_of_sale',
        roles: ['CASHIER'],
      },
      {
        path: '/terminal/products',
        labelKey: 'shell.nav.product-catalog',
        icon: 'inventory_2',
        roles: ['ADMIN', 'OWNER'],
      },
      {
        path: '/terminal/product-categories',
        labelKey: 'shell.nav.product-categories',
        icon: 'category',
        roles: ['ADMIN', 'OWNER'],
      },
      {
        path: '/terminal/settings',
        labelKey: 'shell.nav.settings',
        icon: 'settings',
        roles: ['ADMIN', 'OWNER', 'CASHIER'],
      },
    ];
    const role = this.auth.currentUser()?.role;
    return items.filter((item) => role !== undefined && item.roles.includes(role));
  });

  protected onNavigate(): void {
    if (!this.breakpoint.lg()) {
      this.sidenav().close();
    }
  }
}
