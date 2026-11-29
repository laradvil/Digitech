import { CurrencyPipe } from '@angular/common';
import { Pipe, PipeTransform, inject } from '@angular/core';

import { LocalizationService } from '../localization.service';

@Pipe({
  name: 'posCurrency',
  pure: false, // required so it reacts when the signal changes
})
/**
 * TODO:
 * Connect this with NgxPipe config
*/
export class PosCurrencyPipe implements PipeTransform {
  private i18n = inject(LocalizationService);
  private currencyPipe = new CurrencyPipe('en-US'); // idk, leave en-US as default;

  /**
   * @param value - number price
   * @param digitsInfo - fraction digits - uses the locale's default fraction digits (e.g., 2 decimals)
   * @returns value in string | null
   */
  transform(
    value: number | string | null | undefined,
    digitsInfo?: string,
  ): string | null {
    const currentLocale = this.i18n.locale(); // e.g., 'id-ID' or 'en-US'
    const currencyCode = currentLocale === 'id-ID' ? 'IDR' : 'USD';
    return this.currencyPipe.transform(
      value,
      currencyCode,
      'symbol',
      digitsInfo,
      currentLocale,
    );
  }
}
