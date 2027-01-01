import { flushPromises } from '@vue/test-utils';
import { createEldraClient } from '@eldrajs/sdk';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { factText } from '../../app/storefront/facts';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import { applyVolatileSnapshots } from '../../app/storefront/volatile';
import type { StorefrontRoute } from '../../app/storefront/types';

/** What web contract 6.65.0 adds to the lists, through the real SDK, and a platform without it. */
const row = (slug: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: `id-${slug}`,
  slug,
  title: slug,
  status: 'ACTIVE',
  minPrice: 1000,
  maxPrice: 1000,
  totalVariants: 1,
  ...over,
});
const FIELDS = [
  {
    key: 'specs.material',
    label: 'Material',
    type: 'select',
    options: [
      { value: 'oak', label: 'Oak' },
      { value: 'steel', label: 'Steel' },
    ],
  },
  { key: 'specs.outdoor', label: 'For outdoors', type: 'bool' },
  { key: 'specs.weight', label: 'Weight', type: 'number', unit: 'kg', min: 0.5, max: 12 },
];
const EXTENSIONS = [
  {
    key: 'specs.material',
    values: [
      { value: 'steel', count: 4 },
      { value: 'oak', count: 2 },
    ],
  },
  { key: 'specs.outdoor', values: [{ value: 'true', count: 3 }] },
];

function shopOn(
  contractVersion: string | null,
  rows: Record<string, unknown>[] = [],
  routes: Record<string, () => Response> = {}
) {
  const asked: URL[] = [];
  const client = createEldraClient({
    gatewayUrl: 'https://gateway.test',
    orgId: 'org-1',
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      asked.push(url);
      const path = url.pathname.replace(/^\/api/, '');
      const answer = routes[path];
      if (answer) return answer();
      if (path === '/catalog/v1/products/list') {
        return Response.json({
          data: rows,
          meta: { total: rows.length },
          facets: { categories: [], collections: [], options: [], extensions: EXTENSIONS },
        });
      }
      if (path === '/catalog/v1/filter-fields') return Response.json({ data: FIELDS });
      return Response.json({ errorId: 'NOT_FOUND' }, { status: 404 });
    },
  });
  const storefront = createGatewayStorefront(client, {
    route: { productHandle: null, filters: {} } as unknown as StorefrontRoute,
    contractVersion,
  });
  const askedOf = (path: string): URL[] =>
    asked.filter((url) => url.pathname.replace(/^\/api/, '') === path);
  return { storefront, askedOf };
}
const LIST = '/catalog/v1/products/list';
const page = (filters?: Record<string, string[]>) => ref({ page: 1, pageSize: 24, filters });

describe('a product row of contract 6.65.0', () => {
  it('asks what is sold out, and carries the versions and the facts', async () => {
    const weight = { key: 'specs.weight', label: 'Weight', text: '13.3', number: 13.3, unit: 'kg' };
    const { storefront, askedOf } = shopOn('6.65.0', [
      row('kept', { inStock: true, variantIds: ['v1'], facts: [weight] }),
      row('sold-out', { inStock: false }),
      row('unknown'),
      row('retired', { status: 'DISABLED', inStock: true }),
    ]);
    const list = storefront.catalog.products(page());
    await flushPromises();
    expect(askedOf(LIST)[0]?.searchParams.get('stock')).toBe('true');
    const items = list.data.value?.items ?? [];
    expect(items.map(({ available, stock }) => [available, stock])).toEqual([
      [true, 'in'],
      [false, 'out'],
      [true, 'in'],
      [false, 'out'],
    ]);
    expect(items[0]).toMatchObject({ variantIds: ['v1'], facts: [weight] });
    expect(items[1]).not.toHaveProperty('facts');
    expect(factText(weight, 'is-IS')).toBe('13,3 kg');
    expect(factText({ key: 'specs.material', label: 'Material', text: 'Oak' }, 'is-IS')).toBe(
      'Oak'
    );
  });

  it('asks an older platform for nothing it does not have', async () => {
    for (const version of ['6.64.0', null]) {
      const { storefront, askedOf } = shopOn(version, [row('kept')]);
      const list = storefront.catalog.products(page());
      await flushPromises();
      expect(list.data.value?.items[0]?.available).toBe(true);
      expect(askedOf(LIST)[0]?.searchParams.has('stock')).toBe(false);
      expect(askedOf('/catalog/v1/filter-fields')).toEqual([]);
      const shops = storefront.shops.list();
      await flushPromises();
      expect(shops.data.value).toEqual([]);
    }
  });

  it('leaves the stock a page shows alone when a refresh could not read it', async () => {
    const rows = [row('unknown'), row('sold-out', { inStock: false })];
    const [unknown, soldOut] = await shopOn('6.65.0', rows).storefront.catalog.volatileByIds([
      'id-unknown',
      'id-sold-out',
    ]);
    expect(unknown).not.toHaveProperty('available');
    expect(soldOut).toMatchObject({ available: false, stock: 'out' });
    const [old] = await shopOn('6.64.0', rows).storefront.catalog.volatileByIds(['id-unknown']);
    expect(old).toMatchObject({ available: true, stock: 'in' });
  });
});

