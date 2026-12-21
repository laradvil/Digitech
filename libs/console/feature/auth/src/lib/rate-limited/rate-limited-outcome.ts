import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  viewChild,
} from '@angular/core';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { StatusBadge } from '@shared/ui-common';

/** Documented fallback when the boundary omits `retryAfterSeconds`. */
export const RATE_LIMITED_FALLBACK_SECONDS = 60;

/**
 * Shared rate-limited cooldown surface (`FRONTEND-SCREENS.md` §3.10,
 * `FRONTEND-STATE-MACHINE.md` §5.10, `POLICY.md` §6).
 *
 * Inline, tied to the triggering control: host surfaces render it where
 * their operation returned `RATE_LIMITED`, passing the presentation-only
 * remaining seconds (hosts start it from the boundary's
 * `retryAfterSeconds`, falling back to `RATE_LIMITED_FALLBACK_SECONDS`
 * when absent, and keep their submit disabled until it elapses - a
 * retry during cooldown never bypasses the boundary). Copy is generic
 * and enumeration-safe, driven only by the typed code. The outcome is
 * announced once on appearance (the ticking countdown badge is
 * `aria-hidden`, so per-second updates are not announced) and focus
 * moves to the outcome once per appearance without refocusing while
 * the user types in the host form. Distinct from `SERVICE_UNAVAILABLE`
 * (§3.9), `SESSION_EXPIRED` (§3.7) and `SESSION_REVOKED` (§3.8).
 */
@Component({
  selector: 'pos-console-feature-auth-rate-limited-outcome',
  templateUrl: './rate-limited-outcome.html',
  providers: [provideTranslocoScope('shell')],
  imports: [StatusBadge, TranslocoDirective],
})
export class RateLimitedOutcome {
  /** Remaining cooldown seconds, or `null` when no cooldown is active. */
  readonly seconds = input<number | null>(null);

  protected readonly remainingSeconds = computed(() => this.seconds() ?? 0);

  private readonly heading =
    viewChild<ElementRef<HTMLElement>>('heading');
  private focusedForAppearance = false;

  constructor() {
    // Same availability-tracking pattern as the unavailable outcome:
    // focus once per appearance when the heading exists, reset when
    // the cooldown ends; neither signal changes while typing, so the
    // host form is never refocused mid-entry.
    effect(() => {
      const heading = this.heading()?.nativeElement;
      if (this.seconds() === null) {
        this.focusedForAppearance = false;
        return;
      }
      if (heading && !this.focusedForAppearance) {
        this.focusedForAppearance = true;
        heading.focus();
      }
    });
  }
}
