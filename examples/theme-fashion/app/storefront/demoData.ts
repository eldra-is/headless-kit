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
 * The made-up clothing store of this theme's stories, tests and previews (`./demo.ts` sells it). Only
 * data is here. Money is in major units (`./types.ts`): Icelandic krónur, tax included.
 */

/** What the demo says of its shop, and which of the products and collections below it opens with. */
export const DEMO_STORE = {
  name: 'Rökkva',
  maker: 'Rökkva',
  orderNumber: '10482',
  productHandle: 'tigull-sweater',
  collectionHandle: 'new-in',
  bestSellers: 'new-in',
  /** What Storybook searches for, and the category its category page shows. */
  searchQuery: 'sweater',
  categoryPath: 'women',
};

const SIZES: Record<string, [number, number]> = {
  'black-shoes': [1920, 1275],
  'bobble-hat': [1920, 1280],
  'cable-knit': [1920, 1080],
  cardigan: [902, 1281],
  dunes: [1920, 1280],
  'folded-knit': [1920, 1280],
  'grey-knit': [560, 795],
  hat: [1920, 1581],
  'knit-coat': [1920, 1277],
  'look-boots': [600, 852],
  'look-shorts': [580, 826],
  men: [1920, 1372],
  rucksack: [1614, 1280],
  'shop-rail': [1920, 1280],
  'the-look': [1280, 1856],
  'waffle-knit': [1920, 1280],
  'weekend-bag': [1920, 1280],
  'wool-jacket': [1920, 1080],
};

export function demoImage(name: string, alt: string): StorefrontMedia {
  const [width, height] = SIZES[name]!;
  return { src: `/images/${name}.webp`, alt, width, height };
}

interface DemoValue {
  label: string;
  swatch?: string;
  soldOut?: boolean;
}
export interface DemoOption {
  label: string;
  values: DemoValue[];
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
  colours: Array<{ name: string; swatch: string }>;
  vendor?: string;
  isNew?: boolean;
  /** The id of a category below. */
  category: string;
  photos: StorefrontMedia[];
  options: DemoOption[];
  description: string;
  /** What is under “Material and care”. */
  care: string;
}

const COLOURS: Record<string, string> = {
  Camel: '#c9a27c',
  White: '#e9e4da',
  Charcoal: '#3b3836',
  Heather: '#8d6268',
  Midnight: '#2c3140',
  Linen: '#cdb696',
  Grey: '#8a8d91',
  Brown: '#6a4024',
  Black: '#17171a',
  Rust: '#b8682b',
  Moss: '#5b4a22',
};
const LETTERS = ['XS', 'S', 'M', 'L', 'XL'];
const ONE = ['One size'];

const product = (
  handle: string,
  title: string,
  amount: number,
  category: string,
  colours: string[],
  sizes: string[],
  photos: Array<[name: string, alt: string]>,
  description: string,
  care: string,
  more: Partial<DemoProductDef> & { soldOut?: string[] } = {}
): DemoProductDef => {
  const { soldOut = [], ...rest } = more;
  return {
    handle,
    title,
    amount,
    stock: 'in',
    available: true,
    variantId: `${handle}::1`,
    category,
    colours: colours.map((name) => ({ name, swatch: COLOURS[name]! })),
    photos: photos.map(([name, alt]) => demoImage(name, alt)),
    options: [
      { label: 'Colour', values: colours.map((label) => ({ label, swatch: COLOURS[label]! })) },
      {
        label: 'Size',
        values: sizes.map((label) => ({ label, soldOut: soldOut.includes(label) })),
      },
    ],
    description,
    care,
    ...rest,
  };
};

