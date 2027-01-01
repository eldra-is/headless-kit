import { nextTick, reactive, ref, watch, type Ref } from 'vue';
import {
  BEST_SELLER_HANDLES,
  COLLECTIONS,
  COLLECTION_HANDLES_BY_ID,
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
  demoImage,
  productPhotos,
  type DemoProductDef,
} from './demoData';
import { demoFormDefinition, demoFormSubmit } from './demoForms';
import { createCartStore, type CartOps, type CartSnapshot } from './cart';
import { createCurrencyStore } from './currency';
import { createDemoAccount, type DemoAccountMode } from './accountDemo';
import { createHistoryStore, createWishlistStore } from './history';
import { startAccountSync } from './accountSync';
import type { StorefrontAccount } from './account';
import type { DataType } from './dataTypes';
import { roundMoney } from './money';
import { optionDisplayType } from './options';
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

/**
 * Northwind Goods — the fictional store every commerce block demos against (plan §"Global
 * Constraints": Portland, Oregon studio, USD, free shipping over $80, 30-day returns, 10 %
 * newsletter code). This is the data `test/support/mountBlock.ts` and `.storybook/eldra.ts` inject
 * for every block/story/preview, and what `test/storefront/demo.spec.ts` checks against the
 * catalogue named in `eldra-starter-spec/02-blocks.md` (lines 3140–3142, 3270–3272, 3373–3375,
 * 3581–3583, 3692–3694, 3806–3811).
 *
 * Money is major units throughout — see `types.ts`.
 */

// ---------------------------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------------------------

/** The tree indexed both ways, for the trail and for placing the facet's own terms. */
const CATEGORY_INDEX = buildCategoryIndex(DEMO_CATEGORIES);

const NO_ATTRIBUTES: ProductFacetAttributes = { options: {} };
const PRODUCT_ATTRIBUTES = new Map<string, ProductFacetAttributes>();

/**
 * The attributes in `app/storefront/facets.ts`'s own shape — the same one `createGatewayStorefront`
 * builds from a product list row — so the demo and the live site filter *and* count by exactly the
 * same rules. Labels and swatches ride along with the values, which is what lets `deriveFacets`
 * answer a facet a shopper can read ("Oat", "M") rather than a raw key.
 *
 * `collections` is deliberately absent here and filled in by `attributesFor` instead: which
 * collections hold a product is a fact about the fixture's collections, which are declared below
 * this line.
 */
function registerAttributes(handle: string, def: DemoProductDef): void {
  PRODUCT_ATTRIBUTES.set(handle, {
    // The `id` is what a parent clause is resolved through — `matchesClause` walks a product's own
    // category up the tree — and what `categoryTermsOf` places the facet's own terms by.
    category: {
      id: def.category,
      slug: def.category,
      title:
        DEMO_CATEGORIES.find((category) => category.id === def.category)?.title ?? def.category,
    },
    options: {
      size: (def.sizes ?? []).map((size) => ({
        value: size,
        label: size.toUpperCase(),
      })),
      colour: (def.colours ?? []).map((colour) => ({
        value: colour.name.toLowerCase(),
        label: colour.name,
        swatch: colour.swatch,
      })),
    },
  });
}

function buildListItem(def: DemoProductDef): StorefrontProductListItem {
  registerAttributes(def.handle, def);
  return {
    handle: def.handle,
    title: def.title,
    url: `/products/${def.handle}`,
    featuredImage: demoImage(productPhotos(def.handle)[0], def.title),
    price: { amount: def.amount, compareAt: def.compareAt ?? null },
    rating: def.rating ?? null,
    colours: def.colours,
    ...(def.vendor === undefined ? {} : { vendor: def.vendor }),
    ...(def.isNew === true ? { isNew: true } : {}),
    stock: def.stock,
    available: def.available,
    productId: def.handle,
  };
}

/** The Northwind catalogue — exactly the twelve products the block specs name. */
export const PRODUCTS: StorefrontProductListItem[] = PRODUCT_DEFS.map(buildListItem);

