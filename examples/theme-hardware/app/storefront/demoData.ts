import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import type { CategoryRow } from './categories';
import type {
  StorefrontCartLine,
  StorefrontCartTotals,
  StorefrontCollectionInfo,
  StorefrontCommerce,
  StorefrontMedia,
  StorefrontProduct,
  StorefrontSearchResponse,
} from './types';

/**
 * The made-up shop of this theme's stories, tests and previews (`./demo.ts` sells it): make it one the
 * theme is for. Only data is here. Money is in major units (`./types.ts`).
 */

/** What the demo says of its shop, and which of the products and collections below it opens with. */
export const DEMO_STORE = {
  name: 'Nagli og fjöl',
  maker: 'Nagli og fjöl',
  freeShippingThreshold: 100,
  flatShipping: 5,
  orderNumber: '10482',
  productHandle: 'first-product',
  collectionHandle: 'everything',
  /** The collection every product is in, the one a category's products are in, the curated one. */
  everythingCollection: 'everything',
  categoryCollections: {} as Record<string, string>,
  bestSellers: 'best-sellers',
  /** What Storybook searches for, and the category its category page shows. */
  searchQuery: 'product',
  categoryPath: 'things',
};

export function demoImage(src: string, alt: string): StorefrontMedia {
  return { src, alt, width: 800, height: 800 };
}

/** A product's photo and two more for its gallery. */
export function productPhotos(_handle: string): readonly [string, string, string] {
  const sample = '/images/sample.svg';
  return [sample, sample, sample];
}

export interface DemoProductDef {
  handle: string;
  title: string;
  amount: number;
  compareAt?: number;
  stock: 'in' | 'low' | 'out' | 'preorder';
  available: boolean;
  /** Another id than the product's own, as in a real catalogue. */
  variantId: string;
  rating?: { value: number; count: number } | null;
  colours?: Array<{ name: string; swatch: string }>;
  vendor?: string;
  isNew?: boolean;
  /** The id of a category below. */
  category: string;
  sizes?: string[];
  /** What a shopper picks on the product page; without any the product has one variant. */
  options?: Array<Omit<StorefrontProduct['options'][number], 'type'>>;
  description?: string;
}

const product = (
  handle: string,
  title: string,
  amount: number,
  more: Partial<DemoProductDef> = {}
): DemoProductDef => ({
  handle,
  title,
  amount,
  stock: 'in',
  available: true,
  variantId: `${handle}::default`,
  category: 'things',
  description: 'What the product is, in a sentence or two.',
  ...more,
});

export const PRODUCT_DEFS: DemoProductDef[] = [
  product('first-product', 'First product', 40, { isNew: true }),
  product('second-product', 'Second product', 60, { compareAt: 80 }),
  product('third-product', 'Third product', 25, { category: 'small-things' }),
  product('sold-out-product', 'Sold-out product', 90, { stock: 'out', available: false }),
];
const HANDLES = PRODUCT_DEFS.map(({ handle }) => handle);

/** The category tree, as the catalogue answers it: one row each, a tree by `parentId`. */
export const DEMO_CATEGORIES: readonly CategoryRow[] = [
  { id: 'things', slug: 'things', title: 'Things', parentId: null },
  { id: 'small-things', slug: 'small-things', title: 'Small things', parentId: 'things' },
];

export const RELATED_HANDLES = HANDLES;
export const DEFAULT_RECENTLY_VIEWED = HANDLES.slice(0, 2);
export const BEST_SELLER_HANDLES = HANDLES.slice(0, 3);

const collection = (handle: string, title: string, productCount: number) => ({
  handle,
  title,
  description: null,
  image: null,
  productCount,
});
export const COLLECTIONS: Record<string, StorefrontCollectionInfo> = {
  everything: collection('everything', 'Everything', HANDLES.length),
  'best-sellers': collection('best-sellers', 'Best sellers', BEST_SELLER_HANDLES.length),
};
/** What a reference field stores, when Studio has only the id of a collection. */
export const COLLECTION_HANDLES_BY_ID: Record<string, string> = {
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a02': 'everything',
};

const line = (def: DemoProductDef, quantity: number): StorefrontCartLine => ({
  id: `line-${def.handle}`,
  productId: def.handle,
  variantId: def.variantId,
  title: def.title,
  url: `/products/${def.handle}`,
  variantLabel: '',
  quantity,
  unitPrice: def.amount,
  lineTotal: def.amount * quantity,
  image: demoImage(productPhotos(def.handle)[0], def.title),
  max: null,
});
export const DEMO_CART_LINES = [line(PRODUCT_DEFS[0]!, 1), line(PRODUCT_DEFS[1]!, 2)];

/** The order of the order pages. */
export const ORDER_LINES = DEMO_CART_LINES;
export const ORDER_TOTALS: StorefrontCartTotals = {
  subtotal: 160,
  discount: null,
  shipping: 0,
  tax: 0,
  total: 160,
};
export const ORDER_SHIPPING_ADDRESS = ['Maren Holt', '1 Example Street', '1000 Exampletown'];
export const ORDER_PAYMENT = { brand: 'Visa', last4: '4242' };
export const ORDER_TRACKING_NUMBER = '0000 0000 0000';
export const ORDER_TRACKING_URL = 'https://example.com/track';
export const ORDER_CARRIER = 'The post';

/** What the search finds beside products. */
export const JOURNAL_ARTICLES: StorefrontSearchResponse['articles'] = [];
export const JOURNAL_PAGES: StorefrontSearchResponse['pages'] = [];
/** What a shopper would type for each product above, in the same order: for "did you mean". */
export const SEARCH_TERMS = PRODUCT_DEFS.map(({ title }) => title.toLowerCase());

export const DEMO_COMMERCE: StorefrontCommerce = {
  currency: 'EUR',
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
};
export const DEMO_STORE_AMOUNTS: StoreAmounts = { freeShippingThreshold: { EUR: 10000 } };
