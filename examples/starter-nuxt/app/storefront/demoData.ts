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
 * Northwind Goods, the fictional store the demo storefront (`./demo.ts`) sells for in Storybook and the
 * tests: its products, categories, collections, past order, search words and cart. Only data is here,
 * so a theme shows its blocks with a store of its own by replacing this file and nothing else. Money is
 * in major units (`./types.ts`).
 */

/** What the demo says about its shop, and which of the products and collections below it opens with. */
export const DEMO_STORE = {
  name: 'Northwind Goods',
  /** Who makes a product that says nothing of itself. */
  maker: "Northwind Goods' Portland studio",
  /** In the store's currency: free shipping over the first, this much below it. */
  freeShippingThreshold: 80,
  flatShipping: 6,
  orderNumber: 'NW-10482',
  productHandle: 'merino-crew-sweater',
  collectionHandle: 'winter-knitwear',
  /** The collection every product is in, the one a category's products are in, the curated one. */
  everythingCollection: 'the-winter-edit',
  categoryCollections: { knitwear: 'winter-knitwear' } as Record<string, string>,
  bestSellers: 'best-sellers',
  /** What Storybook searches for, and the category its category page shows. */
  searchQuery: 'linen',
  categoryPath: 'home/ceramics',
};

/**
 * The CC0 photos in `public/images/` (sources and authors in `public/images/CREDITS.md`), with
 * their pixel size so an image reserves its box before it loads.
 */
export const DEMO_PHOTOS = {
  bowl: [1120, 1400],
  'clay-hands': [1400, 933],
  'coffee-table': [1400, 933],
  cup: [1400, 952],
  'enamel-cups': [1400, 933],
  hero: [1400, 933],
  kitchen: [1400, 840],
  mug: [1400, 934],
  planters: [932, 1400],
  plates: [1400, 933],
  reading: [1400, 933],
  sweater: [1400, 933],
  terracotta: [1400, 933],
  throws: [1400, 910],
  vase: [835, 1400],
  wheel: [1400, 933],
  'yarn-tools': [1400, 933],
  yarn: [1400, 933],
} as const satisfies Record<string, readonly [number, number]>;

type DemoPhoto = keyof typeof DEMO_PHOTOS;

export function demoImage(photo: DemoPhoto, alt: string): StorefrontMedia {
  const [width, height] = DEMO_PHOTOS[photo];
  return { src: `/images/${photo}.webp`, alt, width, height };
}

/**
 * Each product's photo and two more for its gallery. The photos are stock pictures chosen to
 * sit near each product, not pictures of it: a real store's own product images replace them.
 */
export const PRODUCT_PHOTOS: Record<string, readonly [DemoPhoto, DemoPhoto, DemoPhoto]> = {
  'merino-crew-sweater': ['sweater', 'yarn', 'throws'],
  'fisherman-rib-cardigan': ['yarn-tools', 'sweater', 'reading'],
  'lambswool-throw-blanket': ['throws', 'reading', 'sweater'],
  'ribbed-lambswool-beanie': ['yarn', 'yarn-tools', 'sweater'],
  'linen-tea-towels-pair': ['enamel-cups', 'kitchen', 'cup'],
  'speckled-latte-mug': ['mug', 'coffee-table', 'cup'],
  'stoneware-dinner-plates-set-of-4': ['plates', 'kitchen', 'bowl'],
  'walnut-serving-board': ['kitchen', 'plates', 'coffee-table'],
  'hand-thrown-serving-bowl': ['bowl', 'clay-hands', 'wheel'],
  'glazed-milk-jug': ['hero', 'terracotta', 'vase'],
  'linen-napkins-set-of-4': ['cup', 'enamel-cups', 'kitchen'],
  'stonewashed-linen-throw': ['reading', 'throws', 'yarn'],
  'tall-bud-vase': ['vase', 'terracotta', 'coffee-table'],
  'celadon-tea-cup': ['cup', 'enamel-cups', 'kitchen'],
  'terracotta-planters': ['planters', 'terracotta', 'clay-hands'],
  'enamel-camp-cups-set-of-6': ['enamel-cups', 'kitchen', 'cup'],
};

export function productPhotos(handle: string): readonly [DemoPhoto, DemoPhoto, DemoPhoto] {
  return PRODUCT_PHOTOS[handle] ?? ['mug', 'plates', 'kitchen'];
}

