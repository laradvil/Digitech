import { DOCUMENT, NgComponentOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  NgZone,
  signal,
  Type,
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
import {
  BreakpointService,
  GlassViewService,
  LocalizationService,
  LockScreenService,
  RouteTransitionService,
  SmoothScrollPreferenceService,
  ThemeSeedRole,
  ThemeService,
} from '@console/core';
import {
  activeSessionToUser,
  AuthRepo,
  AuthSessionStore,
  consoleDataScopeTransition,
  ConsoleTranslationCatalog,
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
  RoleAccessService,
  SessionReturnRouteService,
  UserPreferencesRepo,
} from '@console/data-access';
import {
  CONSOLE_BASE_URL,
  GUEST_LOCKSCREEN_DEFAULTS,
  type AccessPermission,
  type UserPreferences,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  ShellLoader,
  ShellLoaderService,
  SmoothScroll,
  SmoothScrollViewport,
} from '@shared/ui-common';
import {
  ScrollRuler,
  type ScrollRulerController,
} from '@shared/ui-scroll-ruler';

import { ShellLayoutTopbar } from './shell-layout-topbar';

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
  selector: 'pos-console-shell-layout',
  styleUrl: './shell-layout.css',
  templateUrl: './shell-layout.html',
  host: { class: 'pos-shell-layout' },
  providers: [provideTranslocoScope('shell')],
  imports: [
    NgComponentOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    TranslocoDirective,
    ScrollRuler,
    SmoothScroll,
    ShellLoader,
    ShellLayoutTopbar,
  ],
})
export class ShellLayout {
  readonly auth = inject(AuthRepo);
  readonly access = inject(RoleAccessService);
  readonly breakpoint = inject(BreakpointService);
  readonly loaders = inject(ShellLoaderService);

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
  private readonly lockscreenPreferences = inject(LockScreenService);
  private readonly workspaceCatalogs = inject(ConsoleTranslationCatalog);
  private readonly router = inject(Router);
  protected readonly smoothScroll = inject(SmoothScrollPreferenceService);
  private readonly smoothScrollViewport = inject(SmoothScrollViewport);
  private readonly sessionReturnRoute = inject(SessionReturnRouteService);
  private readonly sessionStore = inject(AuthSessionStore);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isLocked = computed(() => this.sessionStore.isLocked());

  /**
   * The Phase 00 lock overlay is not a route: it is mounted over the shell
   * layout. It is loaded through a dynamic import so this shell keeps its
   * lazy dependency on `@console/feature-auth` (Nx module boundaries).
   */
  protected readonly lockOverlayComponent = signal<Type<unknown> | null>(
    null,
  );

  /**
   * Session-expired outcome panel (§3.7), likewise hosted over the shell
   * and stacked above the lock overlay: when a session expires while
   * locked, the panel replaces the overlay with sign-in as the only action.
   */
  protected readonly sessionExpiredComponent = signal<Type<unknown> | null>(
    null,
  );

  /**
   * Suspended/revoked denied-outcome panel (§3.8), likewise hosted over
   * the shell: identity revocation clears + signs in from here, and
   * workspace-scoped denials are rendered by host surfaces per-surface.
   */
  protected readonly deniedOutcomeComponent = signal<Type<unknown> | null>(
    null,
  );

  /**
   * Unavailable-service panel (§3.11), likewise hosted over the shell:
   * session revalidation failures render its retryable outcome here.
   */
  protected readonly unavailableServiceComponent =
    signal<Type<unknown> | null>(null);

