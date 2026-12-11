import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  NgZone,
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
import {
  BreakpointService,
  GlassViewService,
  LocalizationService,
  LockScreenService,
  RouteTransitionService,
  SmoothScrollPreferenceService,
  ThemeSeedRole,
  ThemeService,
} from '@lib/console-core';
import {
  AuthRepo,
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
  RoleAccessService,
  SessionReturnRouteService,
  UserPreferencesRepo,
} from '@lib/console-data-access';
import {
  GUEST_LOCKSCREEN_DEFAULTS,
  type AccessPermission,
  type UserPreferences,
} from '@lib/console-domain';
import { ShellLoader, ShellLoaderService } from '@lib/shared-ui-common';
import { ScrollRuler, type ScrollRulerController } from '@lib/shared-ui-scroll-ruler';

import { ShellTopBar } from './shell-top-bar/shell-top-bar';
import { SmoothScroll } from './smooth-scroll';
import { ScrollViewport } from './scroll-viewport';
import { workspaceDataScopeTransition } from './workspace-data-scope';
import { WorkspaceTranslationCatalogService } from './workspace-translation-catalog.service';

interface NavItem {
  readonly path: string;
  readonly labelKey?: string;
  readonly label?: string;
  readonly icon: string;
  readonly capability: AccessPermission;
  readonly adminOnly?: boolean;
}

const ACTIVITY_EVENT_TYPES = [
  'pointerdown',
  'keydown',
  'input',
  'change',
  'focusin',
  'wheel',
] as const;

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
    ScrollRuler,
    SmoothScroll,
    ShellLoader,
  ],
})
export class Shell {
  readonly auth = inject(AuthRepo);
  readonly access = inject(RoleAccessService);
  private readonly preferences = inject(UserPreferencesRepo);
  private readonly orders = inject(OrderStore, { optional: true });
  private readonly products = inject(ProductStore, { optional: true });
  private readonly categories = inject(ProductCategoriesStore, {
    optional: true,
  });
  private readonly images = inject(ImagePresetsStore, { optional: true });
  private readonly theme = inject(ThemeService);
  private readonly glassView = inject(GlassViewService);
  private readonly i18n = inject(LocalizationService);
  private readonly transitions = inject(RouteTransitionService);
  private readonly smoothScroll = inject(SmoothScrollPreferenceService);
  private readonly lockscreenPreferences = inject(LockScreenService);
  private readonly workspaceCatalogs = inject(
    WorkspaceTranslationCatalogService,
  );
  readonly breakpoint = inject(BreakpointService);
  readonly loaders = inject(ShellLoaderService);
  private readonly router = inject(Router);
  private readonly scrollViewport = inject(ScrollViewport);
  readonly scrollRulerController: ScrollRulerController = {
    element: () => this.scrollViewport.element(),
    scrollTo: (top, immediate) =>
      this.scrollViewport.scrollTo(
        top,
        immediate ? { immediate: true } : { duration: 0.8 },
      ),
    scrollBy: (delta) => this.scrollViewport.scrollBy(delta),
  };
  private readonly sessionReturnRoute = inject(SessionReturnRouteService);
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  readonly sidenav = viewChild.required(MatSidenav);

  // In-memory by design: constructing a new shell after reload starts a fresh
  // inactivity window instead of carrying time spent in the closed browser.
  private lastActivityAt = Date.now();
  private preferenceLoadVersion = 0;
  private readonly inactivityTimer = globalThis.setInterval(() => {
    const userId = this.auth.currentUser()?.id;
    if (!userId || this.auth.requiresReauthentication()) return;
    void this.preferences
      .getForCurrentUser()
      .then((preferences) => {
        if (
          this.auth.currentUser()?.id !== userId ||
          this.auth.requiresReauthentication()
        ) {
          return;
        }
        const timeoutMinutes =
          preferences?.general.inactivityTimeoutMinutes ?? 15;
        if (Date.now() - this.lastActivityAt >= timeoutMinutes * 60_000) {
          this.lockCurrentSession();
        }
      })
      .catch(() => undefined);
  }, 30_000);

