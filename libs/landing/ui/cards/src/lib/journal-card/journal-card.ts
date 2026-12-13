import { Component, input, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JournalPost } from '@lp/domain';

/**
 * High-saturation editorial journal card with bespoke 620:388 top artwork,
 * category/read-time metadata, balanced heading, and sliding arrow indicator.
 */
@Component({
  selector: 'ui-journal-card',
  templateUrl: './journal-card.html',
  host: { class: 'block h-full' },
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink],
})
export class UiJournalCard {
  readonly post = input.required<JournalPost>();
}
