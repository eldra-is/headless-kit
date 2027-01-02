import { useEldraLink } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import type { Component } from 'vue';
import EldraRouterLink from '../components/EldraRouterLink.vue';
import { authorText } from '../utils/authorText';
import { isInternalHref } from '../utils/links';

/** The theme's own pages and the message that names each. */
const PAGE_NAMES: Record<string, MessageKey> = {
  '/': 'pages.home',
  '/products': 'pages.products',
  '/vetur': 'pages.winter',
  '/verslun': 'pages.shop',
  '/help': 'pages.help',
  '/help#staerdir': 'pages.sizes',
  '/help#afhending': 'pages.delivery',
  '/help#skil': 'pages.returns',
  '/help#gjafakort': 'pages.giftCards',
  '/terms': 'pages.terms',
  '/terms#personuvernd': 'pages.privacy',
  '/sign-in': 'pages.signIn',
  '/account': 'pages.account',
  '/account-orders': 'pages.orders',
  '/wishlist': 'pages.wishlist',
  '/cart': 'pages.cart',
  '/search': 'pages.search',
};

/** The name of one of the theme's own pages, or of a part of one, whatever language its address is in. */
export function pageName(path: string): MessageKey | undefined {
  if (path === '') return undefined;
  const own = path.replace(/\?[^#]*/, '').replace(/^\/[a-z]{2}-[A-Z]{2}(?=\/|#|$)/, '');
  return PAGE_NAMES[own.replace(/(?<=.)\/(?=#|$)/, '') || '/'];
}

export interface ThemeLink {
  href: string;
  label: string;
  /** What `Link` and `Button` render as: the router's link inside the site. */
  as: Component | undefined;
  external: boolean;
}

/**
 * Reads links as an author left them. One to a page of the theme needs no words of its own: it is
 * named in the visitor's language, which is how the links of a new site are in every language.
 */
export function useThemeLinks() {
  const resolve = useEldraLink();
  const { t } = useI18n();

  function themeLink(value: unknown, label = ''): ThemeLink | null {
    const link = resolve(value);
    if (!link?.href) return null;
    const { href } = link;
    const page = pageName(href);
    return {
      href,
      label: authorText(label) || authorText(link.label) || (page === undefined ? '' : t(page)),
      as: isInternalHref(href) ? EldraRouterLink : undefined,
      external: link.newTab,
    };
  }
  /** The links that lead somewhere and have a name. */
  function themeLinks(values: readonly unknown[] | undefined): ThemeLink[] {
    return (values ?? []).flatMap((value) => {
      const link = themeLink(value);
      return link === null || link.label === '' ? [] : [link];
    });
  }
  return { themeLink, themeLinks };
}
