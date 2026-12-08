import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LandingContentStore } from '@lib/landing-data-access';
import {
  LandingFaqAccordion,
  LandingFinalCtaSection,
  LandingHero,
  LandingHeroStoryStage,
  LandingHighlightsSection,
  LandingHowItWorksCard,
  LandingJournalSection,
  LandingPossibilitiesSection,
  LandingRevealDirective,
  LandingSmoothScrollService,
  LandingBuddyTriggerDirective,
  LandingCursorZoneDirective,
} from '@lib/landing-ui';
import { PosCascadeItemDirective } from '@lib/shared-ui';

@Component({
  selector: 'pos-landing-feature-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LandingFaqAccordion,
    LandingFinalCtaSection,
    LandingHero,
    LandingHeroStoryStage,
    LandingHighlightsSection,
    LandingHowItWorksCard,
    LandingJournalSection,
    LandingPossibilitiesSection,
    LandingRevealDirective,
    LandingBuddyTriggerDirective,
    LandingCursorZoneDirective,
    PosCascadeItemDirective,
  ],
  templateUrl: './landing-feature-home.html',
})
export class LandingFeatureHome {
  protected readonly store = inject(LandingContentStore);
  protected readonly smoothScroll = inject(LandingSmoothScrollService);

  protected readonly hero = this.store.hero;
  protected readonly statement = this.store.statement;
  protected readonly howItWorks = this.store.howItWorks;
  protected readonly highlights = this.store.highlights;
  protected readonly useCases = this.store.useCases;
  protected readonly journal = this.store.journal;
  protected readonly faq = this.store.faq;
  protected readonly finalCta = this.store.finalCta;
  protected readonly buddyPersona = {
    name: 'Jane',
    emoji: '👀',
    message: 'Everything stays in sync!',
    color: '#5EEAD4',
  } as const;

  protected onNavigateAnchor(href: string): void {
    const target = href.startsWith('#') ? href : `#${href}`;
    this.smoothScroll.scrollTo(target === '#top' ? 0 : target);
  }
}