export interface DemoProductDef {
  handle: string;
  title: string;
  amount: number;
  compareAt?: number;
  stock: 'in' | 'low' | 'out' | 'preorder';
  available: boolean;
  /**
   * The fixture's **variant** id for this product's first buyable variant. The product's own id is
   * its `handle` (`buildListItem` below): the two are different ids in the demo exactly as they are
   * in a real catalogue, so every path that has to send the pair — a cart add, above all — is
   * exercised here rather than passing by accident because one id stood in for both.
   */
  variantId: string;
  rating?: { value: number; count: number } | null;
  colours?: Array<{ name: string; swatch: string }>;
  /** The maker, as a real catalogue's brand would name it. */
  vendor?: string;
  /** New in: the card's "New" badge (`StorefrontProductListItem.isNew`). */
  isNew?: boolean;
  /**
   * Which `category` facet value this product sits under, and which `size` values it is made in
   * (apparel only). Neither is part of `StorefrontProductListItem` — a product *card* never shows
   * them — but `collectionProducts` needs them to answer a filtered request, which is what a real
   * backend does from the same underlying product data. `PRODUCT_ATTRIBUTES` below is the lookup.
   */
  category: string;
  sizes?: string[];
  /** What a shopper picks on the product page; without any the product has one variant. */
  options?: Array<Omit<StorefrontProduct['options'][number], 'type'>>;
  description?: string;
}

