import type { ImagePreset, ImageTag } from '@lib/console-domain';
import { describe, expect, it } from 'vitest';

import {
  filterGalleryImages,
  getGalleryImageName,
  isUploadedGalleryImage,
} from './image-gallery.helpers';

const images: ImagePreset[] = [
  {
    id: 'seed-1',
    workspaceId: 'ws-default',
    label: 'Coffee',
    imagePath: 'https://images.example.test/coffee.webp',
    url: 'https://images.example.test/coffee.webp',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'upload-1',
    workspaceId: 'ws-default',
    label: 'New roast.webp',
    imagePath: 'mock/images/asset-1',
    url: 'data:image/webp;base64,abc',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'empty-1',
    workspaceId: 'ws-default',
    label: 'No image',
    url: '',
    createdAt: '2026-01-03T00:00:00.000Z',
  },
];

describe('image gallery helpers', () => {
  it('classifies mock storage assets separately from seeded library images', () => {
    expect(isUploadedGalleryImage(images[0])).toBe(false);
    expect(isUploadedGalleryImage(images[1])).toBe(true);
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

  it('filters by source and search while excluding empty presets', () => {
    expect(filterGalleryImages(images, { kind: 'uploads' }, '')).toEqual([
      images[1],
    ]);
    expect(filterGalleryImages(images, { kind: 'all' }, 'COFFEE')).toEqual([
      images[0],
    ]);
  });

  it('filters tagged and untagged images and searches tag names', () => {
    const tag: ImageTag = {
      id: 'tag-1',
      workspaceId: 'ws-default',
      name: 'Breakfast',
      createdAt: '2026-01-04T00:00:00.000Z',
    };
    const taggedImage: ImagePreset = {
      ...images[1],
      id: 'tagged-image',
      tagIds: [tag.id],
    };

    expect(
      filterGalleryImages(
        [...images, taggedImage],
        { kind: 'tag', id: tag.id },
        '',
        [tag],
      ),
    ).toEqual([taggedImage]);
    expect(
      filterGalleryImages(
        [...images, taggedImage],
        { kind: 'all' },
        'breakfast',
        [tag],
      ),
    ).toEqual([taggedImage]);
    expect(
      filterGalleryImages([...images, taggedImage], { kind: 'untagged' }, ''),
    ).toEqual([images[0], images[1]]);
  });
});
