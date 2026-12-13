import { Component, computed, inject, input } from '@angular/core';
import { LpContentStore } from '@lp/data-access';
import { ARTICLES } from '@lp/domain';
import { ObjectUtil } from '@shared/utils';

import { LpEditorialJournal } from './journal-article/journal';
import { LpEditorialJournalArticle } from './journal-article/journal-article';
import { editorialPageTranslations } from './page-translation';
import { LpEditorialPrivacy } from './privacy';
import { LpEditorialSupport } from './support';
import { LpEditorialUseCaseDetail } from './use-case/use-case-detail';
import { LpEditorialUseCases } from './use-case/use-cases';

export type LpPageKind =
  | 'use-cases'
  | 'use-case-detail'
  | 'journal'
  | 'journal-article'
  | 'support'
  | 'privacy';

@Component({
  selector: 'lp-editorial-page',
  imports: [
    LpEditorialJournal,
    LpEditorialJournalArticle,
    LpEditorialUseCaseDetail,
    LpEditorialUseCases,
    LpEditorialSupport,
    LpEditorialPrivacy,
  ],
  template: `
    @let transcript = translations();
    @let locale = store.locale();
    @let items = store.useCases().items;
    @switch (displayKind()) {
      @case ('use-case-detail') {
        <lp-editorial-use-case-detail
          [items]="items"
          [locale]="locale"
          [slug]="slug()"
        />
      }
      @case ('use-cases') {
        <lp-editorial-use-cases [items]="items" [locale]="locale" />
      }
      @case ('journal') {
        <lp-editorial-journal
          [locale]="locale"
          [posts]="store.journal().posts"
        />
      }
      @case ('journal-article') {
        <lp-editorial-journal-article [locale]="locale" [article]="article()" />
      }
      @case ('support') {
        <lp-editorial-support
          [locale]="locale"
          [issues]="transcript.supportIssues"
          [supportSteps]="transcript.supportSteps"
        />
      }
      @case ('privacy') {
        <lp-editorial-privacy
          [locale]="locale"
          [items]="transcript.privacySection"
        />
      }
    }
  `,
})
export class LpEditorialPage {
  readonly store = inject(LpContentStore);
  readonly slug = input<string>('');
  readonly displayKind = input.required<LpPageKind>();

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
