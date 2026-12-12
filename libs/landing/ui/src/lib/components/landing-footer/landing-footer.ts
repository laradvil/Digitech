import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LandingFooter as LandingFooterModel,
  LandingLocale,
} from '@lib/landing-domain';

/**
 * Two-row editorial footer modeled after `getspot.live`:
 * copyright + animated-underline links on top, tracked language selector below.
 */
@Component({
  selector: 'pos-landing-footer',
  templateUrl: './landing-footer.html',
  imports: [RouterLink],
})
export class LandingFooter {
  readonly footer = input.required<LandingFooterModel>();
  readonly locale = input.required<LandingLocale>();
  readonly localeChange = output<LandingLocale>();
  protected selectLocale(code: LandingLocale): void {
    this.localeChange.emit(code);
  }
}