  readonly scrollRulerController: ScrollRulerController = {
    element: () => this.smoothScrollViewport.element(),
    scrollTo: (top, immediate) =>
      this.smoothScrollViewport.scrollTo(
        top,
        immediate ? { immediate: true } : { duration: 0.8 },
      ),
    scrollBy: (delta) => this.smoothScrollViewport.scrollBy(delta),
  };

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
    void this.mountLockOverlay();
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
      // Phase 00-first (mirrors the guards via session-context): a
      // Phase 00 ACTIVE session must never be bounced to sign-in just
      // because the legacy AuthRepo user is null, and a LOCKED Phase 00
      // session is owned by the lock overlay, never a redirect.
      const phase00 = this.sessionStore.session();
      if (phase00?.status === 'LOCKED') {
        return;
      }
      const user =
        phase00?.status === 'ACTIVE'
          ? activeSessionToUser(phase00)
          : phase00
            ? null
            : this.auth.currentUser();
      if (!user || user.status !== 'ACTIVE') {
        if (
          !this.router.url.startsWith('/signin') &&
          !this.router.url.startsWith('/auth/sign-in')
        ) {
          void this.router.navigateByUrl('/auth/sign-in');
        }
        return;
      }
      if (!phase00 && this.auth.requiresReauthentication()) {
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
      const transition = consoleDataScopeTransition(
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
    pref: Pick<UserPreferences, 'general' | 'uiUx' | 'widgets'>,
  ): void {
    this.i18n.setLanguage(pref.general.language);
    this.i18n.setCurrencyCode(pref.general.currency);
    this.theme.setMode(pref.uiUx.themeMode);
    this.theme.setDensity(pref.uiUx.density);
    this.theme.resetAccents();
    this.theme.setAccentPreset(pref.uiUx.accentPreset);
    for (const [role, color] of Object.entries(pref.uiUx.customAccents)) {
      this.theme.setCustomAccent(role as ThemeSeedRole, color);
    }
    this.transitions.switchPreset(pref.uiUx.routeTransitionPreset);
    this.transitions.setEnabled(pref.uiUx.routeTransitionsEnabled);
    this.smoothScroll.setEnabled(pref.uiUx.smoothScrollEnabled);
    this.glassView.setEnabled(pref.uiUx.glassViewEnabled);
    this.lockscreenPreferences.applyPreferences(pref.widgets);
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
      path: `${CONSOLE_BASE_URL}/dashboard`,
      labelKey: 'shell.nav.dashboard',
      icon: 'dashboard',
      capability: 'reports:read',
    },
    {
      path: `${CONSOLE_BASE_URL}/orders`,
      labelKey: 'shell.nav.orders',
      icon: 'point_of_sale',
      capability: 'orders:read',
    },
    {
      path: `${CONSOLE_BASE_URL}/products`,
      labelKey: 'shell.nav.product-catalog',
      icon: 'inventory_2',
      capability: 'catalog:manage',
    },
    {
      path: `${CONSOLE_BASE_URL}/product-categories`,
      labelKey: 'shell.nav.product-categories',
      icon: 'category',
      capability: 'catalog:manage',
    },
    {
      path: `${CONSOLE_BASE_URL}/reports`,
      labelKey: 'shell.nav.reports',
      icon: 'query_stats',
      capability: 'reports:read',
    },
    {
      path: `${CONSOLE_BASE_URL}/image-gallery`,
      labelKey: 'shell.nav.image-gallery',
      icon: 'perm_media',
      capability: 'images:manage',
    },
    {
      path: `${CONSOLE_BASE_URL}/users`,
      labelKey: 'shell.nav.users',
      icon: 'group',
      capability: 'users:manage',
    },
    {
      path: `${CONSOLE_BASE_URL}/workspaces`,
      label: 'Workspaces',
      icon: 'domain',
      capability: 'settings:access',
      adminOnly: true,
    },
    {
      path: `${CONSOLE_BASE_URL}/settings`,
      labelKey: 'shell.nav.settings',
      icon: 'settings',
      capability: 'settings:access',
    },
  ];

  protected readonly navItems = computed<readonly NavItem[]>(() =>
    this.allNavItems.filter(
      (item) =>
        this.access.can(item.capability) &&
        (!item.adminOnly || this.access.role() === 'ADMIN'),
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

  /**
   * The lazily loaded `AuthIdleLockScheduler` (structural type keeps the
   * shell's lazy dependency on `@console/feature-auth`).
   */
  private idleScheduler: {
    start(): void;
    lockNow(): Promise<void>;
  } | null = null;

  private lockCurrentSession(): void {
    // Phase 00-first: an ACTIVE Phase 00 session locks through the
    // boundary `lockSession` path (the overlay then owns the terminal);
    // only the preserved legacy console uses the legacy reauthentication.
    if (this.sessionStore.session()?.status === 'ACTIVE') {
      void this.idleScheduler?.lockNow();
      return;
    }
    if (this.sessionStore.session()) return;
    if (this.auth.requiresReauthentication()) return;
    this.sessionReturnRoute.remember(this.router.url);
    this.auth.requireReauthentication();
    void this.router.navigateByUrl('/signin:lock');
  }

  private async mountLockOverlay(): Promise<void> {
    const {
      AuthIdleLockScheduler,
      DeniedOutcomePanel,
      LockOverlayPage,
      SessionExpiredPanel,
      UnavailableServicePanel,
    } = await import('@console/feature-auth');
    this.idleScheduler = this.injector.get(AuthIdleLockScheduler);
    this.idleScheduler.start();
    this.lockOverlayComponent.set(LockOverlayPage);
    this.sessionExpiredComponent.set(SessionExpiredPanel);
    this.deniedOutcomeComponent.set(DeniedOutcomePanel);
    this.unavailableServiceComponent.set(UnavailableServicePanel);
  }
}
