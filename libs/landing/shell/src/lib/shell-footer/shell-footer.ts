import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FooterContent } from '@landing/domain';
import { Locale } from '@shared/domain';

/**
 * Two-row editorial footer modeled after `getspot.live`:
 * copyright + animated-underline links on top, tracked language selector below.
 */
@Component({
  selector: 'pos-landing-shell-footer',
  templateUrl: './shell-footer.html',
  imports: [RouterLink],
})
export class ShellFooter {
  readonly footerContent = input.required<FooterContent>();
  readonly locale = input.required<Locale>();
  readonly localeChange = output<Locale>();
  protected selectLocale(code: Locale): void {
    this.localeChange.emit(code);
  }
}
