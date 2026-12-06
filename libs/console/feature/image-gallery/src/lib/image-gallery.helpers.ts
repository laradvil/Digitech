import type { ImagePreset } from '@lib/shared-domain';

export type GalleryFolderSelection =
  | { readonly kind: 'all' }
  | { readonly kind: 'uploads' }
  | { readonly kind: 'library' }
  | { readonly kind: 'unfiled' }
  | { readonly kind: 'custom'; readonly id: string };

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

export function isUploadedGalleryImage(image: ImagePreset): boolean {
  return image.imagePath?.startsWith('mock/images/') ?? false;
}

export function getGalleryFolderId(image: ImagePreset): string | null {
  const match = /^mock\/images\/([^/]+)\/[^/]+$/.exec(image.imagePath ?? '');
  return match?.[1] ?? null;
}

export function filterGalleryImages(
  images: readonly ImagePreset[],
  folder: GalleryFolderSelection,
  search: string,
): ImagePreset[] {
  const normalizedSearch = search.trim().toLowerCase();
  return images.filter((image) => {
    if (!image.url?.trim()) return false;
    const isUpload = isUploadedGalleryImage(image);
    if (folder.kind === 'uploads' && !isUpload) return false;
    if (folder.kind === 'library' && isUpload) return false;
    if (folder.kind === 'unfiled' && (!isUpload || getGalleryFolderId(image))) {
      return false;
    }
    if (folder.kind === 'custom' && getGalleryFolderId(image) !== folder.id) {
      return false;
    }
    if (!normalizedSearch) return true;
    return `${getGalleryImageName(image)} ${image.imagePath ?? ''} ${image.url}`
      .toLowerCase()
      .includes(normalizedSearch);
  });
}
