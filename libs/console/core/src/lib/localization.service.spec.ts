import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { TranslocoService } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocalizationService } from './localization.service';

describe('LocalizationService', () => {
  afterEach(() => TestBed.resetTestingModule());

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
    document.documentElement.dir = '';
  });

  it('updates locale-aware formatting and document direction when language changes', () => {
    const activeLang = signal('en');
    const setLocale = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        LocalizationService,
        {
          provide: TranslocoService,
          useValue: {
            activeLang,
            setActiveLang: (language: string) => activeLang.set(language),
            translate: (key: string) => key,
          },
        },
        {
          provide: DateAdapter,
          useValue: { setLocale },
        },
      ],
    });

    const service = TestBed.inject(LocalizationService);
    service.setLanguage('id');

    expect(service.locale()).toBe('id-ID');
    expect(service.formatNumber(1234)).toBe('1.234');
    expect(service.direction()).toBe('ltr');
    expect(document.documentElement.lang).toBe('id-ID');
    expect(document.documentElement.dir).toBe('ltr');
    expect(setLocale).toHaveBeenLastCalledWith('id-ID');
  });

  it('uses the active locale when formatting plural counts', () => {
    const activeLang = signal('en');
    TestBed.configureTestingModule({
      providers: [
        LocalizationService,
        {
          provide: TranslocoService,
          useValue: {
            activeLang,
            setActiveLang: (language: string) => activeLang.set(language),
            translate: (key: string, params: Record<string, string | number>) =>
              `${key}:${params['count']}`,
          },
        },
        {
          provide: DateAdapter,
          useValue: { setLocale: vi.fn() },
        },
      ],
    });

    const service = TestBed.inject(LocalizationService);
    service.setLanguage('id');

    expect(service.tPlural('items', 1234)).toBe('items.other:1.234');
  });
});
