import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinalCta } from '@lp/domain';
import { UiReveal } from '@lp/ui-common';

/**
 * High-impact `#download` final CTA block with oversized Kaya pill button
 * and secondary community/documentation pill.
 */
@Component({
  selector: 'lp-final-cta-section',
  templateUrl: './final-cta-section.html',
  imports: [RouterLink, UiReveal],
})
export class LpFinalCtaSection {
  readonly cta = input.required<FinalCta>();
  readonly navigateAnchor = output<string>();

  protected onAnchorClick(event: Event, href: string): void {
    event.preventDefault();
    this.navigateAnchor.emit(href);
  }
}
