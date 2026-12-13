import { Component, inject } from '@angular/core';
import { LpContentStore } from '@lp/data-access';
import { UiBuddyCursorTrigger, UiBuddyCursorZone } from '@lp/ui-buddy-cursor';
import { UiFaqAccordion, UiReveal } from '@lp/ui-common';
import { UiSmoothScroll } from '@lp/ui-scroll';
import { PosCascadeItemDirective } from '@shared/ui-common';
import { ScrollRulerChapterDirective } from '@shared/ui-scrollbar';

import { LpFinalCtaSection } from './final-cta-section/final-cta-section';
import { LpHero } from './hero/hero';
import { LpHeroStoryStage } from './hero/hero-story-stage';
import { LpHighlightsSection } from './highlights-section/highlights-section';
import { LpHowItWorksCard } from './how-it-works-card/how-it-works-card';
import { LpJournalSection } from './journal-section/journal-section';
import { LpPossibilitiesSection } from './possibilities-section/possibilities-section';

@Component({
  selector: 'lp-home',
  templateUrl: './home.html',
  imports: [
    UiFaqAccordion,
    LpFinalCtaSection,
    LpHero,
    LpHeroStoryStage,
    LpHighlightsSection,
    LpHowItWorksCard,
    LpJournalSection,
    LpPossibilitiesSection,
    UiReveal,
    UiBuddyCursorTrigger,
    UiBuddyCursorZone,
    PosCascadeItemDirective,
    ScrollRulerChapterDirective,
  ],
})
export class LpHome {
  protected readonly store = inject(LpContentStore);
  protected readonly smoothScroll = inject(UiSmoothScroll);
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
