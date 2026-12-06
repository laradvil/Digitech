import { TestBed } from '@angular/core/testing';
import { ImageUploadInput } from '@lib/shared-domain';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../../data.config';
import { ImageFolderRepo } from '../../repos/image-folder.repo';
import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { ImagePresetRepo } from '../../repos/image.repo';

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

  it('stores uploads under the selected folder and rejects unknown folders', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const folder = await TestBed.inject(ImageFolderRepo).create({
      name: 'Seasonal menu',
    });
    const repo = TestBed.inject(ImageStorageRepo);
    const asset = await repo.upload(imageInput, { folderId: folder.id });

    expect(asset.imagePath).toMatch(new RegExp(`^mock/images/${folder.id}/`));
    expect(await repo.resolve(asset.imagePath)).toBe(imageInput.dataUrl);

    const preset = await TestBed.inject(ImagePresetRepo).create({
      label: imageInput.fileName,
      imagePath: asset.imagePath,
      url: '',
    });
    expect(preset.url).toBe(imageInput.dataUrl);

    await expect(
      repo.upload(imageInput, { folderId: 'missing-folder' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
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
