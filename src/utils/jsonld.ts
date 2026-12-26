/** Serializes JSON-LD safely for inline <script> (escapes `<`). */
export function jsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function siteOrigin(site: URL | undefined): string {
  return (site?.origin ?? 'https://mercedesastorima.com').replace(/\/$/, '');
}
