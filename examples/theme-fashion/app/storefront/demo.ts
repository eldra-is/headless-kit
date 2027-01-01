/**
 * The demo storefront of this theme's stories and tests: what a real shop answers, out of
 * `./demoData.ts`. The starter's own pads its catalogue to fill pages; this one sells each thing once.
 */
import { nextTick, reactive, ref, watch, type Ref } from 'vue';
import {
  COLLECTIONS,
  COLLECTION_HANDLES_BY_ID,
  COLLECTION_PRODUCTS,
  DEFAULT_RECENTLY_VIEWED,
  DEMO_CATEGORIES,
  DEMO_COMMERCE,
  DEMO_STORE,
  JOURNAL_ARTICLES,
  JOURNAL_PAGES,
  ORDER_CARRIER,
  ORDER_LINES,
  ORDER_PAYMENT,
  ORDER_SHIPPING_ADDRESS,
  ORDER_TOTALS,
  ORDER_TRACKING_NUMBER,
  ORDER_TRACKING_URL,
  PRODUCT_DEFS,
  RELATED_HANDLES,
  SEARCH_TERMS,
  descriptionOf,
  optionKey,
  optionsOf,
  type DemoProductDef,
} from './demoData';
import { demoFormDefinition, demoFormSubmit } from './demoForms';
import { createCartStore, type CartOps, type CartSnapshot } from './cart';
import { createCurrencyStore } from './currency';
import { createDemoAccount, type DemoAccountMode } from './accountDemo';
import { createHistoryStore, createWishlistStore } from './history';
import { startAccountSync } from './accountSync';
import type {
  AccountAddress,
  AccountOrderDetail,
  AccountProfile,
  AccountResult,
  StorefrontAccount,
} from './account';
import type { DataType } from './dataTypes';
import { roundMoney } from './money';
import {
  deriveFacets,
  filterItems,
  type ProductFacetAttributes,
  type ProductFacetTerm,
} from './facets';
import {
  buildCategoryIndex,
  categoryTrailFor,
  isInSubtree,
  pathOf,
  placeCategory,
  placedCategories,
} from './categories';
import { categoryHref } from '../utils/links';
import type {
  StorefrontAck,
  StorefrontCartLine,
  StorefrontCartTotals,
  StorefrontCatalog,
  StorefrontCollectionSelector,
  StorefrontCommerce,
  StorefrontForms,
  StorefrontOrder,
  StorefrontOrderStatus,
  StorefrontOrders,
  StorefrontProduct,
  StorefrontProductListItem,
  StorefrontResult,
  StorefrontRoute,
  StorefrontSearch,
  StorefrontSearchResponse,
  StorefrontShop,
  StorefrontShopStock,
  StorefrontSource,
  VolatileKey,
  VolatileSnapshot,
  WishlistAccount,
} from './types';
export { DEMO_CART_LINES, DEMO_COMMERCE, DEMO_STORE_AMOUNTS } from './demoData';
const CATEGORY_INDEX = buildCategoryIndex(DEMO_CATEGORIES);
const NO_ATTRIBUTES: ProductFacetAttributes = { options: {} };
const PRODUCT_ATTRIBUTES = new Map<string, ProductFacetAttributes>();
function registerAttributes(handle: string, def: DemoProductDef): void {
  PRODUCT_ATTRIBUTES.set(handle, {
    category: {
      id: def.category,
      slug: def.category,
      title:
        DEMO_CATEGORIES.find((category) => category.id === def.category)?.title ?? def.category,
    },
    options: {
      ...Object.fromEntries(
        def.options.map(({ label, values }) => [
          optionKey(label),
          values.map((value) => ({
            value: value.label,
            label: value.label,
            ...(value.swatch ? { swatch: value.swatch } : {}),
          })),
        ])
      ),
    },
  });
}
function buildListItem(def: DemoProductDef): StorefrontProductListItem {
  registerAttributes(def.handle, def);
  return {
    handle: def.handle,
    title: def.title,
    url: `/products/${def.handle}`,
    featuredImage: def.photos[0]!,
    price: { amount: def.amount, compareAt: def.compareAt ?? null },
    rating: def.rating ?? null,
    colours: def.colours,
    ...(def.isNew === true ? { isNew: true } : {}),
    stock: def.stock,
    available: def.available,
    variantCount: optionsOf(def).variants?.length ?? 1,
    firstOptionValues: def.options[0]!.values.map(({ label }) => label),
    optionValues: Object.fromEntries(
      def.options.map(({ label, values }) => [optionKey(label), values.map((value) => value.label)])
    ),
    productId: def.handle,
  };
}
export const PRODUCTS: StorefrontProductListItem[] = PRODUCT_DEFS.map(buildListItem);
function buildFullProduct(def: DemoProductDef): StorefrontProduct {
  const listItem = buildListItem(def);
  return {
    ...listItem,
    variantId: def.variantId,
    images: def.photos,
    ...optionsOf(def),
    descriptionDoc: descriptionOf(def),
    categoryTrail: categoryTrailFor(CATEGORY_INDEX, def.category),
    description: def.description,
    inventory: def.available ? 15 : 0,
  };
}
const PRODUCTS_FULL: Record<string, StorefrontProduct> = Object.fromEntries(
  PRODUCT_DEFS.map((def) => [def.handle, buildFullProduct(def)])
);
const PRODUCTS_BY_ID = new Map(PRODUCTS.map((product) => [product.productId, product]));
function demoVolatileSnapshots(ids: readonly string[]): VolatileSnapshot[] {
  const snapshots: VolatileSnapshot[] = [];
  for (const id of ids) {
    const product = PRODUCTS_BY_ID.get(id);
    if (!product) continue;
    snapshots.push({
      id: product.productId,
      price: product.price,
      available: product.available,
      stock: product.stock,
    });
  }
  return snapshots;
}
const byHandle = (handle: string): StorefrontProductListItem =>
  PRODUCTS.find((product) => product.handle === handle)!;