/**
 * One option as the fixture declares it: the merchant's facts — the key, the label, the display kind
 * and the values — with `type` derived from the kind *and the values* by the same function the
 * gateway source uses (`optionDisplayType`). Going through it rather than writing `'swatches'` is
 * what keeps Storybook honest: the demo's swatches are there for the reason the live site's are, and
 * a fixture that declared `kind: 'color'` and forgot the colours would draw pills here exactly as it
 * would on a real store.
 */
function demoOption(
  option: Omit<StorefrontProduct['options'][number], 'type'>
): StorefrontProduct['options'][number] {
  return { ...option, type: optionDisplayType(option.kind, option.values) };
}

function buildFullProduct(def: DemoProductDef): StorefrontProduct {
  const listItem = buildListItem(def);
  return {
    ...listItem,
    variantId: def.variantId,
    images: [
      demoImage(productPhotos(def.handle)[0], def.title),
      demoImage(productPhotos(def.handle)[1], `${def.title}, alternate view`),
      demoImage(productPhotos(def.handle)[2], `${def.title}, in use`),
    ],
    options: (def.options ?? []).map(demoOption),
    // Walked up the fixture's own tree from the product's category, exactly as
    // `createGatewayStorefront` walks the store's: `Home / Ceramics` for a mug, `Knitwear` for a
    // sweater, and each level a link into the catalogue filtered by it. Hand-written levels used to
    // stand here, pointing at `/collections/knitwear/sweaters` — a route this theme has never served.
    categoryTrail: categoryTrailFor(CATEGORY_INDEX, def.category),
    description: def.description ?? `${def.title}, from ${DEMO_STORE.maker}.`,
    inventory: def.available ? 42 : 0,
    shipsBy: def.available ? 'Tue 29 Sep – Thu 1 Oct' : null,
  };
}

const PRODUCTS_FULL: Record<string, StorefrontProduct> = Object.fromEntries(
  PRODUCT_DEFS.map((def) => [def.handle, buildFullProduct(def)])
);

/** Every fixture product a volatile refresh could be asked about, by the id a card carries. */
const PRODUCTS_BY_ID = new Map(PRODUCTS.map((product) => [product.productId, product]));

/**
 * The demo half of `catalog.volatileByIds`. The fixture never changes, so this always answers with
 * exactly the values the page already has — which is the point: it proves the refresh path end to
 * end (ids out, snapshots back, `applyVolatileSnapshots` keeping every object at its identity)
 * without a story or a spec ever seeing a price move under it.
 *
 * An id the catalogue does not know is simply absent from the answer, the same way the gateway's
 * own `id:in:` read answers, and no `inventory` is reported — the products list carries none.
 */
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

const RELATED_ITEMS = RELATED_HANDLES.map((handle) =>
  PRODUCTS.find((product) => product.handle === handle)!
);

// ---------------------------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------------------------

const BEST_SELLER_ITEMS: StorefrontProductListItem[] = BEST_SELLER_HANDLES.map((handle) =>
  PRODUCTS.find((product) => product.handle === handle)!
);

/** The id the demo fixture knows a collection by — the value a `reference` field
 *  carries for it, so a story or a test can seed one without repeating a uuid. */
export function demoCollectionId(handle: string): string | null {
  const found = Object.entries(COLLECTION_HANDLES_BY_ID).find(([, slug]) => slug === handle);
  return found?.[0] ?? null;
}

/** Collections whose items are a curated list rather than `buildCollectionItems`'s generic cycle
 *  through `PRODUCTS` by position — currently only `best-sellers`. */
const COLLECTION_ITEMS: Record<string, StorefrontProductListItem[]> = {
  [DEMO_STORE.bestSellers]: BEST_SELLER_ITEMS,
};

/**
 * **The whole catalogue**, as `catalog.products` answers it: every fixture product, padded with the
 * same suffixed clones a collection is padded with, so the `/products` page has a realistic number of
 * rows to page and count over rather than the fixture's twelve.
 */
const CATALOGUE_ITEMS: StorefrontProductListItem[] = buildCollectionItems(48);

