import { COLLECTION_HANDLE, COLLECTIONS, PRODUCTS } from './mockGateway';

/** What the site of the mock gateway (`./mockGateway.ts`) holds beside this theme's own seeds. */
export interface MockSite {
  name: string;
  /** Whether the organisation has a shop; without one every commerce read is refused. */
  shop: boolean;
  /** The header's data as the merchant left it, on a page (`null`) or a route template. */
  headerData(data: Record<string, unknown>, schemaApiId: string | null): Record<string, unknown>;
  /** Blocks a merchant added to a route template. */
  extraBlocks(schemaApiId: string): MockBlock[];
  /** Pages the merchant wrote, which no seed made. */
  pages(): Array<{ slug: string; title: string; publishedAt?: string; blocks: MockBlock[] }>;
}

export interface MockBlock {
  id: string;
  apiId: string;
  data: Record<string, unknown>;
}

/**
 * The header a **deployed** site holds, rather than the seed a theme ships.
 *
 * The seed ships no links at all — a theme cannot know an organisation's own collections, products
 * or pages, so `pages/*.page.json` leaves the field empty and an author fills it in Studio. These
 * rows are therefore this file's own fixture, not the seed's content, and they are what makes the
 * generate's link resolution observable: a merchant who has authored a header is the only one who
 * has hrefs to bake.
 *
 * What a site stores is a `{_type, id}` target — Core resolves a handle to an id when an author
 * picks a destination — so that is the shape here. Four rows stand for the four answers the
 * resolver can give: a collection this gateway serves, a product it serves, an ordinary URL that
 * needs no catalog at all, and a target it has never heard of, which must render as a label and no
 * anchor.
 *
 * A fifth row carries `children`, which is what makes it a mega-menu trigger rather than a link —
 * the only shape whose geometry can be measured in a real browser. It is last, so the four answers
 * above keep the document order the href assertions read.
 */
export const LINKED_HEADER_LABELS = {
  collection: 'The winter edit',
  product: 'Ash glaze mug',
  url: 'Journal',
  missing: 'Discontinued',
  mega: 'Everything',
  megaChild: 'All of it',
} as const;

/**
 * `overrides` is how a single page gets a header state the others do not have. The collection
 * template takes `transparentOverHero`, because what that state does to the bar — and to an open
 * mega-menu's own ground — is a computed colour, answerable only in a real browser and only on a
 * page whose header actually carries the field.
 */
function linkedHeaderData(
  data: Record<string, unknown>,
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    ...data,
    ...overrides,
    links: [
      {
        kind: 'collection',
        target: { _type: 'collection', id: COLLECTIONS[0]!.id },
        label: LINKED_HEADER_LABELS.collection,
      },
      {
        kind: 'product',
        target: { _type: 'product', id: PRODUCTS[0]!.id },
        label: LINKED_HEADER_LABELS.product,
      },
      { kind: 'url', url: '/journal', label: LINKED_HEADER_LABELS.url },
      {
        kind: 'collection',
        target: { _type: 'collection', id: 'col-deleted' },
        label: LINKED_HEADER_LABELS.missing,
      },
      {
        kind: 'collection',
        target: { _type: 'collection', id: COLLECTIONS[0]!.id },
        label: LINKED_HEADER_LABELS.mega,
        children: [
          {
            kind: 'collection',
            target: { _type: 'collection', id: COLLECTIONS[0]!.id },
            group: 'Shop',
            label: LINKED_HEADER_LABELS.megaChild,
          },
        ],
      },
    ],
  };
}

export const mockSite: MockSite = {
  name: 'Northwind Goods',
  shop: true,
  headerData: (data, schemaApiId) =>
    linkedHeaderData(
      data,
      schemaApiId === null ? {} : { transparentOverHero: schemaApiId === 'catalog:collection' }
    ),
  /**
   * The collection template also carries a `product-carousel` over the same collection its grid shows,
   * which is an ordinary thing for a merchant to put there and the shape that catches a refresh asking
   * about one product twice: the grid and the carousel are different blocks, so they arrive in
   * different lazily-imported chunks and in different refresh bursts, both about the same products.
   */
  extraBlocks: (schemaApiId) =>
    schemaApiId === 'catalog:collection'
      ? [
          {
            id: 'collection-more',
            apiId: 'product-carousel',
            data: {
              heading: 'More from this edit',
              variant: 'collection',
              sourceCollection: { _type: 'collection', slug: COLLECTION_HANDLE },
              limit: '8',
              showSwatches: true,
              background: 'none',
            },
          },
        ]
      : [],
  pages: () => [],
};
