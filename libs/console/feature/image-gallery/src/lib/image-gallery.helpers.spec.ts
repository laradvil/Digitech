import type { ImagePreset } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import {
  filterGalleryImages,
  getGalleryFolder,
  getGalleryImageName,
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
    expect(getGalleryFolder(images[0])).toBe('library');
    expect(getGalleryFolder(images[1])).toBe('uploads');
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
    expect(filterGalleryImages(images, 'uploads', '')).toEqual([images[1]]);
    expect(filterGalleryImages(images, 'all', 'COFFEE')).toEqual([images[0]]);
  });
});
