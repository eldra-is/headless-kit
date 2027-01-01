import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import type { CategoryRow } from './categories';
import type { PlaceStock } from './shopReads';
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
 * The made-up computer store of this theme's stories, tests and previews (`./demo.ts` sells it). Only
 * data is here. Money is in major units (`./types.ts`): Icelandic krónur, tax included.
 */

/** What the demo says of its shop, and which of the products and collections below it opens with. */
export const DEMO_STORE = {
  name: 'Gagnavík',
  maker: 'Gagnavík',
  freeShippingThreshold: 15000,
  flatShipping: 990,
  orderNumber: '10482',
  productHandle: 'skerva-blaer-15',
  collectionHandle: 'new-in',
  bestSellers: 'new-in',
  /** What Storybook searches for, and the category its category page shows. */
  searchQuery: 'Ómur',
  categoryPath: 'sound',
  /** What its compare page compares. */
  compared: ['skerva-blaer-15', 'skerva-blaer-13', 'norrin-vari-14'],
};

const SIZES: Record<string, [number, number]> = {
  cable: [820, 470],
  controller: [820, 333],
  graphics: [900, 574],
  'headphones-tan': [420, 290],
  headphones: [680, 760],
  keyboard: [900, 383],
  'laptop-open': [1000, 590],
  'laptop-small': [820, 528],
  laptop: [1000, 703],
  microphone: [324, 700],
  mouse: [640, 530],
  phone: [539, 674],
  sound: [960, 614],
  'speaker-dark': [900, 744],
  'speaker-orange': [900, 865],
  'speaker-round': [290, 290],
  study: [1800, 1079],
  work: [1500, 850],
};

export function demoImage(name: string, alt: string): StorefrontMedia {
  const [width, height] = SIZES[name]!;
  return { src: `/images/${name}.webp`, alt, width, height };
}

interface DemoValue {
  label: string;
  /** What this value adds to the price. */
  plus?: number;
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
  colours?: Array<{ name: string; swatch: string }>;
  vendor: string;
  isNew?: boolean;
  /** The id of a category below. */
  category: string;
  photos: StorefrontMedia[];
  options: DemoOption[];
  description: string;
  /** What the list at the end of the description says: a name and a value. */
  facts: Array<[string, string]>;
}

const option = (label: string, ...values: Array<string | DemoValue>): DemoOption => ({
  label,
  values: values.map((value) => (typeof value === 'string' ? { label: value } : value)),
});

const product = (
  handle: string,
  title: string,
  photo: string,
  category: string,
  amount: number,
  options: DemoOption[],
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
  vendor: title.split(' ')[0]!,
  category,
  photos: [demoImage(photo, title)],
  options,
  description,
  facts,
  ...more,
});

const SOUND_FACTS = (connection: string, weight: string): DemoProductDef['facts'] => [
  ['Connection', connection],
  ['Weight', weight],
  ['Warranty', '2 years'],
];

