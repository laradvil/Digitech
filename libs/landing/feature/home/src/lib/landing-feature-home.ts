import { Component, inject } from '@angular/core';
import { LandingContentStore } from '@lib/landing-domain';
import {
  LandingBuddyTriggerDirective,
  LandingCursorZoneDirective,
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
} from '@lib/landing-ui';
import { PosCascadeItemDirective } from '@lib/shared-ui-common';
import { ScrollRulerChapterDirective } from '@lib/shared-ui-scrollbar';

@Component({
  selector: 'pos-landing-feature-home',
  templateUrl: './landing-feature-home.html',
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
    ScrollRulerChapterDirective,
  ],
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
    color: '#5EEAD4',
    message: 'Everything stays in sync!',
  } as const;

  protected onNavigateAnchor(href: string): void {
    const target = href.startsWith('#') ? href : `#${href}`;
    this.smoothScroll.scrollTo(target === '#top' ? 0 : target);
  }
}