export const PRODUCT_DEFS: DemoProductDef[] = [
  product(
    'mjoll-cardigan-coat',
    'Mjöll cardigan coat',
    64990,
    'coats',
    ['Camel', 'White', 'Charcoal'],
    LETTERS,
    [['knit-coat', 'A light brown knitted coat and white mittens, in snow']],
    'A thick wool coat with a large hood. Cut wide, so a sweater fits under it.',
    '80% wool, 20% polyamide. Dry clean.'
  ),
  product(
    'lyng-wool-jacket',
    'Lyng wool jacket',
    89990,
    'jackets',
    ['Heather', 'Midnight'],
    ['48', '50', '52', '54', '56'],
    [['wool-jacket', 'A man in a heather red wool jacket']],
    'A light jacket of coarse wool. Two buttons and a soft shoulder.',
    '70% wool, 30% linen. Dry clean.'
  ),
  product(
    'vod-sweater',
    'Voð sweater',
    34990,
    'sweaters',
    ['Linen', 'Grey', 'Charcoal'],
    LETTERS,
    [['folded-knit', 'A light sweater on a wooden table']],
    'A soft sweater in a bell knit with a high collar.',
    '100% merino wool. Hand wash at 30 degrees.'
  ),
  product(
    'thoka-cable-sweater',
    'Þoka cable sweater',
    44990,
    'sweaters',
    ['Grey', 'White'],
    LETTERS,
    [['cable-knit', 'A woman in a grey cable sweater, seen from behind']],
    'A thick sweater with cables down the sleeves. Wide, and longer at the back.',
    '100% Icelandic wool. Hand wash at 30 degrees.'
  ),
  product(
    'gata-leather-shoes',
    'Gata leather shoes',
    49990,
    'shoes',
    ['Black', 'Brown'],
    ['41', '42', '43', '44', '45'],
    [['black-shoes', 'Black laced leather shoes']],
    'Laced leather shoes with a sewn sole that can be replaced.',
    'Calfskin, leather sole.'
  ),
  product(
    'mol-cardigan',
    'Möl cardigan',
    39990,
    'mens-knitwear',
    ['Grey', 'Midnight'],
    LETTERS,
    [['cardigan', 'A man in a grey cardigan']],
    'A buttoned cardigan with a shawl collar. Thick enough to be the outermost layer.',
    '80% wool, 20% polyamide. Hand wash.'
  ),
  product(
    'heidi-leather-bag',
    'Heiði leather bag',
    79990,
    'bags',
    ['Brown'],
    ONE,
    [['weekend-bag', 'A brown leather weekend bag on a wooden floor']],
    'A weekend bag that counts as hand luggage. The leather darkens with the years.',
    'Calfskin, cotton lining. 48 x 28 x 24 cm.'
  ),
  product(
    'tigull-sweater',
    'Tígull sweater',
    42990,
    'sweaters',
    ['Rust', 'Charcoal'],
    LETTERS,
    [
      [
        'the-look',
        'A sweater with large rust and white diamonds over light shorts, by a mountain lake',
      ],
      ['look-shorts', 'The sweater over light shorts'],
      ['look-boots', 'The whole outfit with high boots'],
    ],
    'A short sweater with large knitted diamonds. Soft and warm, with ribbing at the waist.',
    '70% wool, 30% alpaca. Hand wash at 30 degrees.',
    { soldOut: ['XL'] }
  ),
  product(
    'sandur-shorts',
    'Sandur shorts',
    21990,
    'trousers',
    ['White', 'Charcoal'],
    LETTERS,
    [['look-shorts', 'Light shorts with a turned-up hem']],
    'Shorts with a high waist and a wide turned-up hem.',
    '100% cotton. Wash at 40 degrees.'
  ),
  product(
    'ryd-leather-boots',
    'Ryð leather boots',
    84990,
    'shoes',
    ['Brown', 'Black'],
    ['37', '38', '39', '40', '41'],
    [['look-boots', 'High brown suede boots']],
    'High suede boots that reach over the knee. A low heel.',
    'Suede, leather lining, rubber sole.'
  ),
  product(
    'hrid-sweater',
    'Hríð sweater',
    38990,
    'sweaters',
    ['Grey', 'Linen', 'Midnight'],
    LETTERS,
    [['waffle-knit', 'A grey blue sweater in a waffle knit, up close']],
    'A long sweater in a waffle knit with long sleeves.',
    '50% wool, 50% cotton. Hand wash at 30 degrees.'
  ),
  product(
    'moda-sweater',
    'Móða sweater',
    24990,
    'sweaters',
    ['Grey', 'White'],
    LETTERS,
    [['grey-knit', 'A short grey sweater in a moss stitch']],
    'A short sweater in a moss stitch. The neck can be pulled out over the shoulder.',
    '60% cotton, 40% wool. Wash at 30 degrees.',
    { compareAt: 34990 }
  ),
  product(
    'drifa-beanie',
    'Drífa beanie',
    9990,
    'hats',
    ['Charcoal', 'White'],
    ONE,
    [['bobble-hat', 'A dark grey beanie with a bobble, seen from behind in snow']],
    'A warm beanie with a bobble and two white stripes.',
    '100% wool. Hand wash.'
  ),
  product(
    'strond-wool-coat',
    'Strönd wool coat',
    119990,
    'coats',
    ['Moss', 'Black'],
    LETTERS,
    [['dunes', 'A moss brown wool coat from the side, among lyme grass']],
    'A straight coat that reaches the thigh. The wool is felted and stops the wind.',
    '90% wool, 10% cashmere. Dry clean.'
  ),
  product(
    'borkur-hat',
    'Börkur hat',
    24990,
    'hats',
    ['Brown', 'Black'],
    ['56', '58', '60'],
    [['hat', 'A man in a brown felt hat, seen from behind']],
    'A felt hat with a soft brim and a band of the same cloth.',
    '100% wool felt. Brush with a soft brush.'
  ),
  product(
    'ferd-rucksack',
    'Ferð rucksack',
    69990,
    'bags',
    ['Brown'],
    ONE,
    [['rucksack', 'A brown leather rucksack in the hand of a man']],
    'A leather rucksack with room for a laptop and a change of clothes.',
    'Calfskin, cotton lining. 42 x 30 x 14 cm.',
    { stock: 'out', available: false }
  ),
];