export const PRODUCT_DEFS: DemoProductDef[] = [
  product(
    'skerva-blaer-15',
    'Skerva Blær 15 G3 laptop',
    'laptop',
    'laptops',
    219990,
    [
      option('Screen', '15.4"'),
      option('Memory', '16 GB', { label: '32 GB', plus: 30000 }),
      option(
        'Storage',
        '512 GB',
        { label: '1 TB', plus: 20000 },
        { label: '2 TB', plus: 50000, soldOut: true }
      ),
    ],
    'A large, bright screen and a battery that lasts the working day.',
    [
      ['Screen', '15.4", 2880 x 1800'],
      ['Processor', '8 cores, 4.2 GHz'],
      ['Memory', '16 GB'],
      ['Storage', '512 GB SSD'],
      ['Graphics', 'Built in'],
      ['Battery', 'Up to 14 hours'],
      ['Weight', '1.8 kg'],
      ['Ports', '2 x USB-C, 1 x HDMI'],
      ['Wireless', 'Wi-Fi 6E, Bluetooth 5.3'],
      ['Keyboard', 'Icelandic, with backlight'],
    ],
    {
      photos: [
        demoImage('laptop', 'Skerva Blær 15 G3, open'),
        demoImage('study', 'The laptop on a wooden desk'),
      ],
    }
  ),
  product(
    'skerva-blaer-13',
    'Skerva Blær 13 G2 laptop',
    'laptop-small',
    'laptops',
    159990,
    [option('Screen', '13.3"'), option('Memory', '16 GB'), option('Storage', '256 GB')],
    'Light enough to carry everywhere, with a full-size keyboard.',
    [
      ['Screen', '13.3", 2560 x 1600'],
      ['Processor', '8 cores, 4.2 GHz'],
      ['Memory', '16 GB'],
      ['Storage', '256 GB SSD'],
      ['Graphics', 'Built in'],
      ['Battery', 'Up to 12 hours'],
      ['Weight', '1.4 kg'],
      ['Ports', '2 x USB-C'],
      ['Wireless', 'Wi-Fi 6E, Bluetooth 5.3'],
      ['Keyboard', 'Icelandic'],
    ],
    { compareAt: 189990 }
  ),
  product(
    'norrin-vari-14',
    'Norrin Vari 14 laptop',
    'laptop-open',
    'laptops',
    189990,
    [option('Screen', '14"'), option('Memory', '16 GB'), option('Storage', '512 GB')],
    'A thin laptop for school and for the office.',
    [
      ['Screen', '14", 1920 x 1200'],
      ['Processor', '6 cores, 4.0 GHz'],
      ['Memory', '16 GB'],
      ['Storage', '512 GB SSD'],
      ['Graphics', 'Built in'],
      ['Battery', 'Up to 10 hours'],
      ['Weight', '1.3 kg'],
      ['Ports', '2 x USB-C, 1 x USB-A'],
      ['Wireless', 'Wi-Fi 6E, Bluetooth 5.3'],
      ['Keyboard', 'Icelandic'],
    ]
  ),
  product(
    'lumvik-geisli-6',
    'Lumvik Geisli 6 phone',
    'phone',
    'phones',
    89990,
    [option('Screen', '6.1"'), option('Storage', '128 GB'), option('Colour', 'White')],
    'A phone with a good camera, and a battery that lasts until tomorrow.',
    [
      ['Screen', '6.1", 120 Hz'],
      ['Storage', '128 GB'],
      ['Battery', 'Up to 20 hours'],
      ['Weight', '172 g'],
    ]
  ),
  product(
    'norrin-gp4',
    'Norrin GP4 controller',
    'controller',
    'controllers',
    9990,
    [option('Connection', 'Wireless'), option('Colour', 'Black')],
    'Sits well in the hand and lasts 20 hours on one charge.',
    SOUND_FACTS('Bluetooth or USB-C', '220 g')
  ),
  product(
    'ternik-kt80',
    'Ternik KT80 keyboard',
    'keyboard',
    'keyboards-and-mice',
    12990,
    [option('Connection', 'Wireless'), option('Colour', 'White')],
    'Low keys that make little noise. Connects to three devices at once.',
    SOUND_FACTS('Bluetooth or USB-C', '480 g')
  ),
  product(
    'ternik-mt5',
    'Ternik MT5 mouse',
    'mouse',
    'keyboards-and-mice',
    6990,
    [option('Connection', 'Wired'), option('Colour', 'Black')],
    'A mouse with five buttons and a wheel that grips.',
    SOUND_FACTS('USB-A, 1.8 m', '95 g'),
    { compareAt: 8990 }
  ),
  product(
    'ternik-ht70',
    'Ternik HT70 headphones',
    'headphones-tan',
    'headphones',
    34990,
    [option('Connection', 'Wired'), option('Colour', 'Brown')],
    'Leather on metal, and a sound that is clear all the way down.',
    SOUND_FACTS('3.5 mm, 1.5 m', '210 g')
  ),
  product(
    'ternik-ht20',
    'Ternik HT20 headphones',
    'headphones',
    'headphones',
    14990,
    [option('Connection', 'Wired'), option('Colour', 'White')],
    'Light headphones that fold up and go in the bag.',
    SOUND_FACTS('3.5 mm, 1.2 m', '160 g')
  ),
  product(
    'omur-s1',
    'Ómur S1 speaker',
    'speaker-round',
    'speakers',
    8990,
    [option('Connection', 'Bluetooth'), option('Colour', 'Light grey')],
    'A small speaker that fills the kitchen.',
    SOUND_FACTS('Bluetooth 5.3', '310 g'),
    { compareAt: 11990 }
  ),
  product(
    'omur-s3',
    'Ómur S3 speaker',
    'speaker-orange',
    'speakers',
    24990,
    [option('Connection', 'Bluetooth'), option('Colour', 'Red')],
    'Plays in every direction, so it can stand in the middle of the table.',
    SOUND_FACTS('Bluetooth 5.3', '540 g')
  ),
  product(
    'omur-r2',
    'Ómur R2 speaker',
    'speaker-dark',
    'speakers',
    16990,
    [option('Connection', 'Wi-Fi'), option('Colour', 'Black')],
    'Put one in each room and play the same song in all of them.',
    SOUND_FACTS('Wi-Fi 5', '420 g')
  ),
  product(
    'omur-v9',
    'Ómur V9 microphone',
    'microphone',
    'microphones',
    17990,
    [option('Connection', 'Wired'), option('Colour', 'Gold')],
    'For the song, the podcast and the meeting.',
    SOUND_FACTS('XLR', '290 g'),
    { compareAt: 23990 }
  ),
  product(
    'ternik-c10',
    'Ternik C10 USB cable',
    'cable',
    'usb',
    2990,
    [option('Ends', 'USB-C to USB-A'), option('Length', '1 m')],
    'A cable for charging and for files.',
    SOUND_FACTS('USB-C to USB-A', '30 g')
  ),
  product(
    'voldar-g12',
    'Voldar G12 graphics card',
    'graphics',
    'graphics-cards',
    79990,
    [option('Memory', '12 GB'), option('Cooling', 'Two fans')],
    'Plays new games smoothly and stays quiet.',
    [
      ['Memory', '12 GB'],
      ['Ports', '3 x DisplayPort, 1 x HDMI'],
      ['Length', '27 cm'],
      ['Power', '220 W'],
    ],
    { compareAt: 99990 }
  ),
];

