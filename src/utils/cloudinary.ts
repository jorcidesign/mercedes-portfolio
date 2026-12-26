export interface CloudinaryOptions {
  width?: number;
  quality?: number | 'auto';
  format?: string;
  blur?: number;
}

const UPLOAD_MARKER = '/image/upload/';

function isCloudinary(url: string): boolean {
  return url.includes('res.cloudinary.com') && url.includes(UPLOAD_MARKER);
}

function injectTransform(url: string, transform: string): string {
  const [head, tail] = url.split(UPLOAD_MARKER);
  return `${head}${UPLOAD_MARKER}${transform}/${tail}`;
}

export function getCloudinaryUrl(url: string, options: CloudinaryOptions = {}): string {
  if (!isCloudinary(url)) return url;
  const { width, quality = 'auto', format = 'auto', blur } = options;
  const parts = [`f_${format}`, `q_${quality}`];
  if (width) parts.push(`w_${width}`);
  if (blur) parts.push(`e_blur:${blur}`);
  return injectTransform(url, parts.join(','));
}

export function getCloudinarySrcSet(url: string, widths: number[] = [480, 768, 1200, 1600]): string {
  if (!isCloudinary(url)) return '';
  return widths.map((w) => `${getCloudinaryUrl(url, { width: w })} ${w}w`).join(', ');
}

export function getCloudinaryLqipUrl(url: string): string {
  if (!isCloudinary(url)) return url;
  return injectTransform(url, 'w_40,q_20,e_blur:1000');
}
