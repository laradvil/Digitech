import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  it('applies density and custom accent changes in memory', () => {
    TestBed.configureTestingModule({ providers: [ThemeService] });
    const service = TestBed.inject(ThemeService);

    service.setDensity('compact');
    service.setCustomAccent('primary', {
      light: '#123456',
      dark: '#abcdef',
    });
    TestBed.tick();

    expect(service.density()).toBe('compact');
    expect(service.customAccents().primary).toEqual({
      light: '#123456',
      dark: '#abcdef',
    });
    expect(document.documentElement.dataset['density']).toBe('compact');
  });
});
