import { describe, expect, it } from 'vitest';
import { catalogErrors, fillPhotos, seedErrors } from '../lib/demoFormat.mjs';

const text = (en, is) => ({ 'en-US': en, 'is-IS': is });
const prices = (ISK) => ({ ISK, EUR: 1, USD: 1, GBP: 1, DKK: 1, SEK: 1, NOK: 1 });
const higher = { ISK: 200, EUR: 2, USD: 2, GBP: 2, DKK: 2, SEK: 2, NOK: 2 };
const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');
const files = [{ name: 'mug.webp', bytes: webp }];
const credits = '| `mug.webp` | A mug | Someone | CC0 1.0 |';
const size = (key) => ({ key, name: text(key, key) });

const catalog = () => ({
  formatVersion: 1,
  locales: ['en-US', 'is-IS'],
  currencies: ['ISK', 'EUR', 'USD', 'GBP', 'DKK', 'SEK', 'NOK'],
  images: [{ key: 'mug', file: 'images/mug.webp', altText: text('A mug', 'Krús') }],
  brands: [{ key: 'maker', slug: 'demo-maker', name: 'Maker', description: text('Hi.', 'Hæ.') }],
  categories: [
    {
      key: 'cups',
      slug: 'demo-cups',
      title: text('Cups', 'Bollar'),
      description: text('Cups.', 'Bollar.'),
    },
  ],
  products: [
    {
      key: 'mug',
      slug: 'demo-mug',
      title: text('Mug', 'Krús'),
      description: text('A mug.', 'Krús.'),
      brand: 'maker',
      categories: ['cups'],
      weightGrams: 300,
      images: ['mug'],
      options: [
        { key: 'size', kind: 'none', name: text('Size', 'Stærð'), values: [size('s'), size('m')] },
      ],
      variants: ['s', 'm'].map((key) => ({
        sku: `DEMO-MUG-${key.toUpperCase()}`,
        options: { size: key },
        prices: prices(100),
        stock: 0,
      })),
    },
  ],
  collections: [
    {
      key: 'all',
      slug: 'demo-all',
      title: text('All', 'Allt'),
      description: text('All.', 'Allt.'),
      products: ['mug'],
    },
  ],
});
const errorsOf = (change, { images = files, credit = credits } = {}) => {
  const value = catalog();
  change?.(value);
  return catalogErrors(value, images, credit).join('\n');
};

