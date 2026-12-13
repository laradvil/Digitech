import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Journal } from '@lp/domain';
import { UiJournalCard } from '@lp/ui-cards';
import { UiReveal } from '@lp/ui-common';

import { LpMarqueeEyebrow } from '../marquee-eyebrow';

/**
 * Editorial `#journal` section pairing a Kaya marquee eyebrow and masked
 * headline with a horizontal snap-carousel on mobile and 3-column desktop grid.
 */
@Component({
  selector: 'lp-journal-section',
  imports: [RouterLink, LpMarqueeEyebrow, UiJournalCard, UiReveal],
  template: `
    <div class="w-full py-12 md:py-24">
      <lp-marquee-eyebrow [text]="journal().eyebrow" accentHex="#38BDF8" />
      <div
        class="mx-auto mt-8 max-w-[1280px] overflow-hidden px-6 text-center md:mt-12 md:px-12"
      >
        <h2 uiReveal class="type-landing-headline text-balance text-white">
          {{ journal().title }}
        </h2>
      </div>
      <!-- Clipped outer track so mobile horizontal snap never overflows page width -->
      <div
        class="mx-auto mt-10 max-w-[1280px] overflow-x-hidden px-6 md:mt-14 md:px-12"
      >
        <div
          class="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:pb-0"
        >
          @for (post of journal().posts; track post.slug; let i = $index) {
            <div
              uiReveal
              [uiRevealDelay]="i * 90"
              class="w-[82%] shrink-0 snap-start md:w-auto md:shrink"
            >
              <ui-journal-card [post]="post" />
            </div>
          }
        </div>
      </div>
      <div class="mt-10 px-6 text-center md:mt-14">
        <a
          [routerLink]="journal().readAllHref"
          class="inline-flex items-center gap-2 border-b border-white/40 pb-1 text-base font-medium text-white transition-colors hover:border-white hover:text-white/85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span>{{ journal().readAllLabel }}</span>
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </div>
  `,
})
export class LpJournalSection {
  readonly journal = input.required<Journal>();
}
