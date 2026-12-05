import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { routes } from './app.routes';

describe('app routes', () => {
  it('accepts root and unknown-route fallbacks as valid router routes', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    });

    expect(TestBed.inject(Router).config).toEqual(routes);
  });
});
