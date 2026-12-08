import { booleanAttribute, Directive, input } from '@angular/core';

@Directive({
  selector: '[posGlassView]',
  host: {
    '[attr.data-pos-glass-view]': 'posGlassView() ? "true" : null',
  },
})
export class PosGlassViewDirective {
  readonly posGlassView = input(false, { transform: booleanAttribute });
}
