import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LandingEditorialPage } from '@lib/landing-ui';

@Component({
  selector: 'pos-landing-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LandingEditorialPage],
  template: `<pos-landing-editorial-page page="privacy" />`,
})
export class LandingPrivacyPage {}