export const PRODUCT_DEFS: DemoProductDef[] = [
  {
    handle: 'merino-crew-sweater',
    vendor: 'Fell & Fleece',
    category: 'knitwear',
    sizes: ['xs', 's', 'm', 'l', 'xl'],
    title: 'Merino crew sweater',
    amount: 96,
    compareAt: 128,
    stock: 'in',
    available: true,
    variantId: 'merino-crew-sweater::oat::m',
    rating: { value: 4.5, count: 126 },
    colours: [
      { name: 'Oat', swatch: '#d8cbb0' },
      { name: 'Charcoal', swatch: '#3a3a3a' },
      { name: 'Clay', swatch: '#b5651d' },
      { name: 'Moss', swatch: '#6b7a4f' },
    ],
    // Colour is `color` with a colour on every value, so it draws swatches; size is `none`, a plain
    // list of values.
    options: [
      {
        name: 'colour',
        label: 'Colour',
        kind: 'color',
        values: [
          { value: 'oat', label: 'Oat', swatch: '#d8cbb0', available: true },
          {
            value: 'charcoal',
            label: 'Charcoal',
            swatch: '#3a3a3a',
            available: true,
          },
          { value: 'clay', label: 'Clay', swatch: '#b5651d', available: true },
          { value: 'moss', label: 'Moss', swatch: '#6b7a4f', available: false },
        ],
      },
      {
        name: 'size',
        label: 'Size',
        kind: 'none',
        values: [
          { value: 'xs', label: 'XS', available: true },
          { value: 's', label: 'S', available: true },
          { value: 'm', label: 'M', available: true },
          { value: 'l', label: 'L', available: true },
          { value: 'xl', label: 'XL', available: false },
        ],
      },
    ],
    description:
      'A relaxed crew knitted from extra-fine Merino in a family mill in Biella. Soft enough to wear next to skin, warm without the bulk.',
  },
  {
    handle: 'fisherman-rib-cardigan',
    isNew: true,
    vendor: 'Fell & Fleece',
    category: 'knitwear',
    sizes: ['xs', 's', 'm', 'l', 'xl'],
    title: 'Fisherman rib cardigan',
    amount: 164,
    stock: 'in',
    available: true,
    variantId: 'fisherman-rib-cardigan::natural::m',
  },
  {
    handle: 'lambswool-throw-blanket',
    isNew: true,
    vendor: 'Fell & Fleece',
    category: 'knitwear',
    title: 'Lambswool throw blanket',
    amount: 148,
    stock: 'in',
    available: true,
    variantId: 'lambswool-throw-blanket::default',
  },
  {
    handle: 'ribbed-lambswool-beanie',
    vendor: 'Fell & Fleece',
    category: 'knitwear',
    sizes: ['s', 'm', 'l'],
    title: 'Ribbed lambswool beanie',
    amount: 38,
    stock: 'in',
    available: true,
    variantId: 'ribbed-lambswool-beanie::default',
  },
  {
    handle: 'linen-tea-towels-pair',
    vendor: 'Linen Loft',
    category: 'kitchen',
    title: 'Linen tea towels, pair',
    amount: 24,
    stock: 'out',
    available: false,
    variantId: 'linen-tea-towels-pair::natural',
  },
  {
    handle: 'speckled-latte-mug',
    isNew: true,
    vendor: 'Kiln Lane',
    category: 'ceramics',
    title: 'Speckled latte mug',
    amount: 28,
    stock: 'in',
    available: true,
    variantId: 'speckled-latte-mug::clay',
    colours: [{ name: 'Clay', swatch: '#b5651d' }],
  },
  {
    handle: 'stoneware-dinner-plates-set-of-4',
    vendor: 'Studio Ash',
    category: 'ceramics',
    title: 'Stoneware dinner plates, set of 4',
    amount: 72,
    stock: 'in',
    available: true,
    variantId: 'stoneware-dinner-plates-set-of-4::default',
  },
  {
    handle: 'walnut-serving-board',
    vendor: 'Alder & Oak',
    category: 'kitchen',
    title: 'Walnut serving board',
    amount: 58,
    stock: 'in',
    available: true,
    variantId: 'walnut-serving-board::large',
  },
  {
    handle: 'hand-thrown-serving-bowl',
    vendor: 'Harbour Pottery',
    category: 'ceramics',
    title: 'Hand-thrown serving bowl',
    amount: 64,
    stock: 'in',
    available: true,
    variantId: 'hand-thrown-serving-bowl::default',
  },
  {
    handle: 'glazed-milk-jug',
    vendor: 'Harbour Pottery',
    category: 'ceramics',
    title: 'Glazed milk jug',
    amount: 34,
    stock: 'in',
    available: true,
    variantId: 'glazed-milk-jug::default',
  },
  {
    handle: 'linen-napkins-set-of-4',
    vendor: 'Linen Loft',
    category: 'kitchen',
    title: 'Linen napkins, set of 4',
    amount: 40,
    stock: 'in',
    available: true,
    variantId: 'linen-napkins-set-of-4::natural',
  },
  {
    handle: 'stonewashed-linen-throw',
    vendor: 'Linen Loft',
    category: 'knitwear',
    title: 'Stonewashed linen throw',
    amount: 118,
    stock: 'in',
    available: true,
    variantId: 'stonewashed-linen-throw::default',
  },
  // Four more ceramics, so a ceramics page shows eight different pieces as the design does rather
  // than four repeated. Appended, so every index above keeps its product.
  {
    handle: 'tall-bud-vase',
    vendor: 'Kiln Lane',
    category: 'ceramics',
    title: 'Tall bud vase',
    amount: 42,
    stock: 'in',
    available: true,
    variantId: 'tall-bud-vase::white',
    colours: [
      { name: 'White', swatch: '#f7f4ee' },
      { name: 'Spruce', swatch: '#1e4646' },
    ],
  },
  {
    handle: 'celadon-tea-cup',
    vendor: 'Kiln Lane',
    category: 'ceramics',
    title: 'Celadon tea cup',
    amount: 24,
    compareAt: 32,
    stock: 'in',
    available: true,
    variantId: 'celadon-tea-cup::celadon',
    colours: [{ name: 'Celadon', swatch: '#8fc4b1' }],
  },
  {
    handle: 'terracotta-planters',
    vendor: 'Harbour Pottery',
    category: 'ceramics',
    title: 'Terracotta planters',
    amount: 36,
    stock: 'in',
    available: true,
    variantId: 'terracotta-planters::default',
  },
  {
    handle: 'enamel-camp-cups-set-of-6',
    vendor: 'Studio Ash',
    category: 'ceramics',
    title: 'Enamel camp cups, set of 6',
    amount: 48,
    stock: 'out',
    available: false,
    variantId: 'enamel-camp-cups-set-of-6::default',
  },
];

/**
 * The filterable/sortable attributes of one product, keyed by the *item* handle — including the
 * suffixed clones `buildCollectionItems` makes (`merino-crew-sweater-2`), whose handles cannot be
 * mapped back to a def by string surgery (`stoneware-dinner-plates-set-of-4` already ends in a
 * number). Populated as items are built, which is why every item is created through
 * `buildListItem`/`buildCollectionItems` and never by hand.
 */
