import type { ImagePreset, ImageTag } from '@lib/console-domain';

export type GalleryTagSelection =
  | { readonly kind: 'all' }
  | { readonly kind: 'uploads' }
  | { readonly kind: 'library' }
  | { readonly kind: 'untagged' }
  | { readonly kind: 'tag'; readonly id: string };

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

export function filterGalleryImages(
  images: readonly ImagePreset[],
  selection: GalleryTagSelection,
  search: string,
  tags: readonly ImageTag[] = [],
): ImagePreset[] {
  const normalizedSearch = search.trim().toLowerCase();
  return images.filter((image) => {
    if (!image.url?.trim()) return false;
    const isUpload = isUploadedGalleryImage(image);
    if (selection.kind === 'uploads' && !isUpload) return false;
    if (selection.kind === 'library' && isUpload) return false;
    if (selection.kind === 'untagged' && image.tagIds?.length) return false;
    if (selection.kind === 'tag' && !image.tagIds?.includes(selection.id)) {
      return false;
    }
    if (!normalizedSearch) return true;
    const tagNames = tags
      .filter((tag) => image.tagIds?.includes(tag.id))
      .map((tag) => tag.name)
      .join(' ');
    return `${getGalleryImageName(image)} ${image.imagePath ?? ''} ${image.url} ${tagNames}`
      .toLowerCase()
      .includes(normalizedSearch);
  });
}

export class ImageGalleryUtil {

}
