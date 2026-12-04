import { Pipe, PipeTransform, inject } from '@angular/core';

import { AppCurrencyCode, formatPosCurrency } from '../formatters';
import { LocalizationService } from '../localization.service';

/**
 * Formats monetary amounts using the active locale and store currency
 * (decoupled from language switching).
 */
@Pipe({
  name: 'posCurrency',
  pure: false, // required so it reacts when locale() or currencyCode() signals change
})
export class PosCurrencyPipe implements PipeTransform {
  private readonly i18n = inject(LocalizationService);

  transform(
    value: number | string | null | undefined,
    digitsInfo?: string,
    currencyCode?: AppCurrencyCode,
  ): string | null {
    return formatPosCurrency(
      value,
      this.i18n.locale(),
      currencyCode ?? this.i18n.currencyCode(),
      digitsInfo,
    );
  }
}
