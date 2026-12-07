import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SmoothScrollPreferenceService } from './smooth-scroll-preference.service';

describe('SmoothScrollPreferenceService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('defaults to enabled and persists changes', () => {
    TestBed.configureTestingModule({
      providers: [SmoothScrollPreferenceService],
    });
    const preference = TestBed.inject(SmoothScrollPreferenceService);

    expect(preference.enabled()).toBe(true);

    preference.setEnabled(false);
    TestBed.tick();

    expect(preference.enabled()).toBe(false);
    expect(localStorage.getItem('console.uiux.smoothScroll')).toBe('false');
  });

  it('restores a saved disabled preference', () => {
    localStorage.setItem('console.uiux.smoothScroll', 'false');
    TestBed.configureTestingModule({
      providers: [SmoothScrollPreferenceService],
    });

    expect(TestBed.inject(SmoothScrollPreferenceService).enabled()).toBe(false);
  });
});
