/**
 * The page's schema.org JSON-LD, from data the page already renders: the **same** product, the same
 * variant prices, the same store currency and the same stock states (`variantStock` in
 * `gateway.ts`) the buy box and `<Price>` read, so the markup cannot disagree with the page.
 *
 * Pure — no Vue, no Nuxt, no storefront — so `test/storefront/structuredData.spec.ts` pins every
 * page type without mounting anything. The builders themselves are `@eldrajs/theme-core`'s
 * (framework-free, theme-agnostic); this file is what is specific to this theme: which nodes a
 * page type writes and how a `StorefrontProduct` maps onto them.
 *
 * | Page            | Nodes                                          |
 * | --------------- | ---------------------------------------------- |
 * | home            | `Organization`, `WebSite` (+ `SearchAction`)   |
 * | product         | `BreadcrumbList`, `Product`                    |
 * | category/collection | `BreadcrumbList`, `ItemList` of the products shown |
 * | any other page  | `BreadcrumbList`                               |
 * | not found       | nothing                                        |
 *
 * `Organization` and `WebSite` need an absolute URL, so they are written only when the build knows
 * the site's origin; the others fall back to relative URLs without one (see `docs/theme-seo.md`).
 */
import {
  buildBreadcrumbLd,
  buildItemListLd,
  buildOrganizationLd,
  buildProductLd,
  buildWebSiteLd,
  ldPlainText,
  type LdAvailability,
  type ProductLdVariant,
  type StructuredDataEntry,
} from '@eldrajs/theme-core';
import type { StorefrontCurrencyOffers, StorefrontProduct } from './types';

export type PageLdKind = 'home' | 'product' | 'category' | 'collection' | 'page' | 'notFound';

export interface PageLdParts {
  kind: PageLdKind;
  /** The current page's name: the last breadcrumb level. */
  title: string;
  /** The current page's own URL (canonical when the build knows one). */
  currentUrl: string;
  /** A site path (`/products/x`) as the URL to write: locale-prefixed, absolute when possible. */
  url: (path: string) => string;
  /** Whether the build knows the site's origin, i.e. `url()` is absolute. */
  absolute: boolean;
  homeLabel: string;
  /** The levels between Home and the current page, root first. */
  trail: ReadonlyArray<{ label: string; path: string }>;
  /** The product, on a product page. */
  product: StorefrontProduct | null;
  /** The store currency (`useMoney().currency`), or `undefined` when the platform published none. */
  currency: string | undefined;
  /**
   * The product's prices in every currency the store sells in, as the build read them
   * (`StorefrontCatalog.offers`, WS-1943), or `null`. Given, the product's offers are these, one per
   * currency, so a page built once carries the price every visitor's currency has; the stock is the
   * page's own product's.
   */
  offers?: readonly StorefrontCurrencyOffers[] | null;
  /** The products a listing page shows, in order. */
  items: ReadonlyArray<{ title: string; url: string }>;
  profile: {
    name: string;
    logoUrl: string | null;
    sameAs: readonly string[];
    contact: { email: string | null; telephone: string | null };
    /** The registered company (`useSiteProfile().legal`), or `null`. */
    legal: {
      name: string | null;
      kennitala: string;
      streetAddress: string | null;
      postalCode: string | null;
      city: string | null;
      countryCode: string | null;
    } | null;
  };
  /** The site's search page path (`/search`, unprefixed: it follows the home URL), or `null` when
   *  the site has none. */
  searchPath: string | null;
}

const AVAILABILITY: Record<StorefrontProduct['stock'], LdAvailability> = {
  in: 'InStock',
  low: 'LimitedAvailability',
  out: 'OutOfStock',
  preorder: 'PreOrder',
};

/** One offer per variant; a source without variants gets one from the product's own price. */
function variantsOf(
  product: StorefrontProduct,
  url: string,
  currency: string | undefined
): ProductLdVariant[] {
  const shown = product.variants?.filter(
    (variant) => (variant.currency ?? currency) === (product.price.currency ?? currency)
  );
  if (shown !== undefined && shown.length > 0) {
    return shown.map((variant) => ({
      sku: variant.sku,
      gtin: variant.barcode,
      price: variant.price,
      compareAt: variant.compareAt,
      availability: AVAILABILITY[variant.stock],
      url,
    }));
  }
  return [
    {
      price: product.price.amount,
      compareAt: product.price.compareAt,
      availability: AVAILABILITY[product.stock],
      url,
    },
  ];
}

