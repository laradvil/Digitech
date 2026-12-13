import { Component, input } from '@angular/core';
import { JournalPost } from '@lp/domain';
import { UiJournalCard } from '@lp/ui-cards';
import { Locale } from '@shared/domain';

@Component({
  selector: 'lp-editorial-journal',
  imports: [UiJournalCard],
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
          <ui-journal-card [post]="post" />
        }
      </div>
    </section>
  `,
})
export class LpEditorialJournal {
  readonly locale = input.required<Locale>();
  readonly posts = input.required<JournalPost[]>();
}
