import type { ImagePreset } from '@lib/shared-domain';

export type GalleryFolder = 'all' | 'uploads' | 'library';

export function getGalleryImageName(image: ImagePreset): string {
  const label = image.label?.trim();
  if (label) return label;

  const reference = image.imagePath || image.url || '';
  try {
    const path = new URL(reference).pathname;
    return decodeURIComponent(
      path.split('/').filter(Boolean).at(-1) || 'Image',
    );
  } catch {
    return reference.split('/').filter(Boolean).at(-1) || 'Image';
  }
}

export function getGalleryFolder(
  image: ImagePreset,
): Exclude<GalleryFolder, 'all'> {
  return image.imagePath?.startsWith('mock/images/') ? 'uploads' : 'library';
}

export function filterGalleryImages(
  images: readonly ImagePreset[],
  folder: GalleryFolder,
  search: string,
): ImagePreset[] {
  const normalizedSearch = search.trim().toLowerCase();
  return images.filter((image) => {
    if (!image.url?.trim()) return false;
    if (folder !== 'all' && getGalleryFolder(image) !== folder) return false;
    if (!normalizedSearch) return true;
    return `${getGalleryImageName(image)} ${image.imagePath ?? ''} ${image.url}`
      .toLowerCase()
      .includes(normalizedSearch);
  });
}
