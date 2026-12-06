import { TestBed } from '@angular/core/testing';
import { DEFAULT_IMAGE_TAG_COLOR } from '@lib/shared-domain';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { ImageTagRepo } from '../../repos/image-tag.repo';
import { ImagePresetRepo } from '../../repos/image.repo';
import { MockDatabase } from '../database';
import { loadSeed } from '../seeds';

describe('MockImageTagRepo', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('creates trimmed tags and lists them in stable name order', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageTagRepo);

    const seasonal = await repo.create({
      name: '  Seasonal  ',
      color: '#F43F5E',
    });
    const drinks = await repo.create({ name: 'Drinks' });

    expect(seasonal.name).toBe('Seasonal');
    expect(seasonal.color).toBe('#F43F5E');
    expect(drinks.color).toBe(DEFAULT_IMAGE_TAG_COLOR);
    expect(await repo.list()).toEqual([drinks, seasonal]);
  });

  it('updates tag colors and validates color values and tag IDs', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageTagRepo);
    const tag = await repo.create({ name: 'Seasonal' });

    await expect(
      repo.updateColor(tag.id, { color: '#A855F7' }),
    ).resolves.toMatchObject({ ...tag, color: '#A855F7' });
    await expect(repo.updateColor(tag.id, { color: 'violet' })).rejects.toThrow(
      'Validation failed',
    );
    await expect(
      repo.updateColor('missing-tag', { color: '#A855F7' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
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
    const repo = TestBed.inject(ImageTagRepo);
    await repo.create({ name: 'Seasonal' });

    await expect(repo.create({ name: ' seasonal ' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });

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
      TestBed.inject(ImageTagRepo).create({ name: 'Cashier tag' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      TestBed.inject(ImageTagRepo).updateColor('image-tag-1001', {
        color: '#A855F7',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('assigns and removes tags on existing image presets', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const tag = await TestBed.inject(ImageTagRepo).create({ name: 'Seasonal' });
    const image = await TestBed.inject(ImagePresetRepo).create({
      label: 'Coffee',
      url: 'https://images.example.test/coffee.webp',
    });

    const tagged = await TestBed.inject(ImagePresetRepo).updateTags(image.id, {
      tagIds: [tag.id],
    });
    expect(tagged.tagIds).toEqual([tag.id]);

    const untagged = await TestBed.inject(ImagePresetRepo).updateTags(
      image.id,
      {
        tagIds: [],
      },
    );
    expect(untagged.tagIds).toEqual([]);
    await expect(
      TestBed.inject(ImagePresetRepo).updateTags(image.id, {
        tagIds: ['missing-tag'],
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      TestBed.inject(ImagePresetRepo).updateTags(image.id, {
        tagIds: [tag.id, tag.id],
      }),
    ).rejects.toThrow('Validation failed');
  });

  it('persists tags and their image assignments in the mock database', async () => {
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
    const tagRepo = TestBed.inject(ImageTagRepo);
    const tag = await tagRepo.create({
      name: 'Seasonal',
      color: '#F43F5E',
    });
    const updatedTag = await tagRepo.updateColor(tag.id, {
      color: '#A855F7',
    });
    const imageRepo = TestBed.inject(ImagePresetRepo);
    const image = await imageRepo.create({
      label: 'Coffee',
      url: 'https://images.example.test/coffee.webp',
      tagIds: [tag.id],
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

    await expect(TestBed.inject(ImageTagRepo).list()).resolves.toEqual([
      updatedTag,
    ]);
    const page = await TestBed.inject(ImagePresetRepo).list({
      search: '',
      pageIndex: 0,
      pageSize: 100,
      sort: 'createdAt',
    });
    expect(page.items.find((item) => item.id === image.id)?.tagIds).toEqual([
      tag.id,
    ]);
  });

  it('migrates persisted folders to tags without changing image paths', () => {
    const seed = loadSeed();
    const legacyFolder = {
      id: 'image-folder-1001',
      name: 'Seasonal',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const legacyImage = {
      ...seed.images[0],
      id: 'legacy-image',
      imagePath: `mock/images/${legacyFolder.id}/abcdef12-3456-7890-abcd-ef1234567890`,
      url: '',
    };
    localStorage.setItem(
      'console.mockDb.v1',
      JSON.stringify({
        seq: 1001,
        data: {
          ...seed,
          images: [legacyImage],
          imageFolders: [legacyFolder],
        },
      }),
    );
    const database = new MockDatabase(seed, { persistDb: true });

    expect(database.imageTags).toEqual([
      { ...legacyFolder, color: DEFAULT_IMAGE_TAG_COLOR },
    ]);
    expect(database.images[0]).toMatchObject({
      imagePath: `mock/images/${legacyFolder.id}/abcdef12-3456-7890-abcd-ef1234567890`,
      tagIds: [legacyFolder.id],
    });
  });
});
