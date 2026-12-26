import { inferRemoteSize } from 'astro:assets';
import { getCloudinaryUrl } from './cloudinary';

export interface ImageSize {
  width: number;
  height: number;
}

/** Used when the remote image cannot be probed (offline build, 404...). */
const FALLBACK: ImageSize = { width: 800, height: 1000 };

const cache = new Map<string, Promise<ImageSize>>();

async function probe(src: string): Promise<ImageSize> {
  try {
    // Probe a delivered rendition: Cloudinary applies EXIF rotation to transforms.
    const { width, height } = await inferRemoteSize(getCloudinaryUrl(src, { width: 800, format: 'jpg' }));
    return { width, height };
  } catch {
    return FALLBACK;
  }
}

/** Natural proportion of a remote image, resolved once per URL at build time. */
export function getImageSize(src: string): Promise<ImageSize> {
  let size = cache.get(src);
  if (!size) {
    size = probe(src);
    cache.set(src, size);
  }
  return size;
}
