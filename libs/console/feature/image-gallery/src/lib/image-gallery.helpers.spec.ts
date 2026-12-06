import type { ImagePreset } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import {
  filterGalleryImages,
  getGalleryFolderId,
  getGalleryImageName,
  isUploadedGalleryImage,
} from './image-gallery.helpers';

const images: ImagePreset[] = [
  {
    id: 'seed-1',
    label: 'Coffee',
    imagePath: 'https://images.example.test/coffee.webp',
    url: 'https://images.example.test/coffee.webp',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'upload-1',
    label: 'New roast.webp',
    imagePath: 'mock/images/asset-1',
    url: 'data:image/webp;base64,abc',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'empty-1',
    label: 'No image',
    url: '',
    createdAt: '2026-01-03T00:00:00.000Z',
  },
];

describe('image gallery helpers', () => {
  it('classifies mock storage assets separately from seeded library images', () => {
    expect(isUploadedGalleryImage(images[0])).toBe(false);
    expect(isUploadedGalleryImage(images[1])).toBe(true);
    expect(getGalleryFolderId(images[1])).toBeNull();
  });

  it('uses a stable display name from the label or path', () => {
    expect(getGalleryImageName(images[0])).toBe('Coffee');
    expect(
      getGalleryImageName({
        ...images[0],
        label: undefined,
      }),
    ).toBe('coffee.webp');
  });

  it('filters by virtual folder and search while excluding empty presets', () => {
    expect(filterGalleryImages(images, { kind: 'uploads' }, '')).toEqual([
      images[1],
    ]);
    expect(filterGalleryImages(images, { kind: 'all' }, 'COFFEE')).toEqual([
      images[0],
    ]);
  });

  it('filters nested uploads by their stable folder ID', () => {
    const folderImage: ImagePreset = {
      ...images[1],
      id: 'folder-image',
      imagePath: 'mock/images/folder-1/asset-2',
    };

    expect(getGalleryFolderId(folderImage)).toBe('folder-1');
    expect(
      filterGalleryImages(
        [...images, folderImage],
        { kind: 'custom', id: 'folder-1' },
        '',
      ),
    ).toEqual([folderImage]);
    expect(
      filterGalleryImages([...images, folderImage], { kind: 'unfiled' }, ''),
    ).toEqual([images[1]]);
  });
});