  constructor() {
    this.destroyRef.onDestroy(() => {
      globalThis.clearInterval(this.inactivityTimer);
    });
    this.installActivityListeners();

    effect(() => {
      const user = this.auth.currentUser();
      const version = ++this.preferenceLoadVersion;
      if (!user || user.status !== 'ACTIVE') {
        this.applyPreferences(GUEST_LOCKSCREEN_DEFAULTS);
        return;
      }

      this.applyPreferences(GUEST_LOCKSCREEN_DEFAULTS);
      void this.preferences
        .getForCurrentUser()
        .then((preferences) => {
          if (
            this.preferenceLoadVersion === version &&
            this.auth.currentUser()?.id === user.id &&
            preferences
          ) {
            this.applyPreferences(preferences);
          }
        })
        .catch(() => {
          if (
            this.preferenceLoadVersion === version &&
            this.auth.currentUser()?.id === user.id
          ) {
            this.applyPreferences(GUEST_LOCKSCREEN_DEFAULTS);
          }
        });
    });

    effect(() => {
      this.auth.sessionRevision?.();
      const user = this.auth.currentUser();
      if (!user || user.status !== 'ACTIVE') {
        if (!this.router.url.startsWith('/signin')) {
          void this.router.navigateByUrl('/signin');
        }
        return;
      }
      if (this.auth.requiresReauthentication()) {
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

    let lastDataScope: {
      userId: string | null;
      workspaceId: string | null;
    } | null = null;
    effect(() => {
      const nextDataScope = {
        userId: this.auth.currentUser()?.id ?? null,
        workspaceId: this.auth.activeWorkspaceId(),
      };
      const transition = workspaceDataScopeTransition(
        lastDataScope,
        nextDataScope,
      );
      if (transition !== 'unchanged') {
        lastDataScope = nextDataScope;
        if (transition === 'clear') {
          this.orders?.clearWorkspaceData();
          this.products?.clearWorkspaceData();
          this.categories?.clearWorkspaceData();
          this.images?.clearWorkspaceData();
          return;
        }
        this.orders?.refreshWorkspaceData();
        this.products?.refreshWorkspaceData();
        this.categories?.refreshWorkspaceData();
        this.images?.refreshWorkspaceData();
      }
    });

    effect(() => {
      const userId = this.auth.currentUser()?.id ?? null;
      const workspaceId = this.auth.activeWorkspaceId();
      const language = this.i18n.language();
      this.i18n.catalogRevision();
      void this.workspaceCatalogs.refresh(userId, workspaceId, language);
    });
  }

  private applyPreferences(
    preferences: Pick<UserPreferences, 'general' | 'uiUx' | 'widgets'>,
  ): void {
    this.i18n.setLanguage(preferences.general.language);
    this.i18n.setCurrencyCode(preferences.general.currency);
    this.theme.setMode(preferences.uiUx.themeMode);
    this.theme.setDensity(preferences.uiUx.density);
    this.theme.resetAccents();
    this.theme.setAccentPreset(preferences.uiUx.accentPreset);
    for (const [role, color] of Object.entries(
      preferences.uiUx.customAccents,
    )) {
      this.theme.setCustomAccent(role as ThemeSeedRole, color);
    }
    this.transitions.switchPreset(preferences.uiUx.routeTransitionPreset);
    this.transitions.setEnabled(preferences.uiUx.routeTransitionsEnabled);
    this.smoothScroll.setEnabled(preferences.uiUx.smoothScrollEnabled);
    this.glassView.setEnabled(preferences.uiUx.glassViewEnabled);
    this.lockscreenPreferences.applyPreferences(preferences.widgets);
  }

  private recordActivity(): void {
    this.lastActivityAt = Date.now();
  }

  private installActivityListeners(): void {
    const listener: EventListener = () => this.recordActivity();
    const options = { capture: true, passive: true };
    const removeListeners = this.zone.runOutsideAngular(() => {
      for (const eventType of ACTIVITY_EVENT_TYPES) {
        this.document.addEventListener(eventType, listener, options);
      }
      return () => {
        for (const eventType of ACTIVITY_EVENT_TYPES) {
          this.document.removeEventListener(eventType, listener, options);
        }
      };
    });
    this.destroyRef.onDestroy(removeListeners);
  }

  private readonly allNavItems: readonly NavItem[] = [
    {
      path: '/terminal/dashboard',
      labelKey: 'shell.nav.dashboard',
      icon: 'dashboard',
      capability: 'reports:read',
    },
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
      path: '/terminal/reports',
      labelKey: 'shell.nav.reports',
      icon: 'query_stats',
      capability: 'reports:read',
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
      path: '/terminal/workspaces',
      label: 'Workspaces',
      icon: 'domain',
      capability: 'settings:access',
      adminOnly: true,
    },
    {
      path: '/terminal/settings',
      labelKey: 'shell.nav.settings',
      icon: 'settings',
      capability: 'settings:access',
    },
  ];

  protected readonly navItems = computed<readonly NavItem[]>(() =>
    this.allNavItems.filter(
      (item) =>
        this.access.can(item.capability) &&
        (!item.adminOnly || this.auth.currentUser()?.role === 'ADMIN'),
    ),
  );

  protected onNavigate(): void {
    if (!this.breakpoint.lg()) {
      this.sidenav().close();
    }
  }

  protected lockScreen(): void {
    this.lockCurrentSession();
  }

  private lockCurrentSession(): void {
    if (this.auth.requiresReauthentication()) return;
    this.sessionReturnRoute.remember(this.router.url);
    this.auth.requireReauthentication();
    void this.router.navigateByUrl('/signin:lock');
  }
}