function buildCollectionItems(total: number): StorefrontProductListItem[] {
  return Array.from({ length: total }, (_, i) => {
    const base = PRODUCTS[i % PRODUCTS.length]!;
    const cycle = Math.floor(i / PRODUCTS.length);
    if (cycle === 0) return base;
    const suffix = `-${cycle + 1}`;
    const handle = `${base.handle}${suffix}`;
    // A clone is the same product in the shopper's eyes, so it filters and sorts identically.
    registerAttributes(handle, PRODUCT_DEFS[i % PRODUCTS.length]!);
    return {
      ...base,
      handle,
      url: `${base.url}${suffix}`,
      productId: `${base.productId}${suffix}`,
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Filtering and sorting a collection — what a real backend does for `collectionProducts`
// ---------------------------------------------------------------------------------------------

/**
 * How the demo answers a facet request: `app/storefront/facets.ts` is the pass itself — shared
 * with `createGatewayStorefront`, so the demo and the real site filter by exactly the same rules —
 * and this supplies the per-product attributes a product *card* does not carry (`category`,
 * `sizes`, `colours`). Without an answer here the shopper's filter changed the URL, the chips and
 * the active-filter row while the grid and the count stayed exactly as they were, which is worse
 * than not offering filters at all.
 */
/**
 * The products a **category page** lists: the catalogue narrowed to one category's whole subtree,
 * which is what the platform's `categoryId` parameter matches. `CATALOGUE_ITEMS` for no path at all
 * (every other page), and `null` for a path no category occupies — the fixture's own version of
 * "no such page".
 */
function categoryScopeOf(
  categoryPath: string | undefined
): StorefrontProductListItem[] | readonly StorefrontProductListItem[] | null {
  if (categoryPath === undefined || categoryPath === '') return CATALOGUE_ITEMS;
  const scopeId = CATEGORY_INDEX.idByPath.get(categoryPath);
  if (scopeId === undefined) return null;
  return CATALOGUE_ITEMS.filter((item) => {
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

/**
 * Which of the fixture's collections hold a product — the `collection` filter group's own data,
 * and the one attribute a real backend answers from a join table rather than from the product.
 *
 * Declared as a rule rather than a list so a clone (`merino-crew-sweater-2`) belongs wherever the
 * product it copies does: the winter edit is the demo's catch-all, `winter-knitwear` is its
 * knitwear, and `best-sellers` is the curated list `BEST_SELLER_HANDLES` names.
 */
function collectionsOf(item: StorefrontProductListItem): ProductFacetTerm[] {
  const handles = [DEMO_STORE.everythingCollection];
  const ofCategory =
    DEMO_STORE.categoryCollections[PRODUCT_ATTRIBUTES.get(item.handle)?.category?.slug ?? ''];
  if (ofCategory !== undefined) handles.push(ofCategory);
  if (BEST_SELLER_HANDLES.includes(baseHandleOf(item))) handles.push(DEMO_STORE.bestSellers);
  return handles.map((handle) => ({
    slug: handle,
    title: COLLECTIONS[handle]?.title ?? handle,
    id: demoCollectionId(handle) ?? handle,
  }));
}

/**
 * The `sortOptions` values `collection-grid` offers. `featured` is the fixture's own curated order,
 * `newest` its reverse (the list is written oldest-first), and `best-selling` follows
 * `BEST_SELLER_HANDLES` with everything it does not name keeping its relative order behind them —
 * the demo has no per-product sales figures, and inventing some would be a fake statistic.
 *
 * Returns a new array; `Array.prototype.sort` is stable in every supported runtime, so equal keys
 * keep the collection's own order.
 */
function sortCollectionItems(
  items: readonly StorefrontProductListItem[],
  sort: string | undefined
): StorefrontProductListItem[] {
  const list = [...items];
  if (sort === undefined || sort === '' || sort === 'featured') return list;
  if (sort === 'newest') return list.reverse();
  if (sort === 'price-asc') return list.sort((a, b) => a.price.amount - b.price.amount);
  if (sort === 'price-desc') return list.sort((a, b) => b.price.amount - a.price.amount);
  if (sort === 'best-selling') {
    const rank = (item: StorefrontProductListItem): number => {
      const index = BEST_SELLER_HANDLES.indexOf(baseHandleOf(item));
      return index === -1 ? BEST_SELLER_HANDLES.length : index;
    };
    return list.sort((a, b) => rank(a) - rank(b));
  }
  return list;
}

/** A collection clone (`merino-crew-sweater-2`) ranks as the product it is a copy of. */
function baseHandleOf(item: StorefrontProductListItem): string {
  return PRODUCTS.some((product) => product.handle === item.handle)
    ? item.handle
    : item.handle.replace(/-\d+$/, '');
}

// ---------------------------------------------------------------------------------------------
// Order NW-10482 (`order-status`'s default content, spec lines ~3806–3835)
// ---------------------------------------------------------------------------------------------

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

/**
 * Exported so `order-status` can fall back to the same sample order the demo
 * storefront itself serves (`createDemoStorefront().orders.current`, `status` defaulting to
 * `'shipped'`) for its own "freshly inserted in the editor, no order token yet" case (spec →
 * States, "no empty layout") — without constructing a whole second `StorefrontSource` just to
 * reach one order.
 */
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
        'Cancelled at your request on 19 September. A refund of $263.52 is on its way to Visa ending 4242 and should appear within 5 business days.',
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
        'Storms in the North Sea have held up our carrier. New estimate: Monday 30 September. Sorry for the wait.',
    };
  }
  if (status === 'delivered') return withTracking;
  return { ...withTracking, eta: 'Thursday 26 September' };
}

// ---------------------------------------------------------------------------------------------
// Search — case-insensitive match on title, category and journal titles/deks; an empty query has
// nothing to search for, and a near miss gets a "did you mean" suggestion (spec `02-blocks.md`
// "Search results page" → Default content, the "linen" query and the "linnen napkns" no-results
// example).
// ---------------------------------------------------------------------------------------------

function normalise(text: string): string {
  return text.trim().toLowerCase();
}

function includesQuery(haystack: string, query: string): boolean {
  return normalise(haystack).includes(query);
}

/** Plain Levenshtein edit distance — short search terms only, never a document. */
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

/**
 * The closest `SEARCH_TERMS` entry within a quarter of its own length (at least 2 edits of
 * slack) — a real "did you mean" for a near miss ("linnen napkns" → "linen napkins"), not a guess
 * for a query that shares nothing with the catalogue.
 */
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

// ---------------------------------------------------------------------------------------------
// Demo cart — a small, generic in-memory engine (not the spec's exact cart-block fixture, which
// is that block's own mock/preview content; this is the "server" every block's own story adds
// items to).
// ---------------------------------------------------------------------------------------------

/** The demo account's favourites by the fixture's own products, whose ids are their handles. */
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

/** The demo store's one gift card, for a story or a test that pays with it. */
export const DEMO_GIFT_CARD = { code: 'GC-DEMO1-00X9K', last4: '0X9K', balance: 50 };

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
    // A cart never knows what delivery costs: that is the checkout's to say.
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
        const unitPrice = product?.price.amount ?? 0;
        lines = [
          ...lines,
          {
            id: `line-${nextLineId++}`,
            productId,
            variantId,
            title: product?.title ?? 'Product',
            url: product?.url ?? '#',
            variantLabel: product?.colours?.[0]?.name ?? '',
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
      if (code !== 'WINTER15') return { ack: { ok: false, reason: 'invalid' } };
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
    // Forgetting the cart empties it, the way a new guest cart starts empty.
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

// ---------------------------------------------------------------------------------------------
// StorefrontResult helper — resolves on the next tick, so every consumer sees a real (if brief)
// `pending` transition instead of already-resolved data, matching the gateway's own async shape.
// ---------------------------------------------------------------------------------------------

/** The handle behind a selector: a slug as given, an id through the fixture's own
 *  id map — the demo's stand-in for the gateway's by-id lookup. */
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
  // The fixture is synchronous and never goes stale, so nothing here ever revalidates — the field
  // exists because `StorefrontResult` has it, and a block must read the same shape from either
  // source.
  const revalidating = ref<ReadonlySet<VolatileKey>>(new Set());

  async function load(): Promise<void> {
    // Server rendering gets one pass and no second chance: whatever the first render produced is
    // the prerendered HTML, so a read that answers "later" bakes the skeleton into the page — the
    // very defect this theme's gateway storefront was made prerender-aware to close
    // (`app/storefront/prerender.ts`). The fixture is synchronous, so off a browser it answers
    // inside the render rather than on the next tick. Nothing hydrates a demo-rendered page (the
    // demo backs Storybook and the tests; a real site reads the gateway), so the browser keeps the
    // asynchronous shape below, which is what lets a block spec observe a real pending transition.
    if (typeof window === 'undefined') {
      loading.value = true;
      error.value = null;
      data.value = resolve();
      pending.value = false;
      loading.value = false;
      return;
    }
    // The fixture answers on the next tick rather than instantly, so a block sees the same
    // `loading` → settled sequence it sees from a real read; `pending` still only means "nothing
    // to show yet", so a reload over existing fixture data never raises it.
    loading.value = true;
    // Same three flags as the gateway's (`types.ts`): `pending` is the skeleton state — a read in
    // flight with nothing to show — so a reload over fixture data never raises it, and an answer
    // of "nothing" clears it rather than leaving the block loading forever.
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

// ---------------------------------------------------------------------------------------------
// createDemoStorefront
// ---------------------------------------------------------------------------------------------

export interface DemoStorefrontOptions {
  orderStatus?: StorefrontOrderStatus;
  /** What the demo store sells in; `DEMO_COMMERCE` by default, `null` for a store that publishes
   *  no currency at all. */
  commerce?: StorefrontCommerce | null;
  recentlyViewed?: string[];
  /** The shop's places, and what each has of any variant. None by default. */
  shops?: StorefrontShop[];
  shopStock?: StorefrontShopStock[];
  query?: string;
  collectionHandle?: string;
  productHandle?: string;
  /** Makes `forms.submit` (and `catalog.notifyBackInStock`) fail, for the "service is down" states. */
  failForms?: boolean;
  /** The locale the demo forms are written in; `en-US` by default. */
  formLocale?: string;
  /** Seeds the cart with these lines, e.g. `DEMO_CART_LINES` — the demo cart is empty otherwise. */
  cartLines?: StorefrontCartLine[];
  /** Seeds `route.sort` — restores `collection-grid`'s sort choice the way a shared URL would. */
  sort?: string;
  /** Seeds `route.columns`. */
  columns?: string;
  /** Seeds `route.filters` — restores `collection-grid`'s filter selection and price range. */
  filters?: Record<string, string[]>;
  /**
   * Seeds the **category page**'s route context: a category's canonical path (`home/ceramics`), the
   * ancestors' slugs root first then its own. Absent — the default — is a route that is not a
   * category page at all, so `collection-grid` in `category` scope, `collection-header`'s category
   * mode and `breadcrumbs`' `fromCategory` each draw nothing, exactly as they do on a product page.
   */
  categoryPath?: string;
  /** Seeds `route.path`, which a spec then changes to navigate; empty (the default) is no router. */
  path?: string;
  /** Who is signed in (`./accountDemo.ts`): a consumer by default. */
  account?: DemoAccountMode;
  /** The account's saved data types (`DemoAccountOptions.dataTypes`); the demo's two by default. */
  accountDataTypes?: DataType[] | 'disabled';
  /** Whether the sign-in is recent enough to show private values; true by default. */
  accountDataRevealed?: boolean;
}

/** Northwind fixtures in the theme's own view types — the "knobs" are exactly what a block spec
 * needs to demonstrate its states. */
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
          // Every other key is a `collection-grid` filter or its price range — kept generically
          // (see `types.ts`'s own doc comment on `StorefrontRoute.filters`) rather than named here.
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
    /** The category page's own read, over the fixture's tree — the same `placeCategory` walk the
     *  gateway source runs, so a Storybook story and a spec see exactly what the live site does. */
    category: (path) =>
      createDemoResult([path], () =>
        path.value ? placeCategory(CATEGORY_INDEX, path.value) : null
      ),
    categories: () => createDemoResult([], () => placedCategories(CATEGORY_INDEX)),
    /**
     * Honours `sort` and `filters`, not just `page`/`pageSize`. It used to destructure only the
     * paging pair, so in the scaffolded site and the collection sample page — both demo-backed —
     * choosing a filter or a sort updated the URL, the chips and the active-filter row while the
     * grid and the `total` never moved, and the drawer's "Show N products" button always quoted the
     * unfiltered count. `total` is now the size of the *filtered* set, which is what the grid's
     * count line and its paging both read.
     */
    collectionProducts: (collection, opts) =>
      createDemoResult([collection, opts], () => {
        const handle = demoCollectionHandle(collection.value);
        if (handle === null) return null;
        const info = COLLECTIONS[handle];
        if (!info) return null;
        const all = COLLECTION_ITEMS[handle] ?? buildCollectionItems(info.productCount);
        const { page, pageSize, sort, filters } = opts.value;
        // The tree goes in, so a shopper ticking a **parent** category gets the products in its
        // children — what the platform's own `categoryId` filter does, and what the nested category
        // group the panel draws from these same facets promises.
        const matching = filterItems(all, filters, attributesFor, CATEGORY_INDEX);
        const ordered = sortCollectionItems(matching, sort);
        const start = (page - 1) * pageSize;
        return {
          items: ordered.slice(start, start + pageSize),
          total: ordered.length,
          // The same derivation `createGatewayStorefront` runs, over the whole collection rather
          // than over one fetched page: the vocabulary is every value the collection holds, and
          // each family's counts leave that family's own filter out (`deriveFacets`), so ticking
          // one colour narrows the sizes and leaves the other colours countable.
          facets: deriveFacets(all, {
            filters,
            attributesFor,
            categories: CATEGORY_INDEX,
          }),
        };
      }),
    /**
     * The whole catalogue, under exactly the same rules as one collection's products — the read behind
     * the `/products` page. The one difference is the scope, and therefore the one group a collection
     * scope cannot narrow by: nothing is `unfilterable` here, so ticking a collection really does
     * intersect (`filterItems` reads each product's own collections from `attributesFor`).
     *
     * The scope is every product the fixture has, clones included (`buildCollectionItems` is how the
     * demo gets past twelve), so the counts and the paging read like a real store's rather than like a
     * one-page list.
     */
    products: (opts) =>
      createDemoResult([opts], () => {
        if (opts.value === null) return null;
        const { page, pageSize, sort, filters, categoryPath } = opts.value;
        // **A category page narrows the scope itself**, before a single filter is applied — the
        // platform's `categoryId` matches a whole subtree, so this is the fixture's own version of
        // that. A path no category occupies is `null` (the grid's empty state), never the unscoped
        // catalogue, which is the same answer an unknown collection handle gets.
        const scope = categoryScopeOf(categoryPath);
        if (scope === null) return null;
        const matching = filterItems(scope, filters, attributesFor, CATEGORY_INDEX);
        const ordered = sortCollectionItems(matching, sort);
        const start = (page - 1) * pageSize;
        return {
          items: ordered.slice(start, start + pageSize),
          total: ordered.length,
          // Counted over the **scope**, not the whole catalogue: on a category page the `category`
          // group lists that category's children with the counts they have inside it.
          facets: deriveFacets(scope, {
            filters,
            attributesFor,
            categories: CATEGORY_INDEX,
          }),
        };
      }),
    // The product itself is never one of its own related products — the gateway drops it before
    // taking `limit` (`relatedProducts`), so a row asked for 4 shows 4, here as there.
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
  const account = createDemoAccount({
    mode: options.account,
    lines: ORDER_LINES,
    currency: commerce?.currency,
    dataTypes: options.accountDataTypes,
    dataRevealed: options.accountDataRevealed,
  });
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
