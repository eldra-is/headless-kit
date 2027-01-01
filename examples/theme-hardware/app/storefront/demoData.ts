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
 * The made-up hardware store of this theme's stories, tests and previews (`./demo.ts` sells it). Only
 * data is here. Money is in major units (`./types.ts`): Icelandic krónur, tax included.
 */

/** What the demo says of its shop, and which of the products and collections below it opens with. */
export const DEMO_STORE = {
  name: 'Nagli og fjöl',
  maker: 'Nagli og fjöl',
  freeShippingThreshold: 15000,
  flatShipping: 990,
  orderNumber: '10482',
  productHandle: 'snow-shovel',
  collectionHandle: 'january-offers',
  bestSellers: 'january-offers',
  /** What Storybook searches for, and the category its category page shows. */
  searchQuery: 'pliers',
  categoryPath: 'tools',
};

const SIZES: Record<string, [number, number]> = {
  adjustable: [700, 924],
  'snowshovel-2': [1200, 1500],
};

export function demoImage(src: string, alt: string): StorefrontMedia {
  const [width, height] = SIZES[src.split('/').at(-1)!.replace('.webp', '')] ?? [800, 800];
  return { src, alt, width, height };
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
  photos: StorefrontMedia[];
  /** What a shopper picks on the product page, each value with its own price when it has one. */
  option: {
    label: string;
    values: Array<{ label: string; amount?: number; compareAt?: number }>;
  };
  description: string;
  /** What the list at the end of the description says: a name and a value. */
  facts: Array<[string, string]>;
}

const product = (
  handle: string,
  title: string,
  photo: string,
  category: string,
  amount: number,
  option: DemoProductDef['option'],
  description: string,
  facts: DemoProductDef['facts'],
  more: Partial<DemoProductDef> = {}
): DemoProductDef => ({
  handle,
  title,
  amount,
  stock: 'in',
  available: true,
  variantId: `${handle}::1`,
  category,
  photos: [demoImage(`/images/products/${photo}.webp`, title)],
  option,
  description,
  facts,
  ...more,
});
const one = (label: string, value: string): DemoProductDef['option'] => ({
  label,
  values: [{ label: value }],
});

