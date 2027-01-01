/**
 * schema.org JSON-LD builders, framework-free. A theme's page feeds them plain data it already
 * renders from (the same price, currency and stock the visible `<Price>` and stock line read), and
 * `@eldrajs/theme-nuxt`'s `useStructuredData` writes the result into the head. Nothing here reads
 * a gateway, a route or the DOM.
 *
 * Rules every builder follows, so a theme never has to:
 *
 * - An `undefined`, `null`, empty string, empty array or empty object is **omitted**, never
 *   emitted: a half-empty node is worse than none for a crawler, and Google penalises made-up
 *   values (so there is no rating unless the caller has real ones).
 * - Prices are the amount rounded to the **store currency's own fraction digits** (`ISK` has none,
 *   `USD` two), the same rounding the rendered price uses.
 * - `availability` is a full schema.org URL.
 * - `serializeLd` escapes `<` (and the two line separators) so a product named `</script>` cannot
 *   break out of the tag.
 */

/** One JSON-LD node. */
export type JsonLd = Record<string, unknown>;

/** The kinds of node a theme writes; the opt-out and the extender are keyed by these. */
export type StructuredDataType =
  | 'product'
  | 'breadcrumb'
  | 'itemList'
  | 'article'
  | 'organization'
  | 'website';

export const STRUCTURED_DATA_TYPES: readonly StructuredDataType[] = [
  'product',
  'breadcrumb',
  'itemList',
  'article',
  'organization',
  'website',
];

export type LdAvailability = 'InStock' | 'OutOfStock' | 'PreOrder' | 'LimitedAvailability';

export interface ProductLdVariant {
  sku?: string | null;
  /** Free text in the catalog; emitted as `gtin` only when it is a valid GTIN-8/12/13/14. */
  gtin?: string | null;
  /** Major units. */
  price: number;
  /** The pre-sale price in major units; written as the offer's list price when above `price`. */
  compareAt?: number | null;
  availability: LdAvailability;
  url?: string | null;
  /** ISO 8601 date; the end of the sale price. */
  priceValidUntil?: string | null;
}

export interface ProductLdInput {
  url: string;
  name: string;
  description?: string | null;
  images?: readonly string[];
  brand?: string | null;
  variants: readonly ProductLdVariant[];
  /** ISO 4217. Without one no offer is written: a price with no currency is not a price. */
  currency?: string | null;
  /**
   * The product's offers in every other currency it sells in (WS-1943): `offers` is then a list,
   * this currency's first, so one prerendered page carries a price for every visitor's currency.
   * A currency with no code or no variant is left out.
   */
  moreCurrencies?: ReadonlyArray<{ currency: string; variants: readonly ProductLdVariant[] }>;
  /** Only real review data; `undefined` writes nothing. */
  ratings?: { value: number; count: number } | null;
}

const SCHEMA = 'https://schema.org';

const AVAILABILITY_URL: Record<LdAvailability, string> = {
  InStock: `${SCHEMA}/InStock`,
  OutOfStock: `${SCHEMA}/OutOfStock`,
  PreOrder: `${SCHEMA}/PreOrder`,
  LimitedAvailability: `${SCHEMA}/LimitedAvailability`,
};

/** Which availability wins when one price covers variants that differ: the most buyable one. */
const AVAILABILITY_RANK: Record<LdAvailability, number> = {
  InStock: 3,
  LimitedAvailability: 2,
  PreOrder: 1,
  OutOfStock: 0,
};

/** Drops every empty value, recursively. Numbers (including `0`) and booleans are kept. */
function clean<T>(value: T): T | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return (value.trim() === '' ? undefined : value) as T | undefined;
  if (Array.isArray(value)) {
    const items = value.map((item) => clean(item)).filter((item) => item !== undefined);
    return (items.length === 0 ? undefined : items) as T | undefined;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => [key, clean(item)] as const)
      .filter(([, item]) => item !== undefined);
    return (entries.length === 0 ? undefined : Object.fromEntries(entries)) as T | undefined;
  }
  return value;
}