/** One of every kind a product comes in. */
function kindsOf({ options }: DemoProductDef): DemoValue[][] {
  return options.reduce<DemoValue[][]>(
    (kinds, { values }) => kinds.flatMap((kind) => values.map((value) => [...kind, value])),
    [[]]
  );
}
export const optionKey = (label: string): string => label.toLowerCase();

export function optionsOf(def: DemoProductDef): Pick<StorefrontProduct, 'options' | 'variants'> {
  return {
    options: def.options.map(({ label, values }) => ({
      name: optionKey(label),
      label,
      kind: label === 'Colour' ? 'color' : 'none',
      type: label === 'Colour' ? 'swatches' : 'pills',
      values: values.map((value) => ({
        value: value.label,
        label: value.label,
        ...(value.swatch ? { swatch: value.swatch } : {}),
        available: def.available && value.soldOut !== true,
      })),
    })),
    variants: kindsOf(def).map((kind, index) => {
      const buyable = def.available && kind.every(({ soldOut }) => soldOut !== true);
      return {
        sku: `${def.handle}-${index + 1}`,
        barcode: null,
        id: `${def.handle}::${index + 1}`,
        price: def.amount,
        compareAt: def.compareAt ?? null,
        stock: buyable ? def.stock : 'out',
        options: Object.fromEntries(
          def.options.map(({ label }, at) => [optionKey(label), kind[at]!.label])
        ),
        buyable,
        inventory: buyable ? 15 : 0,
      };
    }),
  };
}

const text = (words: string) => ({ type: 'text', text: words });

/** The description as the merchant writes it: a paragraph, then a heading and what belongs to it. */
export function descriptionOf(def: DemoProductDef): StorefrontProduct['descriptionDoc'] {
  return {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [text(def.description)] },
      { type: 'heading', attrs: { level: 2 }, content: [text('Material and care')] },
      { type: 'paragraph', content: [text(def.care)] },
    ],
  };
}

