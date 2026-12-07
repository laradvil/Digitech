import { TestBed } from '@angular/core/testing';
import { ImageUploadInput } from '@lib/shared-domain';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { ImageTagRepo } from '../../repos/image-tag.repo';
import { ImagePresetRepo } from '../../repos/image.repo';
import { ProductRepo } from '../../repos/product.repo';
import { MOCK_DB } from '../database';

const imageInput: ImageUploadInput = {
  fileName: 'cropped.webp',
  contentType: 'image/webp',
  dataUrl: 'data:image/webp;base64,Y3JvcHBlZA==',
  sizeBytes: 7,
  width: 512,
  height: 512,
};

describe('MockImageStorageRepo', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('stores, resolves, and removes uploaded image data', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);

    const asset = await repo.upload(imageInput);
    expect(asset.imagePath).toMatch(/^mock\/images\//);
    expect(await repo.resolve(asset.imagePath)).toBe(imageInput.dataUrl);

    await repo.remove(asset.imagePath);
    await expect(repo.resolve(asset.imagePath)).rejects.toThrow('not found');
  });

  it('keeps storage paths independent of tags and resolves tagged presets', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const tag = await TestBed.inject(ImageTagRepo).create({
      name: 'Seasonal',
    });
    const repo = TestBed.inject(ImageStorageRepo);
    const asset = await repo.upload(imageInput);

    expect(asset.imagePath).toMatch(/^mock\/images\/[0-9a-f-]+$/i);
    expect(await repo.resolve(asset.imagePath)).toBe(imageInput.dataUrl);

    const preset = await TestBed.inject(ImagePresetRepo).create({
      label: imageInput.fileName,
      imagePath: asset.imagePath,
      tagIds: [tag.id],
      url: '',
    });
    expect(preset.url).toBe(imageInput.dataUrl);
    expect(preset.tagIds).toEqual([tag.id]);
  });

  it('rejects upload attempts from a cashier', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-cashier-1',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);

    await expect(repo.upload(imageInput)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('allows cashiers to resolve images without granting image management', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-cashier-1',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);
    const imageId = '00000000-0000-4000-8000-000000000001';
    const imagePath = `mock/images/${imageId}`;
    localStorage.setItem(`posisu.mock-image.${imageId}`, imageInput.dataUrl);

    await expect(repo.resolve(imagePath)).resolves.toBe(imageInput.dataUrl);
    await expect(repo.remove(imagePath)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('resolves product images for cashiers in orderable-product reads', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-cashier-1',
        }),
      ],
    });
    const imageId = '00000000-0000-4000-8000-000000000002';
    const imagePath = `mock/images/${imageId}`;
    localStorage.setItem(`posisu.mock-image.${imageId}`, imageInput.dataUrl);

    const product = TestBed.inject(MOCK_DB).products.find(
      (item) => item.isActive,
    )!;
    product.imagePath = imagePath;
    product.imageUrl = '';

    const products =
      await TestBed.inject(ProductRepo).listOrderableProducts('');

    expect(products.find((item) => item.id === product.id)?.imageUrl).toBe(
      imageInput.dataUrl,
    );
  });

  it('rejects image data whose decoded size differs from its metadata', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);

    await expect(repo.upload({ ...imageInput, sizeBytes: 8 })).rejects.toThrow(
      'Validation failed',
    );
  });

  it('reports staged upload progress', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 30,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);
    const progress: number[] = [];

    await repo.upload(imageInput, {
      onProgress: (event) => progress.push(event.progress),
    });

    expect(progress).toEqual([0, 35, 70, 100]);
  });

  it('cancels an in-progress upload', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 500,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const repo = TestBed.inject(ImageStorageRepo);
    const controller = new AbortController();
    const upload = repo.upload(imageInput, { signal: controller.signal });

    controller.abort();

    await expect(upload).rejects.toMatchObject({ name: 'AbortError' });
  });
});
