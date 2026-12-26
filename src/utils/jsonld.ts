/** Serializes JSON-LD safely for inline <script> (escapes `<`). */
export function jsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function siteOrigin(site: URL | undefined): string {
  return (site?.origin ?? 'https://mercedesastorima.com').replace(/\/$/, '');
}

/** BreadcrumbList node; "Inicio" is prepended automatically. */
export function breadcrumbsJsonLd(
  origin: string,
  trail: Array<{ name: string; path: string }>,
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Inicio', path: '/' }, ...trail].map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${origin}${crumb.path}`,
    })),
  };
}
