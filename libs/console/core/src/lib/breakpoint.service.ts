import { BreakpointObserver } from '@angular/cdk/layout';
import { computed, inject, Service, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/**
 * Tailwind CSS v4 mobile-first breakpoint thresholds (`min-width`).
 * Matches `tailwindcss/theme.css` (`--breakpoint-sm` .. `--breakpoint-2xl`).
 */
export const TAILWIND_BREAKPOINTS = {
  sm: '(min-width: 40rem)',
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  xl: '(min-width: 80rem)',
  xxl: '(min-width: 96rem)',
} as const;

/**
 * Reactive viewport breakpoint signals aligned 1:1 with Tailwind v4 prefixes.
 *
 * Each signal (`sm`, `md`, `lg`, `xl`, `xxl`) is `true` when the viewport is
 * at or above that threshold, matching mobile-first `sm:`, `md:`, `lg:`, `xl:`,
 * and `2xl:` CSS utilities.
 */
@Service()
export class BreakpointService {
  private readonly observer = inject(BreakpointObserver);

  /** `>= 40rem` (640px) — matches Tailwind `sm:`. */
  readonly sm = this.observeMinWidth(TAILWIND_BREAKPOINTS.sm);

  /** `>= 48rem` (768px) — matches Tailwind `md:`. */
  readonly md = this.observeMinWidth(TAILWIND_BREAKPOINTS.md);

  /** `>= 64rem` (1024px) — matches Tailwind `lg:`. */
  readonly lg = this.observeMinWidth(TAILWIND_BREAKPOINTS.lg);

  /** `>= 80rem` (1280px) — matches Tailwind `xl:`. */
  readonly xl = this.observeMinWidth(TAILWIND_BREAKPOINTS.xl);

  /** `>= 96rem` (1536px) — matches Tailwind `2xl:`. */
  readonly xxl = this.observeMinWidth(TAILWIND_BREAKPOINTS.xxl);

  /** `< 40rem` (< 640px). */
  readonly isMobile = computed(() => !this.sm());

  /** `>= 40rem` and `< 64rem` (640px – 1023px). */
  readonly isTablet = computed(() => this.sm() && !this.lg());

  /** `>= 64rem` (>= 1024px). */
  readonly isDesktop = this.lg;

  private observeMinWidth(query: string): Signal<boolean> {
    return toSignal(
      this.observer.observe(query).pipe(map((state) => state.matches)),
      { initialValue: this.observer.isMatched(query) },
    );
  }
}