const RELATED_ITEMS = RELATED_HANDLES.map(byHandle);
const COLLECTION_ITEMS = Object.fromEntries(
  Object.entries(COLLECTION_PRODUCTS).map(([handle, products]) => [handle, products.map(byHandle)])
);
export function demoCollectionId(handle: string): string | null {
  const found = Object.entries(COLLECTION_HANDLES_BY_ID).find(([, slug]) => slug === handle);
  return found?.[0] ?? null;
}
function categoryScopeOf(
  categoryPath: string | undefined
): StorefrontProductListItem[] | readonly StorefrontProductListItem[] | null {
  if (categoryPath === undefined || categoryPath === '') return PRODUCTS;
  const scopeId = CATEGORY_INDEX.idByPath.get(categoryPath);
  if (scopeId === undefined) return null;
  return PRODUCTS.filter((item) => {
    const id = attributesFor(item).category?.id;
    return id !== undefined && isInSubtree(CATEGORY_INDEX, id, scopeId);
  });
}
function attributesFor(item: StorefrontProductListItem): ProductFacetAttributes {
  return {
    ...(PRODUCT_ATTRIBUTES.get(item.handle) ?? NO_ATTRIBUTES),
    collections: collectionsOf(item),
  };
}
function collectionsOf(item: StorefrontProductListItem): ProductFacetTerm[] {
  return Object.entries(COLLECTION_PRODUCTS)
    .filter(([, products]) => products.includes(item.handle))
    .map(([handle]) => ({
      slug: handle,
      title: COLLECTIONS[handle]?.title ?? handle,
      id: demoCollectionId(handle) ?? handle,
    }));
}
function sortCollectionItems(
  items: readonly StorefrontProductListItem[],
  sort: string | undefined
): StorefrontProductListItem[] {
  const list = [...items];
  if (sort === undefined || sort === '' || sort === 'featured') return list;
  if (sort === 'newest') return list;
  if (sort === 'name') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'price-asc') return list.sort((a, b) => a.price.amount - b.price.amount);
  if (sort === 'price-desc') return list.sort((a, b) => b.price.amount - a.price.amount);
  return list;
}
function buildOrderSteps(status: StorefrontOrderStatus): StorefrontOrder['steps'] {
  switch (status) {
    case 'processing':
      return [
        { key: 'ordered', label: 'Ordered', date: '2026-09-18', state: 'done' },
        { key: 'packed', label: 'Packed', date: null, state: 'current' },
        { key: 'shipped', label: 'Shipped', date: null, state: 'upcoming' },
        { key: 'delivered', label: 'Delivered', date: null, state: 'upcoming' },
      ];
    case 'delivered':
      return [
        { key: 'ordered', label: 'Ordered', date: '2026-09-18', state: 'done' },
        { key: 'packed', label: 'Packed', date: '2026-09-19', state: 'done' },
        { key: 'shipped', label: 'Shipped', date: '2026-09-20', state: 'done' },
        {
          key: 'delivered',
          label: 'Delivered',
          date: '2026-09-24',
          state: 'done',
        },
      ];
    case 'delayed':
      return [
        { key: 'ordered', label: 'Ordered', date: '2026-09-18', state: 'done' },
        { key: 'packed', label: 'Packed', date: '2026-09-19', state: 'done' },
        { key: 'shipped', label: 'Shipped', date: '2026-09-20', state: 'done' },
        {
          key: 'delivered',
          label: 'Delivered',
          date: '2026-09-30',
          state: 'warning',
        },
      ];
    case 'cancelled':
      return [
        { key: 'ordered', label: 'Ordered', date: '2026-09-18', state: 'done' },
        {
          key: 'packed',
          label: 'Packed',
          date: '2026-09-19',
          state: 'warning',
        },
        { key: 'shipped', label: 'Shipped', date: null, state: 'upcoming' },
        { key: 'delivered', label: 'Delivered', date: null, state: 'upcoming' },
      ];
    case 'shipped':
    default:
      return [
        { key: 'ordered', label: 'Ordered', date: '2026-09-18', state: 'done' },
        { key: 'packed', label: 'Packed', date: '2026-09-19', state: 'done' },
        {
          key: 'shipped',
          label: 'Shipped',
          date: '2026-09-20',
          state: 'current',
        },
        {
          key: 'delivered',
          label: 'Delivered',
          date: '2026-09-26',
          state: 'upcoming',
        },
      ];
  }
}
export function buildOrder(status: StorefrontOrderStatus = 'shipped'): StorefrontOrder {
  const base: StorefrontOrder = {
    number: DEMO_STORE.orderNumber,
    placedAt: '2026-09-18',
    itemCount: ORDER_LINES.reduce((sum, line) => sum + line.quantity, 0),
    status,
    steps: buildOrderSteps(status),
    lines: ORDER_LINES,
    totals: ORDER_TOTALS,
    shippingAddress: ORDER_SHIPPING_ADDRESS,
    payment: ORDER_PAYMENT,
  };
  if (status === 'processing') return base;
  if (status === 'cancelled') {
    return {
      ...base,
      cancelNote:
        'Cancelled at your request on 19 September. A refund is on its way to Visa ending 4242 and should appear within 5 business days.',
    };
  }
  const withTracking: StorefrontOrder = {
    ...base,
    carrier: ORDER_CARRIER,
    trackingNumber: ORDER_TRACKING_NUMBER,
    trackingUrl: ORDER_TRACKING_URL,
  };
  if (status === 'delayed') {
    return {
      ...withTracking,
      eta: 'Monday 30 September',
      delayNote:
        'Storms at sea have held up our carrier. New estimate: Monday 30 September. Sorry for the wait.',
    };
  }
  if (status === 'delivered') return withTracking;
  return { ...withTracking, eta: 'Thursday 26 September' };
}
function normalise(text: string): string {
  return text.trim().toLowerCase();
}
function includesQuery(haystack: string, query: string): boolean {
  return normalise(haystack).includes(query);
}
function editDistance(a: string, b: string): number {
  const rows: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i += 1) rows[i]![0] = i;
  for (let j = 0; j <= b.length; j += 1) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i]![j] = Math.min(
        rows[i - 1]![j]! + 1,
        rows[i]![j - 1]! + 1,
        rows[i - 1]![j - 1]! + cost
      );
    }
  }
  return rows[a.length]![b.length]!;
}
function suggestionFor(query: string): string | null {
  let best: { term: string; distance: number } | null = null;
  for (const term of SEARCH_TERMS) {
    const distance = editDistance(query, term);
    if (best === null || distance < best.distance) best = { term, distance };
  }
  if (best === null || best.distance === 0) return null;
  return best.distance <= Math.max(2, Math.ceil(best.term.length / 4)) ? best.term : null;
}
function buildSearchResponse(query: string): StorefrontSearchResponse {
  const q = normalise(query);
  if (q === '') {
    return {
      query,
      total: 0,
      products: [],
      articles: [],
      pages: [],
      suggestion: null,
    };
  }
  const products = PRODUCTS.filter((product) => includesQuery(product.title, q));
  const articles = JOURNAL_ARTICLES.filter(
    (article) => includesQuery(article.title, q) || includesQuery(article.category, q)
  );
  const pages = JOURNAL_PAGES.filter(
    (page) => includesQuery(page.title, q) || includesQuery(page.snippet, q)
  );
  const categories = DEMO_CATEGORIES.flatMap((category) => {
    const path = pathOf(CATEGORY_INDEX, category.id);
    return path === null || !includesQuery(category.title ?? '', q)
      ? []
      : [{ title: category.title ?? '', href: categoryHref(path) }];
  });
  const total = products.length + articles.length + pages.length;
  return {
    query,
    total,
    products,
    articles,
    pages,
    categories,
    suggestion: total === 0 && categories.length === 0 ? suggestionFor(q) : null,
  };
}
function demoWishlistAccount(account: StorefrontAccount): WishlistAccount {
  const entry = (product: StorefrontProductListItem) => ({
    handle: product.handle,
    productId: product.productId,
  });
  return {
    list: async () => {
      const favourites = await account.favourites();
      if (!favourites.ok) return favourites;
      return {
        ok: true,
        data: favourites.data.flatMap((favourite) => {
          const product = PRODUCTS_BY_ID.get(favourite.productId);
          return product ? [entry(product)] : [];
        }),
      };
    },
    resolve: async (handles) =>
      PRODUCTS.filter((product) => handles.includes(product.handle)).map(entry),
    add: (productId) => account.addFavourite(productId),
    remove: (productId) => account.removeFavourite(productId),
  };
}
/** The demo shop's one gift card, for a story or a test that pays with it. */
export const DEMO_GIFT_CARD = { code: 'GC-DEMO1-00X9K', last4: '0X9K', balance: 10000 };
function createDemoCartOps(seedLines: StorefrontCartLine[]): CartOps {
  let lines: StorefrontCartLine[] = seedLines.map((line) => ({ ...line }));
  let discount: { code: string; amount: number } | null = null;
  let giftCard = false;
  let nextLineId = lines.length + 1;
  let cartId: string | null = 'demo-cart';
  const checkoutUrl = ref<string | null>(null);
  function computeTotals(): StorefrontCartTotals {
    const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const total = roundMoney(Math.max(0, subtotal - (discount?.amount ?? 0)));
    const paid = Math.min(DEMO_GIFT_CARD.balance, total);
    // Like the platform's cart, it does not know what the delivery will cost.
    return {
      subtotal,
      discount,
      shipping: null,
      tax: null,
      total,
      codes: [
        ...(discount ? [{ id: discount.code, kind: 'discount' as const, ...discount }] : []),
        ...(giftCard
          ? [
              {
                id: 'gift-card',
                kind: 'giftCard' as const,
                code: DEMO_GIFT_CARD.last4,
                amount: paid,
              },
            ]
          : []),
      ],
      ...(giftCard ? { amountDue: roundMoney(total - paid) } : {}),
    };
  }
  function snapshot(): CartSnapshot {
    checkoutUrl.value = lines.length > 0 ? '/checkout/demo-cart' : null;
    return { lines: [...lines], totals: computeTotals() };
  }
  return {
    async init() {
      return snapshot();
    },
    async add({ productId, variantId, quantity }) {
      const product = PRODUCTS.find((p) => p.productId === productId);
      const existing = lines.find((line) => line.variantId === variantId);
      if (existing) {
        existing.quantity += quantity;
        existing.lineTotal = roundMoney(existing.unitPrice * existing.quantity);
      } else {
        const variant = PRODUCTS_FULL[productId]?.variants?.find(({ id }) => id === variantId);
        const unitPrice = variant?.price ?? product?.price.amount ?? 0;
        lines = [
          ...lines,
          {
            id: `line-${nextLineId++}`,
            productId,
            variantId,
            title: product?.title ?? 'Product',
            url: product?.url ?? '#',
            variantLabel: Object.values(variant?.options ?? {}).join(', '),
            quantity,
            unitPrice,
            lineTotal: roundMoney(unitPrice * quantity),
            image: product?.featuredImage ?? null,
            max: null,
          },
        ];
      }
      return snapshot();
    },
    async setQuantity(lineId, quantity) {
      lines = lines.map((line) =>
        line.id === lineId
          ? {
              ...line,
              quantity,
              lineTotal: roundMoney(line.unitPrice * quantity),
            }
          : line
      );
      return snapshot();
    },
    async remove(lineId) {
      lines = lines.filter((line) => line.id !== lineId);
      return snapshot();
    },
    async applyDiscount(code) {
      if (code === DEMO_GIFT_CARD.code) {
        giftCard = true;
        return { ack: { ok: true }, snapshot: snapshot() };
      }
      if (code !== 'WINTER10') return { ack: { ok: false, reason: 'invalid' } };
      const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
      discount = { code, amount: roundMoney(subtotal * 0.1) };
      return { ack: { ok: true }, snapshot: snapshot() };
    },
    async removeDiscount(id) {
      if (id === 'gift-card') giftCard = false;
      else discount = null;
      return snapshot();
    },
    checkoutUrl,
    cartId: () => cartId,
    keep(id) {
      cartId = id;
      if (id === null) {
        lines = [];
        discount = null;
        giftCard = false;
      }
    },
  };
}
function demoCollectionHandle(selector: StorefrontCollectionSelector | null): string | null {
  if (selector === null) return null;
  if ('slug' in selector) return selector.slug || null;
  return COLLECTION_HANDLES_BY_ID[selector.id] ?? null;
}
function createDemoResult<T>(
  sources: Ref<unknown>[],
  resolve: () => T | null
): StorefrontResult<T> {
  const data = ref<T | null>(null) as Ref<T | null>;
  const pending = ref(true);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const revalidating = ref<ReadonlySet<VolatileKey>>(new Set());
  async function load(): Promise<void> {
    if (typeof window === 'undefined') {
      loading.value = true;
      error.value = null;
      data.value = resolve();
      pending.value = false;
      loading.value = false;
      return;
    }
    loading.value = true;
    pending.value = data.value === null;
    error.value = null;
    await nextTick();
    data.value = resolve();
    pending.value = false;
    loading.value = false;
  }
  watch(sources, load, { immediate: true, deep: true });
  return { data, pending, loading, error, revalidating, refresh: load };
}
export interface DemoStorefrontOptions {
  orderStatus?: StorefrontOrderStatus;
  commerce?: StorefrontCommerce | null;
  recentlyViewed?: string[];
  /** The shop's places, and what each has of any variant. None by default. */
  shops?: StorefrontShop[];
  shopStock?: StorefrontShopStock[];
  query?: string;
  collectionHandle?: string;
  productHandle?: string;
  failForms?: boolean;
  formLocale?: string;
  cartLines?: StorefrontCartLine[];
  sort?: string;
  columns?: string;
  filters?: Record<string, string[]>;
  categoryPath?: string;
  path?: string;
  account?: DemoAccountMode;
  accountDataTypes?: DataType[] | 'disabled';
  accountDataRevealed?: boolean;
}
/** The one yes/no filter the platform has beside stock: what is on offer. */
const ON_SALE = 'toggle:on_sale';
function listOf(
  scope: readonly StorefrontProductListItem[],
  filters: Record<string, string[]> | undefined
) {
  const { [ON_SALE]: onSale, ...rest } = filters ?? {};
  const matching = filterItems(scope, rest, attributesFor, CATEGORY_INDEX);
  const offers = matching.filter((item) => item.price.compareAt !== null);
  const derived = deriveFacets(scope, {
    filters: rest,
    attributesFor,
    categories: CATEGORY_INDEX,
  });
  return {
    matching: onSale ? offers : matching,
    facets: {
      ...derived,
      options: derived.options.map((option) => ({
        ...option,
        name: option.key.charAt(0).toUpperCase() + option.key.slice(1),
      })),
      toggles: [{ key: 'on_sale', label: 'On offer', count: offers.length }],
    },
  };
}

