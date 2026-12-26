export interface CloudinaryOptions {
  width?: number;
  height?: number;
  /** CSS-like ("4 / 5") or Cloudinary ("4:5") ratio: crops on the server. */
  aspectRatio?: string;
  gravity?: string;
  crop?: 'limit' | 'lfill' | 'fill';
  quality?: number | string;
  format?: string;
  blur?: number;
}

export const CLOUDINARY_WIDTHS = [360, 540, 720, 960, 1280, 1600, 2000];

const UPLOAD_MARKER = '/image/upload/';

export function isCloudinary(url: string): boolean {
  return url.includes('res.cloudinary.com') && url.includes(UPLOAD_MARKER);
}

function injectTransform(url: string, transform: string): string {
  const [head, tail] = url.split(UPLOAD_MARKER);
  return `${head}${UPLOAD_MARKER}${transform}/${tail}`;
}

/**
 * Without a ratio the image is only scaled down (`c_limit`); with one it is
 * cropped around faces (`c_lfill,g_auto:faces`).
 */
export function getCloudinaryUrl(url: string, options: CloudinaryOptions = {}): string {
  if (!isCloudinary(url)) return url;
  const { width, height, aspectRatio, quality = 'auto:good', format = 'auto', blur } = options;
  const crop = options.crop ?? (aspectRatio ? 'lfill' : width ? 'limit' : undefined);
  const gravity = options.gravity ?? (aspectRatio ? 'auto:faces' : undefined);

  const parts = [`f_${format}`, `q_${quality}`];
  if (crop) parts.push(`c_${crop}`);
  if (aspectRatio) parts.push(`ar_${aspectRatio.replace(/\s/g, '').replace('/', ':')}`);
  if (gravity) parts.push(`g_${gravity}`);
  if (width) parts.push(`w_${width}`);
  if (height) parts.push(`h_${height}`);
  if (blur) parts.push(`e_blur:${blur}`);
  return injectTransform(url, parts.join(','));
}

export function getCloudinarySrcSet(
  url: string,
  widths: number[] = CLOUDINARY_WIDTHS,
  options: Omit<CloudinaryOptions, 'width'> = {},
): string {
  if (!isCloudinary(url)) return '';
  return widths.map((width) => `${getCloudinaryUrl(url, { ...options, width })} ${width}w`).join(', ');
}

/** Tiny blurred placeholder with the same crop as the final image. */
export function getCloudinaryLqipUrl(url: string, aspectRatio?: string): string {
  return getCloudinaryUrl(url, { width: 40, quality: 20, blur: 1000, aspectRatio });
}