describe('catalogErrors', () => {
  it('accepts a catalogue', () => {
    expect(errorsOf()).toBe('');
    expect(errorsOf((c) => (c.products[0].variants[0].compareAtPrices = higher))).toBe('');
  });

  it('accepts pictures alone, for the pages of a site that sells nothing', () => {
    const none = { brands: [], categories: [], products: [], collections: [] };
    expect(errorsOf((c) => Object.assign(c, none))).toBe('');
  });

  describe('a formatted description', () => {
    const doc = (...content) => ({ type: 'doc', content });
    const words = { type: 'text', text: 'Hand', marks: [{ type: 'bold' }] };
    const cell = { type: 'tableCell', content: [{ type: 'paragraph', content: [words] }] };
    const table = { type: 'table', content: [{ type: 'tableRow', content: [cell] }] };
    const withDoc = (en, is = doc(table)) =>
      errorsOf((c) => (c.products[0].descriptionDoc = { 'en-US': en, 'is-IS': is }));

    it('may be there, in every language', () => {
      expect(withDoc(doc(table, { type: 'paragraph' }))).toBe('');
      expect(errorsOf((c) => (c.products[0].descriptionDoc = { 'en-US': doc(table) }))).toMatch(
        /needs a document in/
      );
    });

    it.each([
      ['a picture', doc({ type: 'image' }), /has a image/],
      ['a link', doc({ type: 'text', text: 'a', marks: [{ type: 'link' }] }), /mark link/],
      ['nothing', doc(), /not a document/],
      ['plain text', 'Hand', /not a document/],
      ['64 KB', doc({ type: 'text', text: 'x'.repeat(65536) }), /64 KB/],
    ])('refuses %s', (_name, value, message) => {
      expect(withDoc(value)).toMatch(message);
    });
  });

  it.each([
    ['another format', (c) => (c.formatVersion = 2), /formatVersion/],
    ['a missing currency', (c) => c.currencies.pop(), /currencies/],
    ['a key nobody reads', (c) => (c.products[0].tags = []), /tags is not part/],
    ['a text in one language', (c) => delete c.products[0].title['is-IS'], /mug\.title/],
    ['two things with one key', (c) => (c.collections[0].key = 'mug'), /key something else has/],
    ['a slug a merchant could want', (c) => (c.products[0].slug = 'mug'), /demo-/],
    ['a brand that is not there', (c) => (c.products[0].brand = 'x'), /brands\/x/],
    ['a category that is not there', (c) => (c.products[0].categories = ['x']), /categories\/x/],
    ['a photo that is not there', (c) => (c.products[0].images = ['x']), /images\/x/],
    ['a product that is not there', (c) => (c.collections[0].products = ['x']), /products\/x/],
    ['a combination without a variant', (c) => c.products[0].variants.pop(), /one variant/],
    ['a colour without a swatch', (c) => (c.products[0].options[0].kind = 'color'), /swatch/],
    ['a SKU a merchant could want', (c) => (c.products[0].variants[0].sku = 'MUG'), /DEMO-/],
    [
      'a SKU twice',
      ({ products: [{ variants }] }) => (variants[1].sku = variants[0].sku),
      /SKU of another/,
    ],
    ['a price in some currencies', (c) => delete c.products[0].variants[0].prices.NOK, /every/],
    ['a price in decimals', (c) => (c.products[0].variants[0].prices.EUR = 1.5), /every/],
    [
      'a price before that is no higher',
      (c) => (c.products[0].variants[0].compareAtPrices = prices(100)),
      /above/,
    ],
    ['less than no stock', (c) => (c.products[0].variants[0].stock = -1), /stock/],
  ])('refuses %s', (_name, change, message) => {
    expect(errorsOf(change)).toMatch(message);
  });

  it('refuses a photo with no file, no licence, no entry, or that is no WebP', () => {
    expect(errorsOf(undefined, { images: [] })).toMatch(/no file images\/mug\.webp/);
    expect(errorsOf(undefined, { credit: '| `mug.webp` | CC BY 4.0 |' })).toMatch(/CC0 1\.0/);
    expect(errorsOf(undefined, { credit: '| `small-mug.webp` | CC0 1.0 |' })).toMatch(/CC0 1\.0/);
    expect(errorsOf(undefined, { images: [...files, { name: 'cat.webp', bytes: webp }] })).toMatch(
      /images\/cat\.webp is in no entry/
    );
    expect(
      errorsOf(undefined, { images: [{ name: 'mug.webp', bytes: Buffer.from('<svg/>') }] })
    ).toMatch(/not a WebP/);
  });
});

describe('seedErrors', () => {
  const seeds = (data) => ({
    formatVersion: 1,
    templates: [{ routePattern: '/products/:slug', blocks: [{ apiId: 'hero', data }] }],
    templateRoles: {},
    pageSeeds: [{ slug: 'about', title: 'About', blocks: [] }],
    contentPages: ['about'],
    pageTitles: { about: text('About', 'Um okkur') },
  });

  it('accepts links to the demo itself and photos of the catalogue', () => {
    const data = {
      image: { assetId: 'demo-photo:mug' },
      hrefs: [
        '/',
        '/about',
        '/about#team',
        '/products/demo-mug',
        '/categories/demo-cups',
        'https://eldra.is',
      ],
      sourceCollection: { _type: 'collection', slug: 'demo-all' },
    };
    expect(seedErrors(seeds(data), catalog())).toEqual([]);
  });

  it.each([
    ['a link that leads nowhere', { href: '/pages/help' }, /\/pages\/help leads nowhere/],
    ['a photo that is not there', { image: { assetId: 'demo-photo:cat' } }, /cat is no photo/],
    ['a photo where no photo goes', { alt: 'demo-photo:mug' }, /outside an assetId/],
    [
      'a collection that is not there',
      { source: { _type: 'collection', slug: 'winter' } },
      /collection winter/,
    ],
  ])('refuses %s', (_name, data, message) => {
    expect(seedErrors(seeds(data), catalog()).join('\n')).toMatch(message);
  });

  it('refuses a content page without a seed and a page without its titles', () => {
    expect(
      seedErrors({ ...seeds({}), contentPages: ['help'], pageTitles: {} }, catalog()).join('\n')
    ).toMatch(/contentPages names help[\s\S]*pageTitles has not every language of about/);
  });
});

describe('fillPhotos', () => {
  const data = {
    image: { assetId: 'demo-photo:mug', framing: { x: 1 } },
    items: [{ title: 'Cups', image: { assetId: 'demo-photo:cat' } }],
  };

  it('puts the asset id in and takes out the photos it has none for', () => {
    expect(fillPhotos(data, { mug: 'an-id' })).toEqual({
      image: { assetId: 'an-id', framing: { x: 1 } },
      items: [{ title: 'Cups' }],
    });
    expect(fillPhotos(data, {})).toEqual({ items: [{ title: 'Cups' }] });
  });
});
