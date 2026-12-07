import { DOCUMENT, registerLocaleData } from '@angular/common';
import localeEn from '@angular/common/locales/en';
import localeId from '@angular/common/locales/id';
import { Service, computed, inject, signal } from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { TranslocoService } from '@jsverse/transloco';

import {
  AppCurrencyCode,
  formatPosCurrency,
  formatPosDate,
  formatPosNumber,
} from './formatters';

export type AppLanguage = 'en' | 'id';
export type AppLocale = 'en-US' | 'id-ID';
export type AppDirection = 'ltr' | 'rtl';

const directionByLocale: Record<AppLocale, AppDirection> = {
  'en-US': 'ltr',
  'id-ID': 'ltr',
};

registerLocaleData(localeEn, 'en-US');
registerLocaleData(localeId, 'id-ID');

export function getInitialLanguage(): AppLanguage {
  return 'en';
}

export function getInitialCurrency(): AppCurrencyCode {
  return 'IDR';
}

@Service()
export class LocalizationService {
  private readonly document = inject(DOCUMENT);
  private readonly dateAdapter = inject(DateAdapter);
  private readonly transloco = inject(TranslocoService);

  readonly language = this.transloco.activeLang;
  readonly locale = computed<AppLocale>(() =>
    this.language() === 'id' ? 'id-ID' : 'en-US',
  );
  readonly direction = computed(() => directionByLocale[this.locale()]);
  readonly currencyCode = signal<AppCurrencyCode>(getInitialCurrency());
  readonly catalogRevision = signal(0);

  setLanguage(language: AppLanguage): void {
    this.transloco.setActiveLang(language);
    this.applyLocale(language);
  }

  setCurrencyCode(currency: AppCurrencyCode): void {
    this.currencyCode.set(currency);
  }

  refreshCatalogs(): void {
    this.catalogRevision.update((revision) => revision + 1);
  }

  formatCurrency(
    value: number | string | null | undefined,
    digitsInfo?: string,
    currencyCode = this.currencyCode(),
  ): string | null {
    return formatPosCurrency(value, this.locale(), currencyCode, digitsInfo);
  }

  formatDate(
    value: string | number | Date | null | undefined,
    format = 'mediumDate',
    timezone?: string,
  ): string {
    return formatPosDate(value, format, this.locale(), timezone);
  }

  formatNumber(
    value: number | string | null | undefined,
    digitsInfo?: string,
  ): string | null {
    return formatPosNumber(value, this.locale(), digitsInfo);
  }

  t(key: string, params: Record<string, string | number> = {}): string {
    const language = this.language();
    return this.transloco.translate(key, params, language);
  }

  tPlural(
    key: string,
    count: number,
    params: Record<string, string | number> = {},
  ): string {
    const category = new Intl.PluralRules(this.locale()).select(count);
    return this.t(`${key}.${category}`, {
      ...params,
      count: this.formatNumber(count) ?? count,
    });
  }

  constructor() {
    const language = getInitialLanguage();
    this.transloco.setActiveLang(language);
    this.applyLocale(language);
  }

  private applyLocale(language: AppLanguage): void {
    const locale = language === 'id' ? 'id-ID' : 'en-US';
    this.document.documentElement.lang = locale;
    this.document.documentElement.dir = this.direction();
    this.dateAdapter.setLocale(locale);
  }
}