const category = (slug: string, title: string, parentId: string | null = null): CategoryRow => ({
  id: slug,
  slug,
  title,
  parentId,
});
/** The category tree, as the catalogue answers it: one row each, a tree by `parentId`. */
export const DEMO_CATEGORIES: readonly CategoryRow[] = [
  category('women', 'Women'),
  category('sweaters', 'Sweaters', 'women'),
  category('coats', 'Coats', 'women'),
  category('trousers', 'Trousers', 'women'),
  category('men', 'Men'),
  category('jackets', 'Jackets', 'men'),
  category('mens-knitwear', 'Knitwear', 'men'),
  category('accessories', 'Accessories'),
  category('shoes', 'Shoes', 'accessories'),
  category('hats', 'Hats', 'accessories'),
  category('bags', 'Bags', 'accessories'),
];

export const RELATED_HANDLES = [
  'strond-wool-coat',
  'sandur-shorts',
  'mjoll-cardigan-coat',
  'hrid-sweater',
  'moda-sweater',
];
export const DEFAULT_RECENTLY_VIEWED = ['tigull-sweater', 'strond-wool-coat'];
/** The products of each collection, in the order to show them. */
export const COLLECTION_PRODUCTS: Record<string, string[]> = {
  'new-in': [
    'mjoll-cardigan-coat',
    'lyng-wool-jacket',
    'vod-sweater',
    'thoka-cable-sweater',
    'gata-leather-shoes',
    'mol-cardigan',
    'heidi-leather-bag',
    'hrid-sweater',
  ],
  winter: [
    'strond-wool-coat',
    'mjoll-cardigan-coat',
    'hrid-sweater',
    'tigull-sweater',
    'sandur-shorts',
    'ryd-leather-boots',
    'thoka-cable-sweater',
    'lyng-wool-jacket',
    'borkur-hat',
  ],
  'wear-it-with': [
    'strond-wool-coat',
    'sandur-shorts',
    'mjoll-cardigan-coat',
    'hrid-sweater',
    'moda-sweater',
  ],
};
export const BEST_SELLER_HANDLES = COLLECTION_PRODUCTS['new-in']!;

const collection = (handle: string, title: string): StorefrontCollectionInfo => ({
  handle,
  title,
  description: null,
  image: null,
  productCount: COLLECTION_PRODUCTS[handle]!.length,
});
export const COLLECTIONS: Record<string, StorefrontCollectionInfo> = {
  'new-in': collection('new-in', 'New'),
  winter: collection('winter', 'Winter'),
  'wear-it-with': collection('wear-it-with', 'Wear it with'),
};
/** What a reference field stores, when Studio has only the id of a collection. */
export const COLLECTION_HANDLES_BY_ID: Record<string, string> = {
  '2f1b8d54-0d3a-4a6f-9a0b-7f6c1d2e3a02': 'new-in',
};

const line = (handle: string, quantity: number): StorefrontCartLine => {
  const def = PRODUCT_DEFS.find((candidate) => candidate.handle === handle)!;
  return {
    id: `line-${def.handle}`,
    productId: def.handle,
    variantId: def.variantId,
    title: def.title,
    url: `/products/${def.handle}`,
    variantLabel: def.options.map(({ values }) => values[0]!.label).join(', '),
    quantity,
    unitPrice: def.amount,
    lineTotal: def.amount * quantity,
    image: def.photos[0]!,
    max: null,
  };
};
export const DEMO_CART_LINES = [line('mjoll-cardigan-coat', 1), line('drifa-beanie', 2)];

/** The order of the order pages. */
export const ORDER_LINES = DEMO_CART_LINES;
export const ORDER_TOTALS: StorefrontCartTotals = {
  subtotal: 84970,
  discount: null,
  shipping: 0,
  tax: 16446,
  total: 84970,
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

export const DEMO_COMMERCE: StorefrontCommerce = {
  currency: 'ISK',
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
};
export const DEMO_STORE_AMOUNTS: StoreAmounts = { freeShippingThreshold: { ISK: 15000 } };