/** One of every kind a product comes in, with its own price. */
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
      kind: 'none',
      type: 'pills',
      values: values.map((value) => ({
        value: value.label,
        label: value.label,
        available: def.available && value.soldOut !== true,
      })),
    })),
    variants: kindsOf(def).map((kind, index) => {
      const plus = kind.reduce((sum, value) => sum + (value.plus ?? 0), 0);
      const buyable = def.available && kind.every(({ soldOut }) => soldOut !== true);
      return {
        sku: `${def.handle}-${index + 1}`,
        barcode: null,
        id: `${def.handle}::${index + 1}`,
        price: def.amount + plus,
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

const category = (slug: string, title: string, parentId: string | null = null): CategoryRow => ({
  id: slug,
  slug,
  title,
  parentId,
});
/** The category tree, as the catalogue answers it: one row each, a tree by `parentId`. */
export const DEMO_CATEGORIES: readonly CategoryRow[] = [
  category('laptops', 'Laptops'),
  category('for-school', 'For school', 'laptops'),
  category('for-work', 'For work', 'laptops'),
  category('bags-and-charging', 'Bags and charging', 'laptops'),
  category('phones', 'Phones'),
  category('games', 'Games'),
  category('controllers', 'Controllers', 'games'),
  category('keyboards-and-mice', 'Keyboards and mice', 'games'),
  category('sound', 'Sound'),
  category('speakers', 'Speakers', 'sound'),
  category('headphones', 'Headphones', 'sound'),
  category('microphones', 'Microphones', 'sound'),
  category('parts', 'Parts'),
  category('graphics-cards', 'Graphics cards', 'parts'),
  category('cables', 'Cables'),
  category('usb', 'USB', 'cables'),
];

export const RELATED_HANDLES = [
  'skerva-blaer-13',
  'norrin-vari-14',
  'ternik-mt5',
  'ternik-kt80',
  'ternik-ht20',
  'ternik-c10',
];
export const DEFAULT_RECENTLY_VIEWED = ['skerva-blaer-15', 'omur-s3'];
/** The products of each collection, in the order to show them. */
export const COLLECTION_PRODUCTS: Record<string, string[]> = {
  'new-in': [
    'skerva-blaer-15',
    'ternik-ht70',
    'omur-s3',
    'lumvik-geisli-6',
    'norrin-gp4',
    'norrin-vari-14',
    'ternik-c10',
  ],
  offers: ['voldar-g12', 'skerva-blaer-13', 'omur-v9', 'ternik-mt5', 'omur-s1'],
  sound: ['ternik-ht20', 'omur-r2', 'omur-v9', 'ternik-ht70', 'omur-s1', 'omur-s3'],
  'goes-well-with': [
    'ternik-mt5',
    'ternik-kt80',
    'ternik-ht20',
    'omur-r2',
    'omur-v9',
    'norrin-gp4',
  ],
  'home-office': ['norrin-vari-14', 'ternik-kt80', 'ternik-mt5', 'omur-r2', 'ternik-c10'],
  'laptops-for-school': ['skerva-blaer-13', 'norrin-vari-14', 'ternik-ht20', 'ternik-mt5'],
  'better-sound': ['omur-s3', 'ternik-ht70', 'omur-r2', 'omur-v9'],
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
  'new-in': collection('new-in', 'New products'),
  offers: collection('offers', 'Offers'),
  sound: collection('sound', 'Sound'),
  'goes-well-with': collection('goes-well-with', 'Goes well with'),
  'home-office': collection('home-office', 'The home office'),
  'laptops-for-school': collection('laptops-for-school', 'Laptops for school'),
  'better-sound': collection('better-sound', 'Better sound'),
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
export const DEMO_CART_LINES = [
  line('skerva-blaer-15', 1),
  line('ternik-ht70', 1),
  line('ternik-c10', 2),
];

/** The order of the order pages. */
export const ORDER_LINES = DEMO_CART_LINES;
export const ORDER_TOTALS: StorefrontCartTotals = {
  subtotal: 260960,
  discount: null,
  shipping: 0,
  tax: 50508,
  total: 260960,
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

/** What the places have of a variant: everything, but for two gaps in the largest laptop. */
export function placesOf(variantId: string): PlaceStock[] {
  const soldOut = PRODUCT_DEFS.some((def) =>
    (optionsOf(def).variants ?? []).some(({ id, buyable }) => id === variantId && !buyable)
  );
  const quantity = (many: number): number => (soldOut ? 0 : many);
  return [
    { id: 'web', name: 'Warehouse', isDefault: true, quantity: quantity(24) },
    { id: 'reykjavik', name: 'Reykjavík', isDefault: false, quantity: quantity(6) },
    {
      id: 'akureyri',
      name: 'Akureyri',
      isDefault: false,
      quantity: variantId.startsWith('skerva-blaer-15') ? 0 : quantity(4),
    },
  ];
}

export const DEMO_COMMERCE: StorefrontCommerce = {
  currency: 'ISK',
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
};
export const DEMO_STORE_AMOUNTS: StoreAmounts = { freeShippingThreshold: { ISK: 15000 } };
