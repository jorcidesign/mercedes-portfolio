/** Normalizes a pathname: no query/hash and no trailing slash (except root). */
export function normalizePath(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? '/';
  if (clean === '' || clean === '/') return '/';
  return clean.replace(/\/+$/, '');
}

export function isWorkDetailPath(path: string): boolean {
  return /^\/work\/[^/]+$/.test(normalizePath(path));
}
