import { Directive, booleanAttribute, input } from '@angular/core';

export type PosCyberSurfaceVariant = 'panel' | 'card' | 'raised';

function coerceSurfaceVariant(
  value: PosCyberSurfaceVariant | '',
): PosCyberSurfaceVariant {
  return value === '' ? 'card' : value;
}

/**
 * Applies density-aware cyberpunk surface styling (background, border,
 * padding, corner radius) and optional HUD corner brackets.
 */
@Directive({
  selector: '[posCyberSurface]',
  host: {
    class: 'pos-cyber-surface',
    '[attr.data-surface]': 'posCyberSurface()',
    '[class.pos-corner-bracket]': 'posBrackets()',
  },
})
export class PosCyberSurfaceDirective {
  readonly posCyberSurface = input<
    PosCyberSurfaceVariant,
    PosCyberSurfaceVariant | ''
  >('card', { transform: coerceSurfaceVariant });
  readonly posBrackets = input(false, { transform: booleanAttribute });
}