/**
 * **The fixture's category tree**, in the shape `GET /catalog/v1/categories` answers: one row per
 * category, a tree by `parentId`.
 *
 * Three levels and one shallow branch on purpose, because that is the shape a real store has and
 * the shape every feature needs to be exercised at all: `Homeware` holds `Ceramics` and `Kitchen`,
 * `Ceramics` holds five empty children (its page's strip), while `Knitwear` is a root with nothing
 * under it. So a product page's trail is two crumbs for a mug
 * (`Homeware / Ceramics`) and one for a sweater (`Knitwear`), and the collection grid's category
 * group draws one parent row with two indented children beside one plain row — with `Homeware`
 * itself counting nothing directly, which is exactly the parent a flat facet never names.
 *
 * The root is titled **Homeware** rather than "Home", which it was until the category page existed:
 * its own page's breadcrumb starts at the site's `Home` crumb, and a trail reading "Home › Home ›
 * Ceramics" is a fixture that teaches the wrong thing. The slug is untouched, so every path and
 * every `?category=` value in the fixtures is the same.
 *
 * Ids are the slugs here. The demo keeps product ids and variant ids deliberately distinct (see
 * `DemoProductDef.variantId`) because a *request* sends both and they must not pass by accident; a
 * category id is only ever looked up against this list, so a readable id is worth more than a fake
 * uuid — and every lookup that matters (`categoryTrailFor`, `ancestorsOf`) keys on ids either way.
 */
export const DEMO_CATEGORIES: readonly CategoryRow[] = [
  { id: 'home', slug: 'home', title: 'Homeware', parentId: null },
  { id: 'knitwear', slug: 'knitwear', title: 'Knitwear', parentId: null },
  { id: 'ceramics', slug: 'ceramics', title: 'Ceramics', parentId: 'home' },
  { id: 'kitchen', slug: 'kitchen', title: 'Kitchen', parentId: 'home' },
  // Ceramics' own children, so the category page's strip under the title has something to show
  // (the design's "All ceramics · Mugs and cups · …" row). No product is filed under them: every
  // ceramic piece sits on `ceramics` itself, so they count nothing and the facet never names them.
  {
    id: 'mugs-and-cups',
    slug: 'mugs-and-cups',
    title: 'Mugs and cups',
    parentId: 'ceramics',
  },
  { id: 'bowls', slug: 'bowls', title: 'Bowls', parentId: 'ceramics' },
  {
    id: 'plates-and-platters',
    slug: 'plates-and-platters',
    title: 'Plates and platters',
    parentId: 'ceramics',
  },
  { id: 'vases', slug: 'vases', title: 'Vases', parentId: 'ceramics' },
  {
    id: 'gift-sets',
    slug: 'gift-sets',
    title: 'Gift sets',
    parentId: 'ceramics',
  },
];

/** "You may also like" (`product-carousel`'s `related` variant default content). */
export const RELATED_HANDLES = [
  'fisherman-rib-cardigan',
  'ribbed-lambswool-beanie',
  'lambswool-throw-blanket',
  'merino-crew-sweater',
  'speckled-latte-mug',
  'hand-thrown-serving-bowl',
  'walnut-serving-board',
];
/** `product-carousel`'s `recently-viewed` variant default content. */
export const DEFAULT_RECENTLY_VIEWED = [
  'speckled-latte-mug',
  'stoneware-dinner-plates-set-of-4',
  'linen-tea-towels-pair',
  'glazed-milk-jug',
  'ribbed-lambswool-beanie',
  'hand-thrown-serving-bowl',
];

