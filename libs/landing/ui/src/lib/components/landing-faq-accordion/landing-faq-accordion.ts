import {
  ChangeDetectionStrategy,
  Component,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingFaq } from '@lib/landing-data-access';
import { LandingRevealDirective } from '../../directives/landing-reveal.directive';

/**
 * Semantic FAQ accordion matching `getspot.live` (`h3 > button[aria-expanded]`
 * + smooth CSS grid-row expansion, inline underlined links, and multi-toggle).
 */
@Component({
  selector: 'pos-landing-faq-accordion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LandingRevealDirective],
  templateUrl: './landing-faq-accordion.html',
  styleUrl: './landing-faq-accordion.css',
})
export class LandingFaqAccordion {
  readonly faq = input.required<LandingFaq>();

  protected readonly openIds = linkedSignal<ReadonlySet<string>>(() => {
    const defaults = this.faq()
      .items.filter((item) => item.defaultOpen)
      .map((item) => item.id);
    if (defaults.length > 0) {
      return new Set(defaults);
    }
    const first = this.faq().items[0];
    return first ? new Set([first.id]) : new Set();
  });

  protected isOpen(id: string): boolean {
    return this.openIds().has(id);
  }

  protected toggle(id: string): void {
    const next = new Set(this.openIds());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.openIds.set(next);
  }
}
