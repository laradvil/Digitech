import {
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrencySymbol,
} from '@angular/common';

export type AppCurrencyCode = 'IDR' | 'USD';

/**
 * Formats a numeric or string monetary value using Angular's standalone
 * `formatCurrency` and the active application locale.
 */
export function formatPosCurrency(
  value: number | string | null | undefined,
  locale: string,
  currencyCode: AppCurrencyCode = 'IDR',
  digitsInfo?: string,
): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  const symbol = getCurrencySymbol(currencyCode, 'narrow', locale);
  const resolvedDigits =
    digitsInfo ?? (currencyCode === 'IDR' ? '1.0-0' : undefined);

  return formatCurrency(numeric, locale, symbol, currencyCode, resolvedDigits);
}

/**
 * Formats a date/ISO string using Angular's standalone `formatDate` and the
 * active application locale.
 */
export function formatPosDate(
  value: string | number | Date | null | undefined,
  format: string,
  locale: string,
  timezone?: string,
): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  return formatDate(value, format, locale, timezone);
}

/**
 * Formats a number using Angular's standalone `formatNumber` and the active
 * application locale.
 */
export function formatPosNumber(
  value: number | string | null | undefined,
  locale: string,
  digitsInfo?: string,
): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  return formatNumber(numeric, locale, digitsInfo);
}
