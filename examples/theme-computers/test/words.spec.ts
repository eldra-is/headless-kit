import { describe, expect, it } from 'vitest';
import { encodeStega } from '@eldrajs/theme-core/stega';
import { pageName } from '../app/composables/useThemeLinks';
import { describe as describeProduct } from '../app/storefront/specs';
import { createShopReads, stockWord } from '../app/storefront/shopReads';
import { languageName } from '../app/utils/languageName';
import { highlight } from '../app/utils/highlight';
import { optionLine } from '../app/utils/optionLine';
import { plainText } from '../app/utils/plainText';
import { productSlugOf } from '../app/utils/productSlug';

const link = (href: string) => ({ href, label: '', newTab: false }) as never;
const text = (value: string, bold = false) => ({
  type: 'text',
  text: value,
  ...(bold ? { marks: [{ type: 'bold' }] } : {}),
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const fact = (label: string, value: string) => ({
  type: 'listItem',
  content: [paragraph(text(label, true), text(value))],
});

describe('a link to a product', () => {
  it('names the product by the last part of its address', () => {
    expect(productSlugOf(link('/is-IS/products/m%C3%BAs?x=1'))).toBe('mús');
    expect(productSlugOf(link('/collections/new'))).toBeNull();
    expect(productSlugOf(null)).toBeNull();
  });
  it('leads nowhere when its address cannot be read', () => {
    expect(productSlugOf(link('/products/50%-off'))).toBeNull();
  });
});

it('is compared without the marks a builder adds', () => {
  const marked = encodeStega(' Skjár ', {
    entryId: 'x',
    fieldPath: 'rows.0',
    locale: 'is-IS',
    kind: 'string',
  });
  expect(marked).not.toBe(' Skjár ');
  expect(plainText(marked)).toBe('Skjár');
  expect(plainText(undefined)).toBe('');
});

describe('the word a visitor searched for', () => {
  it('is found whatever its accents and case', () => {
    expect(highlight('Ómur S3', 'om')).toEqual({ before: '', match: 'Óm', after: 'ur S3' });
    expect(highlight('USB cable', 'CAB')?.match).toBe('cab');
  });
  it('is not marked where it is not', () => {
    expect(highlight('Mouse', 'key')).toBeNull();
    expect(highlight('Mouse', ' ')).toBeNull();
  });
});

describe('the line under the name of a product', () => {
  const values = { skjar: ['15,4"'], tenging: ['Wi-Fi', 'USB'], litur: ['Svartur'] };
  it('says the first value of each option, in the words of a sentence', () => {
    expect(optionLine(values)).toBe('15,4", Wi-Fi, svartur');
  });
  it('names the options asked for, in that order, by name or by key', () => {
    expect(optionLine(values, ['Litur', 'Skjár', 'Þyngd'])).toBe('Svartur, 15,4"');
  });
  it('is empty when the list says nothing of its options', () => {
    expect(optionLine(undefined)).toBe('');
    expect(optionLine({ litur: [] })).toBe('');
  });
});

describe('a description that ends in a list of facts', () => {
  const list = { type: 'bulletList', content: [fact('Weight:', ' 1.8 kg'), fact('Ports', ': 2')] };
  it('is a text and a table', () => {
    const { about, specs } = describeProduct({ content: [paragraph(text('Light.')), list] }, '');
    expect(about?.content).toHaveLength(1);
    expect(specs).toEqual([
      { label: 'Weight', value: '1.8 kg' },
      { label: 'Ports', value: '2' },
    ]);
  });
  it('stays one text when the list is of something else', () => {
    const plain = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [paragraph(text('x'))] }],
    };
    expect(describeProduct({ content: [plain] }, '')).toMatchObject({ specs: [] });
    expect(describeProduct({ content: [plain] }, '').about?.content).toHaveLength(1);
  });
  it('is the plain text when there is nothing richer', () => {
    expect(describeProduct(undefined, 'Light.').about?.content).toHaveLength(1);
    expect(describeProduct(undefined, ' ')).toEqual({ about: null, specs: [] });
  });
});

describe('the name of one of the pages of the theme', () => {
  it('is the same whatever language its address is in', () => {
    expect(pageName('/shops')).toBe('pages.shops');
    expect(pageName('/is-IS/shops/')).toBe('pages.shops');
    expect(pageName('/is-IS')).toBe('pages.home');
    expect(pageName('/help#returns')).toBe('pages.returns');
  });
  it('is not made up for another page', () => {
    expect(pageName('/about')).toBeUndefined();
    expect(pageName('')).toBeUndefined();
  });
});

describe('what the theme reads of the shop', () => {
  const rows = [
    { id: '1', parentId: null, slug: 'sound', title: 'Hljóð', position: 0 },
    { id: '2', parentId: '1', slug: 'speakers', title: 'Hátalarar', position: 0 },
  ] as never;
  const sources = {
    stock: () => Promise.reject(new Error('no answer')),
    categories: () => Promise.resolve(rows),
    categoryOf: () => Promise.resolve('2'),
  };
  it('finds a category by a part of its name, and the department of a product', async () => {
    const reads = createShopReads(sources);
    expect(await reads.categories('hata')).toEqual([
      { path: 'sound/speakers', title: 'Hátalarar' },
    ]);
    expect(await reads.department('omur-s3')).toEqual({ path: 'sound', title: 'Hljóð' });
  });
  it('is nothing when the platform does not answer, and is asked again the next time', async () => {
    let calls = 0;
    const reads = createShopReads({
      ...sources,
      categories: () => (++calls === 1 ? Promise.reject(new Error('x')) : Promise.resolve(rows)),
    });
    expect(await reads.stock(['v'])).toEqual([]);
    expect(await reads.categories('hata')).toEqual([]);
    expect(await reads.categories('hata')).toHaveLength(1);
  });
  it('says one is left when one is left', () => {
    expect([0, 1, 2].map(stockWord)).toEqual(['product.soldOut', 'stock.last', 'stock.in']);
  });
});

it('names a language without its country', () => {
  expect(languageName('American English', 'en-US')).toBe('English');
  expect(languageName('íslenska (Ísland)', 'is-IS')).toBe('Íslenska');
  expect(languageName('deutsch (Österreich)', 'de-AT')).toBe('Deutsch');
});