/** The shared demo shopper lives abroad; this shop's own lives in Iceland. */
const DEMO_HOMES: Record<string, Partial<AccountAddress>> = {
  'addr-home': {
    addressLine1: 'Laugavegur 12',
    addressLine2: '',
    postalCode: '101',
    city: 'Reykjavík',
  },
  'addr-studio': { addressLine1: 'Hafnarstræti 5', postalCode: '600', city: 'Akureyri' },
};
const DEMO_PHONE = '+354 555 0142';

function changed<T>(result: AccountResult<T>, change: (data: T) => T): AccountResult<T> {
  return result.ok ? { ok: true, data: change(result.data) } : result;
}

function withIcelandicPhone(profile: AccountProfile): AccountProfile {
  return profile.phone.startsWith('+1 ') ? { ...profile, phone: DEMO_PHONE } : profile;
}

function withIcelandicAddress(address: AccountAddress): AccountAddress {
  if (address.countryCode !== 'US') return address;
  return {
    ...address,
    ...DEMO_HOMES[address.id],
    countryCode: 'IS',
    phone: address.phone ? DEMO_PHONE : '',
  };
}

function sentInIceland(order: AccountOrderDetail): AccountOrderDetail {
  if (order.address.length === 0) return order;
  return {
    ...order,
    address: [order.address[0] ?? '', 'Laugavegur 12', '101 Reykjavík'],
    delivery: { kind: 'HOME', carrier: 'Sendillinn', place: '' },
  };
}

