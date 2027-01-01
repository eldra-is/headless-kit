import type { ResolvedLink } from '@eldrajs/theme-vue';

/** The product a link leads to, by the last part of its address. */
export function productSlugOf(link: ResolvedLink | null): string | null {
  const [, slug] = /\/products\/([^/?#]+)\/?$/.exec(link?.href ?? '') ?? [];
  if (slug === undefined) return null;
  try {
    return decodeURIComponent(slug);
  } catch {
    return null;
  }
}
