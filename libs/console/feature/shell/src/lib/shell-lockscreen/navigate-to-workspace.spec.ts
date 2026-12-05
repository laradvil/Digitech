import { describe, expect, it, vi } from 'vitest';

import { navigateToWorkspace } from './navigate-to-workspace';

describe('navigateToWorkspace', () => {
  it('accepts the active workspace without repeating same-URL navigation', async () => {
    const router = {
      isActive: vi.fn(() => true),
      navigateByUrl: vi.fn(async () => false),
    };

    await expect(
      navigateToWorkspace(router, '/terminal/products'),
    ).resolves.toBeUndefined();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('reports cancellation when a different workspace cannot be opened', async () => {
    const router = {
      isActive: vi.fn(() => false),
      navigateByUrl: vi.fn(async () => false),
    };

    await expect(
      navigateToWorkspace(router, '/terminal/orders'),
    ).rejects.toThrow('Navigation to the user workspace was cancelled.');
  });
});
