import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingFinalCta } from '@lib/landing-data-access';
import { LandingRevealDirective } from '../../directives/landing-reveal.directive';

/**
 * High-impact `#download` final CTA block with oversized Kaya pill button
 * and secondary community/documentation pill.
 */
@Component({
  selector: 'pos-landing-final-cta-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LandingRevealDirective],
  templateUrl: './landing-final-cta-section.html',
})
export class LandingFinalCtaSection {
  readonly cta = input.required<LandingFinalCta>();
  readonly navigateAnchor = output<string>();

  protected onAnchorClick(event: Event, href: string): void {
    event.preventDefault();
    this.navigateAnchor.emit(href);
  }
}
