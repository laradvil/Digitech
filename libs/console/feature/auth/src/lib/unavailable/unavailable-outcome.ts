import {
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { EmptyState, StatusBadge } from '@shared/ui-common';

/**
 * Shared offline (`SERVICE_UNAVAILABLE`) outcome surface
 * (`FRONTEND-SCREENS.md` §3.9, `FRONTEND-STATE-MACHINE.md` §5.9).
 *
 * Inline, tied to the triggering control: host surfaces render it
 * directly above/next to the submit control whose operation returned
 * `SERVICE_UNAVAILABLE`. It announces the unavailable outcome once
 * without implying success. By default it carries no submitting
 * operation of its own - retry stays on the host control,
 * re-submitting the same operation with the host's stable idempotency
 * key (credential surfaces keep their §3.1 blocked-retry behaviour).
 * For protected operations (§3.11) hosts opt in with `showRetry`: the
 * surface then renders a Retry button emitting `retry`, and the host
 * re-submits the same operation - it never transitions the session
 * locally. A retained
 * session is never cleared, locked, or promoted by this surface; no
 * cached success is implied. Distinct from `RATE_LIMITED` (§3.10),
 * `SESSION_EXPIRED` (§3.7) and `SESSION_REVOKED` (§3.8).
 */
@Component({
  selector: 'pos-console-feature-auth-unavailable-outcome',
  templateUrl: './unavailable-outcome.html',
  providers: [provideTranslocoScope('shell')],
  imports: [EmptyState, MatButtonModule, StatusBadge, TranslocoDirective],
})
export class UnavailableOutcome {
  /** Whether the host surface's current operation is unavailable. */
  readonly visible = input(false);

  /**
   * Protected operations only (§3.11): render the Retry button.
   * Credential surfaces never set this (no button, blocked retry).
   */
  readonly showRetry = input(false);

  /** Disables the Retry button while the host's retry is in flight. */
  readonly retryDisabled = input(false);

  /** Emitted when the user activates Retry; the host re-submits. */
  readonly retry = output<void>();

  private readonly heading =
    viewChild<ElementRef<HTMLElement>>('heading');
  private focusedForAppearance = false;

  constructor() {
    // Move focus to the outcome when it appears (once per appearance),
    // alongside the single polite live-region announcement below.
    // Reading the `heading` viewChild signal subscribes this effect to
    // the heading's availability, so it focuses as soon as the `@if`
    // renders it; the once-per-appearance flag (reset when hidden)
    // keeps later re-runs - e.g. while the user types in the host form,
    // where neither signal changes - from refocusing.
    effect(() => {
      const heading = this.heading()?.nativeElement;
      if (!this.visible()) {
        this.focusedForAppearance = false;
        return;
      }
      if (heading && !this.focusedForAppearance) {
        this.focusedForAppearance = true;
        heading.focus();
      }
    });
  }

  protected emitRetry(): void {
    this.retry.emit();
  }
}
