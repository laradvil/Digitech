import {
  ApplicationRef,
  DOCUMENT,
  effect,
  inject,
  Service,
  signal,
} from '@angular/core';
import type {
  ActivatedRouteSnapshot,
  ViewTransitionInfo,
} from '@angular/router';

export type RouteTransitionPreset = 'cyber-slide' | 'matrix-fade' | 'holo-zoom';

export const ROUTE_TRANSITION_PRESETS: readonly RouteTransitionPreset[] = [
  'cyber-slide',
  'matrix-fade',
  'holo-zoom',
];

export interface RouteTransitionConfig {
  readonly enabled: boolean;
  readonly preset: RouteTransitionPreset;
  readonly durationMs: number;
}

export const DEFAULT_ROUTE_TRANSITION_CONFIG: RouteTransitionConfig = {
  enabled: true,
  preset: 'cyber-slide',
  durationMs: 360,
};

type Direction = 'forward' | 'back' | 'none';

/**
 * Owns route + in-page view transitions.
 *
 * - Router navigations are animated through `withViewTransitions({ onViewTransitionCreated })`,
 *   which calls {@link handleRouterTransition}.
 * - In-page UI changes (e.g. grid <-> list) go through {@link run}.
 *
 * Only the element carrying `view-transition-name: pos-route` animates; the toolbar has its own
 * static name, so persistent chrome never moves. Visuals live in `styles/route-transitions.css`
 * and are driven by attributes this service writes on <html>.
 */
@Service()
export class RouteTransitionService {
  private readonly doc = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);

  readonly #config = signal<RouteTransitionConfig>({
    ...DEFAULT_ROUTE_TRANSITION_CONFIG,
  });
  readonly config = this.#config.asReadonly();

  constructor() {
    effect(() => {
      const { enabled, preset, durationMs } = this.#config();
      const root = this.doc.documentElement;
      root.dataset['rtEnabled'] = String(enabled);
      root.dataset['rtPreset'] = preset;
      root.style.setProperty('--rt-duration', `${durationMs}ms`);
    });
  }

  getAvailablePresets(): RouteTransitionPreset[] {
    return [...ROUTE_TRANSITION_PRESETS];
  }

  switchPreset(preset: RouteTransitionPreset): void {
    this.#config.update((c) => ({ ...c, preset }));
  }

  toggleEnabled(): boolean {
    const enabled = !this.config().enabled;
    this.#config.update((c) => ({ ...c, enabled }));
    return enabled;
  }

  setEnabled(enabled: boolean): void {
    this.#config.update((config) => ({ ...config, enabled }));
  }

  cyclePreset(): RouteTransitionPreset {
    const current = this.config().preset;
    const presets = this.getAvailablePresets();
    const next = presets[(presets.indexOf(current) + 1) % presets.length];
    this.switchPreset(next);
    return next;
  }

  /** Wired into `withViewTransitions({ onViewTransitionCreated })`. */
  handleRouterTransition({ transition, from, to }: ViewTransitionInfo): void {
    if (!this.canAnimate()) {
      transition.skipTransition();
      return;
    }
    this.withDirection(this.resolveDirection(from, to), transition);
  }

  /** Animates a synchronous in-page state change inside the scoped route outlet. */
  run(mutate: () => void): void {
    if (
      !this.canAnimate() ||
      typeof this.doc.startViewTransition !== 'function'
    ) {
      mutate();
      return;
    }

    const transition = this.doc.startViewTransition(() => {
      mutate();
      // Signals schedule rendering asynchronously; flush now so the browser captures the new DOM.
      this.appRef.tick();
    });
    this.withDirection('none', transition);
  }

  // ---- Internals ---------------------------------------------------------
  private canAnimate(): boolean {
    if (!this.config().enabled) return false;
    return !this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
      .matches;
  }

  private withDirection(
    direction: Direction,
    transition: ViewTransition,
  ): void {
    const root = this.doc.documentElement;
    root.dataset['rtDirection'] = direction;

    // Skipped / interrupted transitions reject these promises; swallow to avoid
    // "Uncaught (in promise) AbortError: Transition was skipped" in the console.
    transition.ready.catch(() => undefined);
    transition.updateCallbackDone.catch(() => undefined);
    transition.finished
      .catch(() => undefined)
      .finally(() => {
        // Only clear if a newer transition hasn't taken over.
        if (root.dataset['rtDirection'] === direction)
          delete root.dataset['rtDirection'];
      });
  }

  private resolveDirection(
    from: ActivatedRouteSnapshot,
    to: ActivatedRouteSnapshot,
  ): Direction {
    const fromOrder = this.orderOf(from);
    const toOrder = this.orderOf(to);
    if (
      fromOrder === undefined ||
      toOrder === undefined ||
      fromOrder === toOrder
    )
      return 'forward';
    return toOrder > fromOrder ? 'forward' : 'back';
  }

  private orderOf(snapshot: ActivatedRouteSnapshot): number | undefined {
    let leaf = snapshot;
    while (leaf.firstChild) leaf = leaf.firstChild;
    const order = leaf.data['transition-order'];
    return typeof order === 'number' ? order : undefined;
  }
}