export function createDemoStorefront(options: DemoStorefrontOptions = {}): StorefrontSource {
  const order = buildOrder(options.orderStatus ?? 'shipped');
  const categoryPath = options.categoryPath ?? null;
  const route: StorefrontRoute = reactive({
    path: options.path ?? '',
    productHandle: options.productHandle ?? DEMO_STORE.productHandle,
    collectionHandle: options.collectionHandle ?? DEMO_STORE.collectionHandle,
    categorySlug: categoryPath === null ? null : (categoryPath.split('/').at(-1) ?? null) || null,
    categoryPath,
    orderToken: 'demo-order-token',
    query: options.query ?? null,
    page: 1,
    sort: options.sort ?? null,
    columns: options.columns ?? null,
    filters: options.filters ?? {},
    setQuery(patch: Record<string, string | string[] | null>) {
      for (const [key, value] of Object.entries(patch)) {
        if (key === 'q') {
          const first = Array.isArray(value) ? (value[0] ?? null) : value;
          route.query = first || null;
        } else if (key === 'page') {
          const first = Array.isArray(value) ? value[0] : value;
          const page = Number(first);
          route.page = Number.isFinite(page) && page > 0 ? page : 1;
        } else if (key === 'sort') {
          const first = Array.isArray(value) ? (value[0] ?? null) : value;
          route.sort = first || null;
        } else if (key === 'columns') {
          const first = Array.isArray(value) ? (value[0] ?? null) : value;
          route.columns = first || null;
        } else {
          const next = { ...route.filters };
          if (value === null) delete next[key];
          else next[key] = Array.isArray(value) ? value : [value];
          route.filters = next;
        }
      }
    },
  });
  async function ack(): Promise<StorefrontAck> {
    await nextTick();
    return options.failForms ? { ok: false, reason: 'failed' } : { ok: true };
  }
  const catalog: StorefrontCatalog = {
    product: (handle) =>
      createDemoResult([handle], () =>
        handle.value ? (PRODUCTS_FULL[handle.value] ?? null) : null
      ),
    collection: (handle) =>
      createDemoResult([handle], () => (handle.value ? (COLLECTIONS[handle.value] ?? null) : null)),
    category: (path) =>
      createDemoResult([path], () =>
        path.value ? placeCategory(CATEGORY_INDEX, path.value) : null
      ),
    categories: () => createDemoResult([], () => placedCategories(CATEGORY_INDEX)),
    collectionProducts: (collection, opts) =>
      createDemoResult([collection, opts], () => {
        const handle = demoCollectionHandle(collection.value);
        if (handle === null) return null;
        const info = COLLECTIONS[handle];
        if (!info) return null;
        const all = COLLECTION_ITEMS[handle] ?? [];
        const { page, pageSize, sort, filters } = opts.value;
        const { matching, facets } = listOf(all, filters);
        const ordered = sortCollectionItems(matching, sort);
        const start = (page - 1) * pageSize;
        return {
          items: ordered.slice(start, start + pageSize),
          total: ordered.length,
          facets,
        };
      }),
    products: (opts) =>
      createDemoResult([opts], () => {
        if (opts.value === null) return null;
        const { page, pageSize, sort, filters, categoryPath } = opts.value;
        const scope = categoryScopeOf(categoryPath);
        if (scope === null) return null;
        const { matching, facets } = listOf(scope, filters);
        const ordered = sortCollectionItems(matching, sort);
        const start = (page - 1) * pageSize;
        return {
          items: ordered.slice(start, start + pageSize),
          total: ordered.length,
          facets,
        };
      }),
    related: (handle, limit) =>
      createDemoResult([handle], () =>
        handle.value
          ? RELATED_ITEMS.filter((item) => item.handle !== handle.value).slice(0, limit)
          : []
      ),
    byHandles: (handles) =>
      createDemoResult([handles], () =>
        handles.value
          .map((handle) => PRODUCTS.find((product) => product.handle === handle))
          .filter((product): product is StorefrontProductListItem => Boolean(product))
      ),
    volatileByIds: (ids) => Promise.resolve(demoVolatileSnapshots(ids)),
    notifyBackInStock: () => ack(),
  };
  const search: StorefrontSearch = {
    run: (query) => createDemoResult([query], () => buildSearchResponse(query.value)),
  };
  const orders: StorefrontOrders = {
    current: (token) => createDemoResult([token], () => (token.value ? order : null)),
  };
  const forms: StorefrontForms = {
    definition: (key) =>
      createDemoResult([key], () =>
        demoFormDefinition(key.value, options.formLocale ?? 'en-US', DEMO_STORE.name)
      ),
    submit: async (key) =>
      options.failForms ? { ok: false, reason: 'unavailable' } : demoFormSubmit(key),
  };
  const commerce = options.commerce === undefined ? DEMO_COMMERCE : options.commerce;
  const { currency, cart } = createCurrencyStore(
    commerce,
    createCartStore(createDemoCartOps(options.cartLines ?? []))
  );
  const demoAccount = createDemoAccount({
    mode: options.account,
    currency: DEMO_COMMERCE.currency,
    lines: ORDER_LINES,
    dataTypes: options.accountDataTypes,
    dataRevealed: options.accountDataRevealed,
  });
  const account: StorefrontAccount = {
    ...demoAccount,
    profile: async () => changed(await demoAccount.profile(), withIcelandicPhone),
    addresses: async () =>
      changed(await demoAccount.addresses(), (all) => all.map(withIcelandicAddress)),
    orders: async (kind, page) => {
      const result = await demoAccount.orders(kind, page);
      if (!result.ok) return result;
      const items = await Promise.all(
        result.data.items.map(async (item) => {
          const detail = await demoAccount.order(item.id, kind);
          return detail.ok ? { ...item, total: detail.data.totals.total } : item;
        })
      );
      return { ok: true, data: { ...result.data, items } };
    },
    order: async (id, kind) => changed(await demoAccount.order(id, kind), sentInIceland),
  };
  const wishlist = createWishlistStore({ account: demoWishlistAccount(account) });
  if (typeof window !== 'undefined') startAccountSync({ account, cart, wishlist });
  return {
    ready: ref(true),
    commerce,
    route,
    catalog,
    cart,
    currency,
    shops: {
      list: () => createDemoResult([], () => options.shops ?? []),
      stock: async (variantIds) =>
        variantIds.map((variantId) => ({
          variantId,
          available: true,
          places: options.shopStock ?? [],
        })),
    },
    search,
    orders,
    forms,
    wishlist,
    history: createHistoryStore({
      initialRecentlyViewed: options.recentlyViewed ?? DEFAULT_RECENTLY_VIEWED,
    }),
    account,
  };
}
