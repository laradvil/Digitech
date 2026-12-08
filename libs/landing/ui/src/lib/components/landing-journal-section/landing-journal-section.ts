import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingJournal } from '@lib/landing-data-access';
import { LandingRevealDirective } from '../../directives/landing-reveal.directive';
import { LandingJournalCard } from '../landing-journal-card/landing-journal-card';
import { LandingMarqueeEyebrow } from '../landing-marquee-eyebrow/landing-marquee-eyebrow';

/**
 * Editorial `#journal` section pairing a Kaya marquee eyebrow and masked
 * headline with a horizontal snap-carousel on mobile and 3-column desktop grid.
 */
@Component({
  selector: 'pos-landing-journal-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    LandingMarqueeEyebrow,
    LandingJournalCard,
    LandingRevealDirective,
  ],
  templateUrl: './landing-journal-section.html',
})
export class LandingJournalSection {
  readonly journal = input.required<LandingJournal>();
}