/** A curated subset of `PRODUCTS`, not a slice by position — see the `best-sellers` entry below. */
export const BEST_SELLER_HANDLES = [
  'merino-crew-sweater',
  'speckled-latte-mug',
  'walnut-serving-board',
  'hand-thrown-serving-bowl',
  'stoneware-dinner-plates-set-of-4',
  'ribbed-lambswool-beanie',
];
export const COLLECTIONS: Record<string, StorefrontCollectionInfo> = {
  'winter-knitwear': {
    handle: 'winter-knitwear',
    title: 'Winter knitwear',
    description:
      'Heavy-gauge knits for the coldest months, from our Portland studio and two family mills in Biella and the Scottish Borders.',
    image: demoImage('sweater', 'Winter knitwear'),
    productCount: 48,
  },
  'the-winter-edit': {
    handle: 'the-winter-edit',
    title: 'The winter edit',
    description:
      'Heavy-gauge knits, stoneware for slow breakfasts and kitchen goods for the cold months, from our Portland studio and two family mills in Biella and the Scottish Borders.',
    image: demoImage('throws', 'The winter edit'),
    productCount: 48,
  },
  /**
   * `search`'s own `noResultsCollection` mock value (`blocks/search/mock.json`) — "Customers love
   * these" on the no-results page (spec `02-blocks.md` "Search results page" → Default content:
   * "Merino crew sweater, Speckled latte mug"), those two first so a `.slice(0, 4)` still leads
   * with them.
   */
  'best-sellers': {
    handle: 'best-sellers',
    title: 'Best sellers',
    description: 'The Northwind pieces shoppers reach for again and again.',
    image: demoImage('mug', 'Best sellers'),
    productCount: BEST_SELLER_HANDLES.length,
  },
};

/**
 * The demo's catalog collection ids — what a CMS `reference` field stores when an
 * author picks a collection in Studio, and all a page builder draft overlay or a
 * depth-0 read hands a block. Keyed by id so `collectionProducts({ id })`
 * resolves to the handle the rest of this fixture is keyed by, which is exactly
 * what the real gateway does (`gateway.ts`'s `resolveCollectionSlug`). An id
 * nobody here knows resolves to nothing, like any other unknown collection.
 */
export const COLLECTION_HANDLES_BY_ID: Record<string, string> = {
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a01': 'winter-knitwear',
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a02': 'the-winter-edit',
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a03': 'best-sellers',
};

export const ORDER_LINES: StorefrontCartLine[] = [
  {
    id: 'nw-10482-1',
    productId: 'fell-crew-sweater',
    variantId: 'fell-crew-sweater::oatmeal::m',
    title: 'Fell crew sweater',
    url: '/products/fell-crew-sweater',
    variantLabel: 'Oatmeal / M',
    quantity: 1,
    unitPrice: 148,
    lineTotal: 148,
    image: demoImage('sweater', 'Fell crew sweater'),
    max: null,
  },
  {
    id: 'nw-10482-2',
    productId: 'everyday-mug',
    variantId: 'everyday-mug::fjord::350ml',
    title: 'Everyday mug',
    url: '/products/everyday-mug',
    variantLabel: 'Fjord / 350 ml',
    quantity: 2,
    unitPrice: 32,
    lineTotal: 64,
    image: demoImage('cup', 'Everyday mug'),
    max: null,
  },
  {
    id: 'nw-10482-3',
    productId: 'linen-tea-towels-set-of-2',
    variantId: 'linen-tea-towels-set-of-2::sage',
    title: 'Linen tea towels, set of 2',
    url: '/products/linen-tea-towels-set-of-2',
    variantLabel: 'Sage',
    quantity: 1,
    unitPrice: 32,
    lineTotal: 32,
    image: demoImage('enamel-cups', 'Linen tea towels, set of 2'),
    max: null,
  },
];

export const ORDER_TOTALS: StorefrontCartTotals = {
  subtotal: 244,
  discount: null,
  shipping: 0,
  tax: 19.52,
  total: 263.52,
};

export const ORDER_SHIPPING_ADDRESS = [
  'Maren Holt',
  '214 Linden Street, Apt 3B',
  'Portland, OR 97209',
  'United States',
];

export const ORDER_PAYMENT = { brand: 'Visa', last4: '4242' };
export const ORDER_TRACKING_NUMBER = '1Z 999 AA1 01 2345 6784';
export const ORDER_TRACKING_URL = 'https://www.ups.com/track?tracknum=1Z999AA10123456784';
export const ORDER_CARRIER = 'UPS Standard';

export const JOURNAL_ARTICLES: StorefrontSearchResponse['articles'] = [
  {
    title: 'How to wash and store linen',
    href: '/journal/how-to-wash-and-store-linen',
    category: 'Care guide',
    readingTime: '4 min read',
    image: demoImage('throws', 'How to wash and store linen'),
  },
  {
    title: 'Linen vs. cotton for the kitchen',
    href: '/journal/linen-vs-cotton-for-the-kitchen',
    category: 'Journal',
    readingTime: '6 min read',
    image: demoImage('kitchen', 'Linen vs. cotton for the kitchen'),
  },
  {
    title: 'A visit to the Kortrijk flax mill',
    href: '/journal/a-visit-to-the-kortrijk-flax-mill',
    category: 'Journal',
    readingTime: '8 min read',
    image: demoImage('yarn-tools', 'A visit to the Kortrijk flax mill'),
  },
];