export const PRODUCT_DEFS: DemoProductDef[] = [
  product(
    'rubber-mallet',
    'Rubber mallet',
    'mallet',
    'hammers',
    2490,
    one('Weight', '450 g'),
    'Hits hard without leaving a mark. One face is soft, the other firmer.',
    [
      ['Weight', '450 g'],
      ['Length', '32 cm'],
      ['Handle', 'Steel with a rubber grip'],
    ]
  ),
  product(
    'spirit-level',
    'Spirit level',
    'level',
    'measuring',
    3490,
    one('Length', '30 cm'),
    'A short level that fits in the toolbox. Three vials, for level, plumb and 45 degrees.',
    [
      ['Length', '30 cm'],
      ['Vials', '3'],
      ['Material', 'Aluminium'],
    ]
  ),
  product(
    'combination-pliers',
    'Combination pliers',
    'pliers',
    'pliers-and-wrenches',
    2990,
    one('Size', '180 mm'),
    'Grips, bends and cuts wire. The handles are soft and sit well in the hand.',
    [
      ['Length', '180 mm'],
      ['Cuts', 'Wire up to 2 mm'],
      ['Material', 'Hardened steel'],
    ]
  ),
  product(
    'screwdriver',
    'Screwdriver',
    'screwdriver',
    'screwdrivers',
    1290,
    {
      label: 'Type',
      values: [{ label: 'PH1' }, { label: 'PH2' }, { label: 'PH3' }],
    },
    'A thick handle that does not slip, and a magnetic tip that holds the screw.',
    [
      ['Type', 'Cross head'],
      ['Blade length', '100 mm'],
      ['Tip', 'Magnetic'],
    ]
  ),
  product(
    'tape-measure',
    'Tape measure',
    'tape',
    'measuring',
    1990,
    one('Length', '5 m'),
    'Five metres of tape that locks where you want it. A clip for the belt is on the back.',
    [
      ['Length', '5 m'],
      ['Tape width', '19 mm'],
      ['Marked in', 'Millimetres and centimetres'],
    ]
  ),
  product(
    'adjustable-wrench',
    'Adjustable wrench',
    'adjustable',
    'pliers-and-wrenches',
    3290,
    one('Size', '200 mm'),
    'One wrench for most nuts in the house. The jaw stays where you set it.',
    [
      ['Length', '200 mm'],
      ['Opens to', '24 mm'],
      ['Material', 'Chrome-plated steel'],
    ]
  ),
  product(
    'torch',
    'Torch',
    'flashlight',
    'lights',
    2990,
    one('Bulb', 'LED'),
    'A small torch with a strong beam. Takes ordinary batteries.',
    [
      ['Bulb', 'LED'],
      ['Batteries', '3 x AAA'],
      ['Length', '11 cm'],
      ['Takes', 'Rain and snow'],
    ],
    { compareAt: 3990 }
  ),
  product(
    'side-cutters',
    'Side cutters',
    'diagpliers',
    'pliers-and-wrenches',
    2490,
    one('Size', '160 mm'),
    'Cuts wire, cable ties and small nails close to the surface.',
    [
      ['Length', '160 mm'],
      ['Cuts', 'Copper up to 3 mm'],
      ['Material', 'Hardened steel'],
    ],
    { compareAt: 3290 }
  ),
  product(
    'hacksaw',
    'Hacksaw',
    'puksaw',
    'saws',
    1490,
    one('Blade', '15 cm blade'),
    'A small saw for metal and plastic pipes. The blade comes out with one turn.',
    [
      ['Blade', '15 cm'],
      ['Cuts', 'Metal and plastic'],
      ['Handle', 'Wood'],
    ],
    { compareAt: 1990 }
  ),
  product(
    'water-pump-pliers',
    'Water pump pliers',
    'waterpump',
    'pliers-and-wrenches',
    3990,
    one('Size', '250 mm'),
    'Wide jaws for pipes and large nuts. Seven positions, and the grip holds itself.',
    [
      ['Length', '250 mm'],
      ['Opens to', '46 mm'],
      ['Positions', '7'],
    ],
    { compareAt: 4990 }
  ),
  product(
    'wooden-stool',
    'Wooden stool',
    'stepstool',
    'stools-and-steps',
    6990,
    one('Material', 'Solid wood'),
    'A low stool to stand on or sit on. There is a hole in the side to carry it by.',
    [
      ['Height', '23 cm'],
      ['Holds', '120 kg'],
      ['Material', 'Solid wood, oiled'],
      ['Weight', '2.1 kg'],
    ],
    { compareAt: 8990 }
  ),
  product(
    'snow-shovel',
    'Snow shovel',
    'snowshovel',
    'snow-shovels',
    4990,
    {
      label: 'Length',
      values: [{ label: '120 cm' }, { label: '140 cm', amount: 5990, compareAt: 7990 }],
    },
    'A light shovel that copes well with wet snow. The blade is flexible plastic that does not crack in frost or scratch paving or decking.',
    [
      ['Blade width', '46 cm'],
      ['Length', '120 or 140 cm'],
      ['Weight', '1.4 kg'],
      ['Material', 'Plastic and aluminium'],
      ['Colour', 'Orange'],
    ],
    {
      compareAt: 6990,
      photos: [
        demoImage('/images/products/snowshovel.webp', 'Orange snow shovel with a D handle'),
        demoImage('/images/products/snowshovel-2.webp', 'The shovel standing against a stone wall'),
      ],
    }
  ),
];

const category = (slug: string, title: string, parentId: string | null = null): CategoryRow => ({
  id: slug,
  slug,
  title,
  parentId,
});
/** The category tree, as the catalogue answers it: one row each, a tree by `parentId`. */
export const DEMO_CATEGORIES: readonly CategoryRow[] = [
  category('tools', 'Tools'),
  category('hammers', 'Hammers', 'tools'),
  category('pliers-and-wrenches', 'Pliers and wrenches', 'tools'),
  category('screwdrivers', 'Screwdrivers', 'tools'),
  category('saws', 'Saws', 'tools'),
  category('measuring', 'Measuring', 'tools'),
  category('lights', 'Lights', 'tools'),
  category('garden', 'Garden'),
  category('snow-shovels', 'Snow shovels', 'garden'),
  category('pots', 'Pots', 'garden'),
  category('home', 'Home'),
  category('stools-and-steps', 'Stools and steps', 'home'),
];

const OFFERS = [
  'torch',
  'wooden-stool',
  'side-cutters',
  'hacksaw',
  'water-pump-pliers',
  'snow-shovel',
];
export const RELATED_HANDLES = [
  'wooden-stool',
  'torch',
  'rubber-mallet',
  'water-pump-pliers',
  'spirit-level',
  'hacksaw',
];
export const DEFAULT_RECENTLY_VIEWED = ['snow-shovel', 'torch'];
export const BEST_SELLER_HANDLES = OFFERS;
/** The products of each collection, in the order to show them. */
export const COLLECTION_PRODUCTS: Record<string, string[]> = {
  'january-offers': OFFERS,
  everything: PRODUCT_DEFS.map(({ handle }) => handle),
};

