import { BreakpointObserver, Breakpoints } from "@angular/cdk/layout";
import { Component, computed, inject, signal, viewChild, ViewEncapsulation } from "@angular/core";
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
import { ShellTopBar } from "./shell-topbar/shell-topbar";

interface NavItem {
  readonly path: string;
  readonly labelKey: string;
  readonly icon: string;
}

@Component({
  selector: "pos-shell",
  styleUrl: "./shell.css",
  templateUrl: "./shell.html",
  providers: [provideTranslocoScope("shell")],
  encapsulation: ViewEncapsulation.None,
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
      path: "/examples/playground/home",
      labelKey: "shell.nav.home",
      icon: "home",
    },
    {
      path: "/examples/playground/components",
      labelKey: "shell.nav.components",
      icon: "widgets",
    },
    {
      path: "/examples/playground/settings",
      labelKey: "shell.nav.settings",
      icon: "settings",
    },
    {
      path: "/pos/orders",
      labelKey: "shell.nav.orders",
      icon: "point_of_sale",
    },
    {
      path: "/pos/catalog",
      labelKey: "shell.nav.catalog",
      icon: "inventory_2",
    },
  ]);

  protected onNavigate(): void {
    if (!this.isWide()) {
      this.sidenav().close();
    }
  }
}