function node(type: string, fields: Record<string, unknown>): JsonLd {
  return (clean({ '@context': SCHEMA, '@type': type, ...fields }) ?? {}) as JsonLd;
}

/** Fraction digits of a currency; `2` for a code `Intl` does not know. */
function fractionDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** The amount as the number written in an offer: rounded to the currency's own digits. */
export function ldPrice(amount: number, currency: string): number {
  return Number(amount.toFixed(fractionDigits(currency)));
}

/**
 * The GTIN if `value` is a valid GTIN-8/12/13/14 (digits only, GS1 check digit correct), else
 * `null`. A barcode field is free text, so anything else (an internal code, a mistyped digit) is
 * left out rather than sent to a crawler as an identifier.
 */
export function validGtin(value: string | null | undefined): string | null {
  const digits = (value ?? '').replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits) || ![8, 12, 13, 14].includes(digits.length)) return null;
  let sum = 0;
  // From the digit left of the check digit, weights alternate 3, 1, 3, ...
  for (let i = digits.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) {
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]) ? digits : null;
}

function offerOf(variant: ProductLdVariant, currency: string, extra: JsonLd = {}): JsonLd {
  const price = ldPrice(variant.price, currency);
  const listPrice =
    variant.compareAt === null || variant.compareAt === undefined
      ? undefined
      : ldPrice(variant.compareAt, currency);
  return {
    '@type': 'Offer',
    url: variant.url,
    price,
    priceCurrency: currency,
    availability: AVAILABILITY_URL[variant.availability],
    priceValidUntil: variant.priceValidUntil,
    ...(listPrice !== undefined && listPrice > price
      ? {
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            priceType: `${SCHEMA}/ListPrice`,
            price: listPrice,
            priceCurrency: currency,
          },
        }
      : {}),
    ...extra,
  };
}

/**
 * A `Product`. One variant, or several at one price, is an `Offer`; variants at different prices
 * are an `AggregateOffer` (`lowPrice`, `highPrice`, `offerCount`, one `Offer` each). With no
 * currency or no variants the node carries no offers at all.
 */
function identity(variant: ProductLdVariant): JsonLd {
  return { sku: variant.sku, gtin: validGtin(variant.gtin) };
}

/** One currency's offer node: an `Offer` at one price, an `AggregateOffer` across several. */
function offersIn(currency: string, all: readonly ProductLdVariant[]): JsonLd | undefined {
  const variants = all.filter((variant) => Number.isFinite(variant.price));
  if (currency === '' || variants.length === 0) return undefined;
  const single = variants.length === 1 ? variants[0] : undefined;
  const prices = variants.map((variant) => ldPrice(variant.price, currency));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (low === high) {
    const best = variants.reduce((a, b) =>
      AVAILABILITY_RANK[b.availability] > AVAILABILITY_RANK[a.availability] ? b : a
    );
    return offerOf(best, currency, single === undefined ? {} : identity(single));
  }
  return {
    '@type': 'AggregateOffer',
    lowPrice: low,
    highPrice: high,
    priceCurrency: currency,
    offerCount: variants.length,
    offers: variants.map((variant) => offerOf(variant, currency, identity(variant))),
  };
}

export function buildProductLd(input: ProductLdInput): JsonLd {
  const currency = (input.currency ?? '').trim();
  const variants = input.variants.filter((variant) => Number.isFinite(variant.price));
  const single = variants.length === 1 ? variants[0] : undefined;

  const own = offersIn(currency, variants);
  const more = (input.moreCurrencies ?? [])
    .map((entry) => offersIn(entry.currency.trim(), entry.variants))
    .filter((offer): offer is JsonLd => offer !== undefined);
  const all = own === undefined ? more : [own, ...more];
  const offers: JsonLd | JsonLd[] | undefined =
    all.length === 0 ? undefined : all.length === 1 ? all[0] : all;

  const ratings =
    input.ratings !== null &&
    input.ratings !== undefined &&
    input.ratings.count > 0 &&
    Number.isFinite(input.ratings.value)
      ? {
          '@type': 'AggregateRating',
          ratingValue: input.ratings.value,
          reviewCount: input.ratings.count,
        }
      : undefined;

  return node('Product', {
    name: input.name,
    url: input.url,
    description: input.description,
    image: input.images,
    brand: input.brand ? { '@type': 'Brand', name: input.brand } : undefined,
    ...(single === undefined ? {} : identity(single)),
    offers,
    aggregateRating: ratings,
  });
}

