import { Component, input } from '@angular/core';
import { ArticleCopy } from '@lp/domain';
import { Locale } from '@shared/domain';

@Component({
  selector: 'lp-editorial-journal-article',
  templateUrl: './journal-article.html',
})
export class LpEditorialJournalArticle {
  readonly article = input<ArticleCopy | undefined>();
  readonly locale = input.required<Locale>();
}
