import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LandingEditorialPage } from '@lib/landing-ui';

@Component({
  selector: 'pos-landing-journal-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LandingEditorialPage],
  template: `<pos-landing-editorial-page [page]="slug() ? 'journal-article' : 'journal'" [slug]="slug()" />`,
})
export class LandingJournalPage {
  readonly slug = input('');
}