/** A `BreadcrumbList`, root first. Every level carries its URL, the last one included. */
export function buildBreadcrumbLd(items: readonly { name: string; url: string }[]): JsonLd {
  const levels = items.filter((item) => item.name.trim() !== '');
  return node('BreadcrumbList', {
    itemListElement: levels.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  });
}

/** An `ItemList` of the things a listing page shows, in the order shown. */
export function buildItemListLd(items: readonly { url: string; name: string }[]): JsonLd {
  return node('ItemList', {
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: item.url,
      name: item.name,
    })),
  });
}

export interface NewsArticleLdInput {
  /** The article's own address. */
  url: string;
  headline: string;
  description?: string | null;
  /** Absolute picture URLs, the best first. */
  images?: readonly (string | null | undefined)[];
  /** ISO 8601. */
  datePublished?: string | null;
  /** ISO 8601; left out when it is before `datePublished`. */
  dateModified?: string | null;
  authors?: readonly { name: string; url?: string | null }[];
  /** The section of the paper it is in. */
  section?: string | null;
  /** Who publishes it: the site. */
  publisher?: { name: string; url?: string | null; logo?: string | null } | null;
  /** `NewsArticle`, or `BlogPosting` for a journal and `Article` for anything else written. */
  type?: 'NewsArticle' | 'BlogPosting' | 'Article';
}

/** A `NewsArticle`: what a search engine shows an article with. */
export function buildNewsArticleLd(input: NewsArticleLdInput): JsonLd {
  const { datePublished, dateModified, publisher } = input;
  const isEarlier =
    !!datePublished && !!dateModified && Date.parse(dateModified) < Date.parse(datePublished);
  return node(input.type ?? 'NewsArticle', {
    mainEntityOfPage: input.url,
    headline: input.headline,
    description: input.description,
    image: (input.images ?? []).filter((url) => !!url),
    datePublished,
    dateModified: isEarlier ? undefined : dateModified,
    author: (input.authors ?? [])
      .filter(({ name }) => name.trim() !== '')
      .map(({ name, url }) => clean({ '@type': 'Person', name, url })),
    articleSection: input.section,
    publisher: publisher?.name ? clean({ '@type': 'Organization', ...publisher }) : undefined,
  });
}

export interface PostalAddressLdInput {
  streetAddress?: string | null;
  postalCode?: string | null;
  addressLocality?: string | null;
  /** ISO 3166-1 alpha-2, e.g. `IS`. */
  addressCountry?: string | null;
}

export interface OrganizationLdInput {
  name: string;
  url: string;
  /** The registered name, e.g. `Eldra Tech ehf.`, when it differs from `name`. */
  legalName?: string | null;
  /** The company's registration or tax number; in Iceland the kennitala. */
  taxID?: string | null;
  address?: PostalAddressLdInput | null;
  logo?: string | null;
  sameAs?: readonly string[];
  contact?: { email?: string | null; telephone?: string | null } | null;
}

export function buildOrganizationLd(input: OrganizationLdInput): JsonLd {
  const contact = input.contact;
  const address = clean({ ...input.address });
  return node('Organization', {
    name: input.name,
    legalName: input.legalName,
    url: input.url,
    taxID: input.taxID,
    address: address ? { '@type': 'PostalAddress', ...address } : undefined,
    logo: input.logo,
    sameAs: input.sameAs,
    contactPoint:
      contact && (contact.email || contact.telephone)
        ? {
            '@type': 'ContactPoint',
            contactType: 'customer service',
            email: contact.email,
            telephone: contact.telephone,
          }
        : undefined,
  });
}

