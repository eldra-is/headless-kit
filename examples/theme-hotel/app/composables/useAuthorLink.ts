import { useEldraLink } from '@eldrajs/theme-vue';
import type { Component } from 'vue';
import EldraRouterLink from '../components/EldraRouterLink.vue';
import { authorText } from '../utils/authorText';
import { isInternalHref } from '../utils/links';

export interface AuthorLink {
  label: string;
  /** What `Link` and `Button` of `@eldrajs/ui` take. */
  to: { href: string; as?: Component; target?: string; rel?: string };
}

/** A link field with the text beside it, or `null` while it goes nowhere or says nothing. */
export function useAuthorLink(): (link: unknown, label?: string) => AuthorLink | null {
  const resolve = useEldraLink();
  return (link, label) => {
    const resolved = resolve(link);
    const text = authorText(label) || authorText(resolved?.label);
    if (!resolved?.href || text === '') return null;
    return {
      label: text,
      to: {
        href: resolved.href,
        ...(isInternalHref(resolved.href) ? { as: EldraRouterLink } : {}),
        ...(resolved.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
      },
    };
  };
}
