import { Directive, booleanAttribute, input } from '@angular/core';

function coerceInteractive(value: unknown): boolean {
  return value === '' || booleanAttribute(value);
}

/**
 * Standardizes Steam Big Picture focus/hover/active lift, press scale, and
 * selected accent ring/glow across interactive cards.
 */
@Directive({
  selector: '[posInteractiveCard]',
  host: {
    '[class.pos-interactive-card]': 'posInteractiveCard()',
    '[class.is-selected]': 'selected()',
  },
})
export class PosInteractiveCardDirective {
  readonly posInteractiveCard = input<boolean, unknown>(true, {
    transform: coerceInteractive,
  });
  readonly selected = input(false, { transform: booleanAttribute });
}
