import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingJournalPost } from '@lib/landing-data-access';

/**
 * High-saturation editorial journal card with bespoke 620:388 top artwork,
 * category/read-time metadata, balanced heading, and sliding arrow indicator.
 */
@Component({
  selector: 'pos-landing-journal-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './landing-journal-card.html',
  host: {
    class: 'block h-full',
  },
})
export class LandingJournalCard {
  readonly post = input.required<LandingJournalPost>();
}
