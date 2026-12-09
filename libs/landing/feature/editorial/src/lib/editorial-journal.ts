import { Component, input } from '@angular/core';
import { LandingJournalPost, LandingLocale } from '@lib/landing-domain';
import { LandingJournalCard } from '@lib/landing-ui';

@Component({
  selector: 'pos-editorial-journal',
  imports: [LandingJournalCard],
  template: `
    @let isId = locale() === 'id';
    <section
      class="mx-auto max-w-[1240px] px-6 pt-36 pb-24 md:px-12 md:pt-44 md:pb-36"
    >
      <p
        class="type-landing-ui text-landing-friends mb-5 tracking-[0.18em] uppercase"
      >
        {{ isId ? 'Jurnal' : 'Journal' }}
      </p>
      <h1 class="type-landing-headline max-w-[18ch] text-white">
        {{
          isId
            ? 'Catatan untuk operasional toko yang lebih baik'
            : 'Notes for better live floors'
        }}
      </h1>
      <div class="mt-12 grid gap-5 md:grid-cols-3 md:gap-7">
        @for (post of posts(); track post.slug) {
          <pos-landing-journal-card [post]="post" />
        }
      </div>
    </section>
  `,
})
export class EditorialJournal {
  readonly locale = input.required<LandingLocale>();
  readonly posts = input.required<LandingJournalPost[]>();
}
