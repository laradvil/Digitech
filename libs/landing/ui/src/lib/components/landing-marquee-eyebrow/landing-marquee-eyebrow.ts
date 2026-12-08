import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const MARQUEE_REPEATS = [0, 1, 2, 3] as const;

/**
 * Full-width uppercase marquee eyebrow paired with an accessible `.sr-only` h2.
 * Falls back to a clean static display eyebrow when `prefers-reduced-motion` is enabled.
 */
@Component({
  selector: 'pos-landing-marquee-eyebrow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-marquee-eyebrow.html',
  styleUrl: './landing-marquee-eyebrow.css',
})
export class LandingMarqueeEyebrow {
  readonly text = input.required<string>();
  readonly accentHex = input<string>('#38BDF8');

  protected readonly repeats = MARQUEE_REPEATS;
}
