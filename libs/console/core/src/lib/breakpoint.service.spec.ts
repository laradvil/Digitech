import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { BreakpointService } from './breakpoint.service';

describe('BreakpointService', () => {
  it('exposes mobile-first responsive signals', () => {
    const state = new BehaviorSubject({ matches: false });
    TestBed.configureTestingModule({
      providers: [
        BreakpointService,
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () => state,
            isMatched: () => false,
          },
        },
      ],
    });

    const service = TestBed.inject(BreakpointService);
    expect(service.isMobile()).toBe(true);
    expect(service.isTablet()).toBe(false);
    expect(service.isDesktop()).toBe(false);
  });
});
