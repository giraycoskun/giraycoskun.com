import type { GalleryImage } from './types';
import galleryJson from './gallery.json';

type GalleryImageSource = Omit<GalleryImage, 'tags'> & { tags?: string[] };

export const galleryData: GalleryImage[] = (galleryJson as GalleryImageSource[]).map(
  (image) => ({
    ...image,
    tags: image.tags ?? [],
  })
);

const unsplashWidths = {
  thumbnail: 800,
  medium: 1200,
  large: 1600,
} as const;

export function getGalleryImageUrl(
  image: GalleryImage,
  size: keyof typeof unsplashWidths = 'medium'
): string {
  const src = image.image;

  if (src.startsWith('https://images.unsplash.com/') && !src.includes('?')) {
    return `${src}?q=80&w=${unsplashWidths[size]}&auto=format&fit=crop`;
  }

  return src;
}

// Helper to get gallery image URL by ID
export function getGalleryImageById(id: string): string | undefined {
  const image = galleryData.find((img) => img.id === id);
  return image ? getGalleryImageUrl(image) : undefined;
}

// Helper to filter gallery by tag
export function getGalleryImagesByTag(tag: string): GalleryImage[] {
  return galleryData.filter((img) => img.tags.includes(tag));
}

// Helper to get a random sample of the gallery
// Accepts optional tag to filter by before sampling
export function galleryRandom(count = 6, tag?: string): GalleryImage[] {
  const list =
    typeof tag === 'string' && tag.length > 0
      ? galleryData.filter((img) => img.tags.includes(tag))
      : galleryData;

  // Shuffle the array using Fisher-Yates algorithm
  const shuffled = [...list];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, count);
}

// Helper to get a slice of the gallery (latest first)
// Accepts optional tag to filter by before slicing
export function gallerySlice(count = 6, tag?: string): GalleryImage[] {
  const list =
    typeof tag === 'string' && tag.length > 0
      ? galleryData.filter((img) => img.tags.includes(tag))
      : galleryData;

  // Sort by date (latest first), handling missing dates
  const sorted = [...list].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return sorted.slice(0, count);
}
