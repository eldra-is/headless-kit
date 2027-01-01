// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { compile } from '@tailwindcss/node';
import { afterAll, beforeAll, expect, it } from 'vitest';
import Block from '../blocks/account-order/Block.vue';
import mock from '../blocks/account-order/mock.json';
import type { AccountOrderDetail } from '../app/storefront/account';
import { mountAccountBlock } from './support/mountAccountBlock';

/** The order page of a large order on the narrowest phone, in the theme's own stylesheet: nothing in
 *  it may push the page sideways, whatever an amount is in full. */
const ORDER: AccountOrderDetail = {
  id: 'o-1',
  kind: 'ORDER',
  number: '77',
  channel: 'ONLINE_STORE',
  placedAt: '2026-10-01',
  currency: 'ISK',
  status: 'PAID',
  lines: [
    {
      id: 'l-1',
      title: 'Skrifborðsstólar með háu baki',
      variantLabel: 'Dökkgrár / með örmum',
      sku: 'S-1',
      quantity: 120,
      unitPrice: 98_765,
      lineTotal: 11_851_800,
      image: null,
    },
  ],
  totals: {
    subtotal: 11_851_800,
    discount: 1_185_180,
    shipping: 123_490,
    tax: 2_064_507,
    giftCard: 1_000_000,
    total: 9_790_110,
  },
  address: ['Ásta Jónsdóttir', 'Laugavegur 1', '101 Reykjavík'],
  delivery: { kind: 'PICKUP_POINT', carrier: 'Dropp', place: 'Kringlan' },
};

const assets = `${join(import.meta.dirname, '../app/assets')}/`;
let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);
afterAll(() => browser?.close());

it.each([320, 375])('fits a %i px screen', async (width) => {
  const { wrapper } = await mountAccountBlock(Block, mock, {
    filters: { id: ['o-1'] },
    commerce: { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 },
    override: { order: async () => ({ ok: true, data: ORDER }) },
  });
  const html = wrapper.html();
  wrapper.unmount();
  expect(html).toContain('Skrifborðsstólar');

  const compiler = await compile(readFileSync(`${assets}main.css`, 'utf8'), {
    base: assets,
    onDependency() {},
  });
  const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1]!.split(/\s+/));
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.route('**', (route) => route.abort());
  await page.setContent(
    `<style>${compiler.build([...new Set(classes)])}</style><main>${html}</main>`,
    { waitUntil: 'domcontentloaded' }
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  await page.close();
});