describe('the versions a page built earlier shows', () => {
  const built = (variantIds: string[]) => [
    {
      productId: 'id-mug',
      handle: 'mug',
      price: { amount: 1000 },
      variantCount: variantIds.length,
      variantIds,
    },
  ];
  const refreshed = async (over: Record<string, unknown>) => {
    const { storefront } = shopOn('6.65.0', [row('mug', { inStock: true, ...over })]);
    const snapshots = await storefront.catalog.volatileByIds(['id-mug']);
    return applyVolatileSnapshots(built(['old']), snapshots)[0];
  };

  it('become the ones the shop has now', async () => {
    expect(await refreshed({ variantIds: ['new'] })).toMatchObject({ variantIds: ['new'] });
    expect(await refreshed({ totalVariants: 2, variantIds: ['old', 'new'] })).toMatchObject({
      variantCount: 2,
      variantIds: ['old', 'new'],
    });
  });

  it('are forgotten when a copy that does not name them has another number of them', async () => {
    expect((await refreshed({ totalVariants: 2 }))?.variantIds).toBeUndefined();
    expect((await refreshed({}))?.variantIds).toEqual(['old']);
  });
});

describe("the store's own fields as filters", () => {
  it('names them in the facets, a number with its bounds', async () => {
    const { storefront } = shopOn('6.65.0');
    const list = storefront.catalog.products(page());
    await flushPromises();
    expect(list.data.value?.facets).toMatchObject({
      options: [
        {
          key: 'specs.material',
          name: 'Material',
          values: [
            { value: 'oak', label: 'Oak', count: 2 },
            { value: 'steel', label: 'Steel', count: 4 },
          ],
        },
      ],
      toggles: [{ key: 'specs.outdoor', label: 'For outdoors', count: 3 }],
      ranges: [{ key: 'specs.weight', label: 'Weight', unit: 'kg', min: 0.5, max: 12 }],
    });
  });

  it('sends what was chosen as the fields’ own parameters, and a variant option as before', async () => {
    const { storefront, askedOf } = shopOn('6.65.0');
    storefront.catalog.products(
      page({
        'option:specs.material': ['oak', 'steel'],
        'option:colour': ['red'],
        'toggle:specs.outdoor': ['1'],
        'range:specs.weight': ['1.5..'],
        'range:specs.unknown': ['1..2'],
      })
    );
    await flushPromises();
    const asked = askedOf(LIST)[0]!.searchParams;
    expect(asked.getAll('ext')).toEqual([
      'specs.material:oak',
      'specs.material:steel',
      'specs.outdoor:true',
    ]);
    expect(asked.getAll('extRange')).toEqual(['specs.weight:1.5..']);
    expect(asked.getAll('option')).toEqual(['colour:red']);
  });

  it('lists the products without them when they cannot be read', async () => {
    const { storefront } = shopOn('6.65.0', [row('kept')], {
      '/catalog/v1/filter-fields': () => Response.json({}, { status: 404 }),
    });
    const list = storefront.catalog.products(page());
    await flushPromises();
    await flushPromises();
    expect(list.error.value).toBeNull();
    expect(list.data.value?.items).toHaveLength(1);
    expect(list.data.value?.facets?.options).toEqual([]);
  });
});

describe('categories and shops', () => {
  it('answers every category with a page, with its picture', async () => {
    const { storefront } = shopOn('6.65.0', [], {
      '/catalog/v1/categories': () =>
        Response.json([
          {
            id: 'c1',
            slug: 'home',
            title: 'Home',
            image: { assetId: 'a', url: 'https://media.test/home', width: 800, height: 600 },
          },
          { id: 'c2', slug: 'chairs', title: 'Chairs', parentId: 'c1' },
          { id: 'c3', slug: 'lost', title: 'Lost', parentId: 'gone' },
        ]),
    });
    const all = storefront.catalog.categories();
    await flushPromises();
    expect(all.data.value?.map(({ path }) => path)).toEqual(['home', 'home/chairs']);
    const image = { src: 'https://media.test/home', alt: 'Home', width: 800, height: 600 };
    expect(all.data.value?.[0]?.image).toEqual(image);
    expect(all.data.value?.[1]?.ancestors[0]?.image).toEqual(image);
    expect(all.data.value?.[1]).not.toHaveProperty('image');
  });

  it('answers the shops, and what each has of a variant', async () => {
    const { storefront } = shopOn('6.65.0', [], {
      '/organization/v1/org-1/locations': () =>
        Response.json({ locations: [{ id: 'l1', name: 'Harbour' }] }),
      '/inventory/v1/stock/availability': () =>
        Response.json({
          items: [
            {
              variantId: 'v1',
              available: true,
              allLocations: {
                locations: [
                  {
                    name: 'Harbour',
                    isDefault: true,
                    availableQuantity: 3,
                    organizationLocationId: 'l1',
                  },
                  { name: 'Warehouse', availableQuantity: -1 },
                ],
              },
            },
            {
              variantId: 'v2',
              available: true,
              tracked: false,
              allLocations: { locations: [{ name: 'Harbour', availableQuantity: 0 }] },
            },
          ],
        }),
    });
    const shops = storefront.shops.list();
    await flushPromises();
    expect(shops.data.value).toEqual([{ id: 'l1', name: 'Harbour' }]);
    expect(await storefront.shops.stock(['v1', 'v2'])).toEqual([
      {
        variantId: 'v1',
        available: true,
        places: [
          { shopId: 'l1', name: 'Harbour', quantity: 3, isDefault: true },
          { name: 'Warehouse', quantity: 0, isDefault: false },
        ],
      },
      { variantId: 'v2', available: true, places: [] },
    ]);
  });
});
