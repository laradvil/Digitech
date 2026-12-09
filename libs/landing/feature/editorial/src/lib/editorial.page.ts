import { Component, computed, inject, input } from '@angular/core';
import { ARTICLES, LandingContentStore } from '@lib/landing-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { EditorialJournal } from './editorial-journal';
import { EditorialJournalArticle } from './editorial-journal-article';
import { editorialPageTranslations } from './editorial-page-translation';
import { EditorialPrivacy } from './editorial-privacy';
import { EditorialSupport } from './editorial-support';
import { EditorialUseCaseDetail } from './editorial-use-case-detail';
import { EditorialUseCases } from './editorial-use-cases';

export type LandingPageKind =
  | 'use-cases'
  | 'use-case-detail'
  | 'journal'
  | 'journal-article'
  | 'support'
  | 'privacy';

@Component({
  selector: 'pos-landing-editorial-page',
  imports: [
    EditorialJournal,
    EditorialUseCaseDetail,
    EditorialJournalArticle,
    EditorialUseCases,
    EditorialSupport,
    EditorialPrivacy,
  ],
  template: `
    @let transcript = translations();
    @let locale = store.locale();
    @let items = store.useCases().items;
    @switch (displayKind()) {
      @case ('use-case-detail') {
        <pos-editorial-use-case-detail
          [items]="items"
          [locale]="locale"
          [slug]="slug()"
        />
      }
      @case ('use-cases') {
        <pos-editorial-use-cases [items]="items" [locale]="locale" />
      }
      @case ('journal') {
        <pos-editorial-journal
          [locale]="locale"
          [posts]="store.journal().posts"
        />
      }
      @case ('journal-article') {
        <pos-editorial-journal-article
          [locale]="locale"
          [article]="article()"
        />
      }
      @case ('support') {
        <pos-editorial-support
          [locale]="locale"
          [issues]="transcript.supportIssues"
          [supportSteps]="transcript.supportSteps"
        />
      }
      @case ('privacy') {
        <pos-editorial-privacy
          [locale]="locale"
          [items]="transcript.privacySection"
        />
      }
    }
  `,
})
export class LandingEditorialPage {
  readonly store = inject(LandingContentStore);
  readonly slug = input<string>('');
  readonly displayKind = input.required<LandingPageKind>();

  readonly article = computed(() => {
    const locale = this.store.locale();
    return ObjectUtil.copy(ARTICLES)[locale].find(
      (post) => post.slug === this.slug(),
    );
  });

  readonly translations = computed(() => {
    return editorialPageTranslations[this.store.locale()];
  });
}