export interface WebSiteLdInput {
  name: string;
  /** Other names people know the site by, e.g. its domain; Google weighs them when picking a site name. */
  alternateName?: readonly string[];
  url: string;
  /** The site's search page path (`/search`), or `null`/absent when there is none. A SearchAction
   *  pointing at a page that does not exist is worse than none. It is queried with `?q=`. */
  searchPath?: string | null;
}

export function buildWebSiteLd(input: WebSiteLdInput): JsonLd {
  const search = (input.searchPath ?? '').trim();
  return node('WebSite', {
    name: input.name,
    alternateName: input.alternateName,
    url: input.url,
    potentialAction:
      search === ''
        ? undefined
        : {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${trimTrailingSlashes(input.url)}${search.startsWith('/') ? '' : '/'}${search}?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
  });
}

/**
 * The text of `<script type="application/ld+json">`. One node is written as itself, several as an
 * array. `<` is written as its JSON escape (so `</script>` and `<!--` cannot occur) and U+2028/U+2029 are
 * escaped; the result is still plain JSON.
 */
export function serializeLd(nodes: readonly JsonLd[]): string {
  const json = JSON.stringify(nodes.length === 1 ? nodes[0] : nodes);
  return json
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export const LD_DESCRIPTION_MAX = 5000;

/**
 * A description as plain text for `description`: a string with its HTML tags dropped, or a rich-text
 * document (nodes with `text`/`content`) flattened, whitespace collapsed, cut at `max` characters
 * on a word boundary.
 */
export function ldPlainText(value: unknown, max: number = LD_DESCRIPTION_MAX): string {
  const raw = typeof value === 'string' ? stripTags(value) : flatten(value);
  const plain = raw.replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.8 ? cut.slice(0, space) : cut).trim();
}

function trimTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
}

/** Drops `<…>` tags in one pass (a linear scan; an unclosed `<` keeps the rest as text). */
function stripTags(html: string): string {
  let out = '';
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf('<', i);
    if (open === -1) break;
    const close = html.indexOf('>', open + 1);
    if (close === -1) break;
    out += `${html.slice(i, open)} `;
    i = close + 1;
  }
  return out + html.slice(i);
}

function flatten(value: unknown): string {
  if (typeof value !== 'object' || value === null) return '';
  const { type, text, content } = value as { type?: unknown; text?: unknown; content?: unknown };
  if (type === 'text') return typeof text === 'string' ? text : '';
  return Array.isArray(content) ? content.map(flatten).join(' ') : '';
}

/** A built node and what kind it is. */
export interface StructuredDataEntry {
  type: StructuredDataType;
  node: JsonLd;
}

/** What a theme can say about the nodes it writes. */
export interface StructuredDataPolicy {
  /** `true` writes none; a list switches those node kinds off. */
  disable?: readonly StructuredDataType[] | boolean;
  /** Edit a node (return the new one) or drop it (return `null`). Runs after `disable`. */
  extend?: (
    type: StructuredDataType,
    node: JsonLd,
    context: StructuredDataContext
  ) => JsonLd | null;
}

export interface StructuredDataContext {
  path: string;
  locale: string | null;
}

/** Applies the theme's opt-out and extender to the nodes a page built. Pure. */
export function applyStructuredDataPolicy(
  entries: readonly StructuredDataEntry[],
  policy: StructuredDataPolicy,
  context: StructuredDataContext
): JsonLd[] {
  const disable = policy.disable;
  if (disable === true) return [];
  const off = new Set(Array.isArray(disable) ? disable : []);
  const out: JsonLd[] = [];
  for (const entry of entries) {
    if (off.has(entry.type) || Object.keys(entry.node).length === 0) continue;
    const next = policy.extend ? policy.extend(entry.type, entry.node, context) : entry.node;
    if (next !== null && Object.keys(next).length > 0) out.push(next);
  }
  return out;
}