export const JOURNAL_PAGES: StorefrontSearchResponse['pages'] = [
  {
    title: 'Care guide: linen & wool',
    href: '/pages/care',
    path: 'northwindgoods.com/pages/care',
    snippet: 'How to wash, dry and store our linen and wool pieces.',
  },
  {
    title: 'Materials',
    href: '/pages/materials',
    path: 'northwindgoods.com/pages/materials',
    snippet: 'Where our linen, wool and stoneware come from.',
  },
];

/**
 * Search-friendly aliases for `PRODUCT_DEFS`, in the same order — shorter than some titles
 * ("Linen napkins, set of 4" → "linen napkins") so a "did you mean" suggestion reads the way a
 * shopper would type it, not the full merchandising title.
 */
export const SEARCH_TERMS: string[] = [
  'merino crew sweater',
  'fisherman rib cardigan',
  'lambswool throw blanket',
  'ribbed lambswool beanie',
  'linen tea towels',
  'speckled latte mug',
  'stoneware dinner plates',
  'walnut serving board',
  'hand-thrown serving bowl',
  'glazed milk jug',
  'linen napkins',
  'stonewashed linen throw',
];

/**
 * The cart the `cart` block's own stories and specs render (spec `02-blocks.md` "Cart" →
 * "Default content": Merino crew sweater · Oat / M · $96.00, Speckled latte mug · Clay · $28.00
 * each × 2, Walnut serving board · Large, 45 cm · $58.00 — $210.00, over the $80 free-shipping
 * threshold). Seeded through `createDemoStorefront({ cartLines })`: the demo cart is empty by
 * default, the same as a real shopper's first visit, so nothing else changes by this existing.
 */
export const DEMO_CART_LINES: StorefrontCartLine[] = [
  {
    id: 'demo-cart-1',
    productId: 'merino-crew-sweater',
    variantId: 'merino-crew-sweater::oat::m',
    title: 'Merino crew sweater',
    url: '/products/merino-crew-sweater',
    variantLabel: 'Oat / M',
    quantity: 1,
    unitPrice: 96,
    lineTotal: 96,
    image: demoImage('sweater', 'Merino crew sweater'),
    max: null,
  },
  {
    id: 'demo-cart-2',
    productId: 'speckled-latte-mug',
    variantId: 'speckled-latte-mug::clay',
    title: 'Speckled latte mug',
    url: '/products/speckled-latte-mug',
    variantLabel: 'Clay',
    quantity: 2,
    unitPrice: 28,
    lineTotal: 56,
    image: demoImage('mug', 'Speckled latte mug'),
    max: null,
  },
  {
    id: 'demo-cart-3',
    productId: 'walnut-serving-board',
    variantId: 'walnut-serving-board::large',
    title: 'Walnut serving board',
    url: '/products/walnut-serving-board',
    variantLabel: 'Large, 45 cm',
    quantity: 1,
    unitPrice: 58,
    lineTotal: 58,
    image: demoImage('kitchen', 'Walnut serving board'),
    max: null,
  },
];

/**
 * What the Northwind fixture sells in. Every amount in this file is a US dollar price and the demo
 * order quotes 8% sales tax on top of its subtotal (`ORDER_TOTALS`: 19.52 on 244), so the demo
 * store's own settings say exactly that. A spec or story that wants another currency — or a store
 * that publishes none — passes `createDemoStorefront({ commerce })`.
 */
export const DEMO_COMMERCE: StorefrontCommerce = {
  currency: 'USD',
  taxInclusivePricing: false,
  defaultTaxRate: 0.08,
};

/**
 * The demo store's own amounts for `⟦store …⟧` price tokens (`app/composables/usePriceTokens.ts`),
 * minor units per currency: free shipping over $80, the threshold the Northwind copy has always
 * quoted, with an amount of its own in each other currency a story might switch to.
 */
export const DEMO_STORE_AMOUNTS: StoreAmounts = {
  freeShippingThreshold: { USD: 8000, EUR: 7500, ISK: 15000 },
};