/** One currency's offers, with the page's own product's identities and stock. */
function variantsIn(
  offers: StorefrontCurrencyOffers,
  product: StorefrontProduct,
  url: string
): ProductLdVariant[] {
  const own = new Map((product.variants ?? []).map((variant) => [variant.sku, variant]));
  if (offers.variants.length > 0) {
    return offers.variants.map((variant) => ({
      sku: variant.sku,
      gtin: own.get(variant.sku)?.barcode,
      price: variant.price,
      compareAt: variant.compareAt,
      availability: AVAILABILITY[own.get(variant.sku)?.stock ?? product.stock],
      url,
    }));
  }
  return [
    {
      price: offers.price.amount,
      compareAt: offers.price.compareAt,
      availability: AVAILABILITY[product.stock],
      url,
    },
  ];
}

export function pageStructuredData(parts: PageLdParts): StructuredDataEntry[] {
  if (parts.kind === 'notFound') return [];

  if (parts.kind === 'home') {
    // Both need an absolute URL and say nothing useful without one.
    if (!parts.absolute) return [];
    const origin = parts.url('/');
    return [
      {
        type: 'organization',
        node: buildOrganizationLd({
          name: parts.profile.name,
          url: origin,
          logo: parts.profile.logoUrl,
          sameAs: parts.profile.sameAs,
          contact: parts.profile.contact,
          legalName: parts.profile.legal?.name,
          taxID: parts.profile.legal?.kennitala,
          address: parts.profile.legal && {
            streetAddress: parts.profile.legal.streetAddress,
            postalCode: parts.profile.legal.postalCode,
            addressLocality: parts.profile.legal.city,
            addressCountry: parts.profile.legal.countryCode,
          },
        }),
      },
      {
        type: 'website',
        node: buildWebSiteLd({
          name: parts.profile.name,
          url: origin,
          searchPath: parts.searchPath,
        }),
      },
    ];
  }

  const entries: StructuredDataEntry[] = [
    {
      type: 'breadcrumb',
      node: buildBreadcrumbLd([
        { name: parts.homeLabel, url: parts.url('/') },
        ...parts.trail.map((level) => ({ name: level.label, url: parts.url(level.path) })),
        { name: parts.title, url: parts.currentUrl },
      ]),
    },
  ];

  if (parts.kind === 'product' && parts.product !== null) {
    const product = parts.product;
    const [first, ...rest] = parts.offers ?? [];
    entries.push({
      type: 'product',
      node: buildProductLd({
        url: parts.currentUrl,
        name: product.title,
        description: ldPlainText(product.description),
        images: product.images.map((image) => image.src),
        // Products carry no brand of their own: they are sold under the shop's name.
        brand: parts.profile.name,
        ...(first === undefined
          ? {
              variants: variantsOf(product, parts.currentUrl, parts.currency),
              // An offer needs a price the page shows; a product not sold in this currency shows none.
              currency:
                product.price.soldInCurrency === false
                  ? undefined
                  : (product.price.currency ?? parts.currency),
            }
          : {
              // Every currency's, as the build read them: the same on the built page and in a browser
              // the router wrote it for in another currency, so nothing needs rewriting (WS-1943).
              variants: variantsIn(first, product, parts.currentUrl),
              currency: first.currency,
              moreCurrencies: rest.map((offers) => ({
                currency: offers.currency,
                variants: variantsIn(offers, product, parts.currentUrl),
              })),
            }),
        ratings: product.rating,
      }),
    });
  }

  if ((parts.kind === 'category' || parts.kind === 'collection') && parts.items.length > 0) {
    entries.push({
      type: 'itemList',
      node: buildItemListLd(parts.items.map((item) => ({ name: item.title, url: item.url }))),
    });
  }
  return entries;
}
