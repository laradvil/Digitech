import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { ImageFolderRepo } from '../../repos/image-folder.repo';

describe('MockImageFolderRepo', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('creates trimmed folders and lists them in stable name order', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageFolderRepo);

    const seasonal = await repo.create({ name: '  Seasonal menu  ' });
    const drinks = await repo.create({ name: 'Drinks' });

    expect(seasonal.name).toBe('Seasonal menu');
    expect(await repo.list()).toEqual([drinks, seasonal]);
  });

  it('rejects duplicate names regardless of case and unauthorized callers', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageFolderRepo);
    await repo.create({ name: 'Seasonal menu' });

    await expect(
      repo.create({ name: ' seasonal MENU ' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-cashier-1',
        }),
      ],
    });
    await expect(
      TestBed.inject(ImageFolderRepo).create({ name: 'Cashier folder' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('restores folder metadata from the persisted mock database', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          persistDb: true,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const created = await TestBed.inject(ImageFolderRepo).create({
      name: 'Seasonal menu',
    });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          persistDb: true,
          initialUserId: 'u-admin',
        }),
      ],
    });

    await expect(TestBed.inject(ImageFolderRepo).list()).resolves.toEqual([
      created,
    ]);
  });
});
