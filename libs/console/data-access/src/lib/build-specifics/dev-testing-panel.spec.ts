import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { DEV_TESTING_PANEL_REGISTRATION } from './dev-testing-panel';

describe('dev testing panel registration (production default)', () => {
  it('is disabled and loads nothing when no dev provider registers it', async () => {
    const value = TestBed.inject(DEV_TESTING_PANEL_REGISTRATION);
    expect(value.enabled).toBe(false);
    await expect(value.load()).resolves.toBeNull();
  });
});
