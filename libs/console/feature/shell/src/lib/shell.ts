import { BreakpointObserver, Breakpoints } from "@angular/cdk/layout";
import { Component, computed, inject, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatListModule } from "@angular/material/list";
import { MatSidenav, MatSidenavModule } from "@angular/material/sidenav";
import { MatToolbarModule } from "@angular/material/toolbar";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { provideTranslocoScope, TranslocoDirective } from "@jsverse/transloco";
import { map } from "rxjs";

import { ShellLockscreen } from "./shell-lockscreen/shell-lockscreen";
import { ShellTopBar } from "./shell-top-bar/shell-top-bar";

interface NavItem {
  readonly path: string;
  readonly labelKey: string;
  readonly icon: string;
}

@Component({
  selector: "pos-console-feature-shell",
  styleUrl: "./shell.css",
  templateUrl: "./shell.html",
  providers: [provideTranslocoScope("shell")],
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
  ],
})
export class Shell {
  protected readonly breakpoints = inject(BreakpointObserver);
  protected readonly isLocked = signal(false);
  protected readonly isWide = toSignal(
    this.breakpoints.observe([Breakpoints.Large, Breakpoints.XLarge]).pipe(map((x) => x.matches)),
  );
  protected readonly sidenav = viewChild.required(MatSidenav);
  protected readonly navItems = computed<readonly NavItem[]>(() => [
    {
      path: "/terminal/home",
      labelKey: "shell.nav.home",
      icon: "home",
    },
    {
      path: "/terminal/orders",
      labelKey: "shell.nav.orders",
      icon: "point_of_sale",
    },
    {
      path: "/terminal/product-catalog",
      labelKey: "shell.nav.product-catalog",
      icon: "inventory_2",
    },
    {
      path: "/terminal/product-categories",
      labelKey: "shell.nav.product-categories",
      icon: "category",
    },
    {
      path: "/terminal/settings",
      labelKey: "shell.nav.settings",
      icon: "settings",
    },
  ]);

  protected onNavigate(): void {
    if (!this.isWide()) {
      this.sidenav().close();
    }
  }
}