const collection = (handle: string, title: string): StorefrontCollectionInfo => ({
  handle,
  title,
  description: null,
  image: null,
  productCount: COLLECTION_PRODUCTS[handle]!.length,
});
export const COLLECTIONS: Record<string, StorefrontCollectionInfo> = {
  'january-offers': collection('january-offers', 'January offers'),
  everything: collection('everything', 'All products'),
};
/** What a reference field stores, when Studio has only the id of a collection. */
export const COLLECTION_HANDLES_BY_ID: Record<string, string> = {
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a02': 'january-offers',
};

const line = (
  handle: string,
  quantity: number,
  option: DemoProductDef['option']['values'][number]
): StorefrontCartLine => {
  const def = PRODUCT_DEFS.find((candidate) => candidate.handle === handle)!;
  return {
    id: `line-${def.handle}`,
    productId: def.handle,
    variantId: def.variantId,
    title: def.title,
    url: `/products/${def.handle}`,
    variantLabel: option.label,
    quantity,
    unitPrice: def.amount,
    lineTotal: def.amount * quantity,
    image: def.photos[0]!,
    max: null,
  };
};
export const DEMO_CART_LINES = [
  line('snow-shovel', 1, { label: '120 cm' }),
  line('rubber-mallet', 1, { label: '450 g' }),
  line('torch', 2, { label: 'LED' }),
];

/** The order of the order pages. */
export const ORDER_LINES = DEMO_CART_LINES;
export const ORDER_TOTALS: StorefrontCartTotals = {
  subtotal: 13460,
  discount: null,
  shipping: 990,
  tax: 2797,
  total: 14450,
};
export const ORDER_SHIPPING_ADDRESS = ['Jóna Jónsdóttir', 'Dæmigata 1', '100 Reykjavík'];
export const ORDER_PAYMENT = { brand: 'Visa', last4: '4242' };
export const ORDER_TRACKING_NUMBER = '0000 0000 0000';
export const ORDER_TRACKING_URL = 'https://example.com/track';
export const ORDER_CARRIER = 'The post';

/** What the search finds beside products. */
export const JOURNAL_ARTICLES: StorefrontSearchResponse['articles'] = [];
export const JOURNAL_PAGES: StorefrontSearchResponse['pages'] = [];
/** What a shopper would type for each product above, in the same order: for "did you mean". */
export const SEARCH_TERMS = PRODUCT_DEFS.map(({ title }) => title.toLowerCase());

/** How many of a variant each shop has, for the stock on the product page. */
export const SHOP_STOCK: Record<string, Array<{ name: string; quantity: number }>> = {
  'snow-shovel::1': [
    { name: 'Reykjavík', quantity: 12 },
    { name: 'Akureyri', quantity: 3 },
    { name: 'Selfoss', quantity: 0 },
  ],
};
export const DEFAULT_SHOP_STOCK = [
  { name: 'Reykjavík', quantity: 18 },
  { name: 'Akureyri', quantity: 9 },
  { name: 'Selfoss', quantity: 6 },
];

export const DEMO_COMMERCE: StorefrontCommerce = {
  currency: 'ISK',
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
};
export const DEMO_STORE_AMOUNTS: StoreAmounts = { freeShippingThreshold: { ISK: 15000 } };

/** The parts of a full product the page reads beside the list row: its options and variants. */
export function optionsOf(def: DemoProductDef): Pick<StorefrontProduct, 'options' | 'variants'> {
  const name = def.option.label.toLowerCase();
  return {
    options: [
      {
        name,
        label: def.option.label,
        kind: 'none',
        type: 'pills',
        values: def.option.values.map(({ label }) => ({
          value: label,
          label,
          available: def.available,
        })),
      },
    ],
    variants: def.option.values.map(({ label, amount, compareAt }, index) => ({
      sku: `${def.handle}-${index + 1}`,
      barcode: null,
      id: `${def.handle}::${index + 1}`,
      price: amount ?? def.amount,
      compareAt: compareAt ?? def.compareAt ?? null,
      stock: def.stock,
      options: { [name]: label },
      buyable: def.available,
      inventory: def.available ? 15 : 0,
    })),
  };
}

const textNode = (text: string, bold = false) => ({
  type: 'text',
  text,
  ...(bold ? { marks: [{ type: 'bold' }] } : {}),
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });

/** The description as the merchant writes it: a paragraph, then a list of facts. */
export function descriptionOf(def: DemoProductDef): StorefrontProduct['descriptionDoc'] {
  return {
    type: 'doc',
    content: [
      paragraph(textNode(def.description)),
      {
        type: 'bulletList',
        content: def.facts.map(([label, value]) => ({
          type: 'listItem',
          content: [paragraph(textNode(`${label}:`, true), textNode(` ${value}`))],
        })),
      },
    ],
  };
}
