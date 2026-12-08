import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LandingEditorialPage } from '@lib/landing-ui';

@Component({
  selector: 'pos-landing-use-cases-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LandingEditorialPage],
  template: `@if (slug(); as currentSlug) {
    <pos-landing-editorial-page page="use-case-detail" [slug]="currentSlug" />
  } @else {
    <pos-landing-editorial-page page="use-cases" />
  }`,
})
export class LandingUseCasesPage {
  readonly slug = input('');
}
