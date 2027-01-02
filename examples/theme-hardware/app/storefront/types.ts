import type { InjectionKey, Ref } from 'vue';
import type { EldraClient, EldraLocation } from '@eldrajs/sdk';
// Type-only, so nothing of the Nuxt module (a build-time entry that reaches for `@nuxt/kit` and
// `node:fs`) can reach an app bundle or a Storybook story through this import.
import type { StoreCommerce } from '@eldrajs/theme-nuxt/commerce';
import type { AccountResult, StorefrontAccount } from './account';
import type { CartStore } from './cart';
import type { CurrencyStore } from './currency';
import type { StorefrontForms } from './formTypes';

export type * from './formTypes';

/**
 * The theme's own view types for commerce data. `@eldrajs/sdk`'s
 * response types (`EldraContractResponse<...>`) are contract-derived and resolve to `unknown`
 * without the Vite plugin's generated `contract.ts` augmentation (headless-kit `CLAUDE.md`
 * invariant: "the SDK ships no response types"), so a block never consumes them directly —
 * `gateway.ts` maps a live response into the narrow shapes below, and `demo.ts` builds the same
 * shapes by hand from the Northwind fixtures. Both are checked by `pnpm --filter starter-nuxt
 * typecheck`, which is the only place these types are proven against real usage (a block's own
 * `.spec.ts` proves it renders them; nothing here talks to a network).
 *
 * Money fields (`StorefrontPrice.amount`/`compareAt`, cart line/total amounts, order totals) are
 * always in **major units** — 28 is twenty-eight dollars, not twenty-eight cents — because that is
 * what the gateway sends. `@eldrajs/ui`'s `Price`/`ProductCard` read minor units, so a value from
 * here goes through `toMinorUnits()` (`app/storefront/money.ts`) on its way into one of those, and
 * through `formatMoney()` when it has to appear inside a sentence. Which currency they are in is
 * the store's own, never the content locale's: see `StorefrontCommerce` below.
 */

/**
 * What the store sells in, as the platform publishes it: the organisation's own commerce settings,
 * read once at build by `@eldrajs/theme-nuxt` and handed to the app on
 * `runtimeConfig.public.eldra.commerce`. `null` on a store that has not configured commerce.
 *
 * `{ currency, taxInclusivePricing, defaultTaxRate }`, and **not re-declared here**: the module
 * that writes the key publishes its type, so this is an alias. A theme that hand-copies the record
 * is a theme that stops compiling, or quietly stops reading a field, the first time the platform
 * adds one.
 *
 * `currency` reaches `@eldrajs/ui`'s components through `CURRENCY_KEY`
 * (`app/plugins/eldra-ui-messages.ts`), which is where every `<Price>` and every `useMoney()` call
 * takes it from. The rest is what this type is carried around for: `taxInclusivePricing` tells a
 * block whether the amounts it is showing already contain VAT ("incl. VAT" vs. "excl. VAT", tax
 * "calculated at checkout"), and `defaultTaxRate` is the fraction applied to shipping and to
 * products with no rate of their own.
 */
export type StorefrontCommerce = StoreCommerce;

export interface StorefrontMedia {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface StorefrontPrice {
  /** Major units. */
  amount: number;
  /** Major units. Sale styling/badge only apply when this is greater than `amount`. */
  compareAt?: number | null;
  /**
   * Major units. A signed-in customer's list price (WS-2066): the platform answers it beside a
   * customer's own price from a price list. Greater than `amount`, the price reads "Your price"
   * with this struck through and "X% below list price"; never a sale. Absent for every visitor
   * without a customer price, and never baked into a prerendered page.
   */
  listPrice?: number | null;
  /** "From $X" for a product whose variants span more than one price. */
  from?: boolean;
  /** The currency `amount` is in. Absent: the store's own (`StorefrontCommerce.currency`). */
  currency?: string;
  /** `false`: no price in the visitor's currency; `amount` is then the price in `currency`. */
  soldInCurrency?: boolean;
}

/** One short fact about a product: `text` is ready to print, `number` is there to be formatted. */
export interface StorefrontProductFact {
  /** `<schema>.<field>`. */
  key: string;
  label: string;
  text: string;
  number?: number;
  unit?: string;
}

export interface StorefrontProductListItem {
  handle: string;
  title: string;
  url: string;
  featuredImage?: StorefrontMedia | null;
  price: StorefrontPrice;
  rating?: { value: number; count: number } | null;
  /**
   * The product is new in: the card's "New" badge. The platform's list read carries no such flag
   * today, so only the demo source sets it; absent reads as not new. A sale badge wins over it.
   */
  isNew?: boolean;
  /**
   * The dots a card shows under its image, in the store's own order.
   *
   * **A source fills it from the product's `color`-kind option** — its values' `swatch` colours,
   * named by their labels (`gateway.ts`'s `mapProductListItem`, the fixture in `demoData.ts`) — so a
   * merchant who left the option on `none` gets no dots, whatever the option is called. **Absent**
   * when the source cannot say: the web contract gives a *list* row `options`, and the platform leaves
   * them out of every list it answers today, which is a different answer from a product with no colours (`[]`), and
   * `app/storefront/facets.ts` reads the two apart (`optionValuesOf`).
   */
  colours?: Array<{ name: string; swatch: string }>;
  stock: 'in' | 'low' | 'out' | 'preorder';
  available: boolean;
  /** How many variants the product has; above 1 the shopper chooses on its page. */
  variantCount?: number;
  /** The names of its first option's values ("180 mm"). Absent when the list read carries no options. */
  firstOptionValues?: string[];
  /** The names of every option's values by the option's key, for a card that names them ("16 GB"). */
  optionValues?: Record<string, string[]>;
  /**
   * Every variant a shopper can choose, in the product page's order. With one, a card can add it to
   * the cart without reading the product. Absent from a platform older than web contract 6.65.0.
   */
  variantIds?: string[];
  /** The short facts the merchant marked for a card, at most six (`./facts.ts` writes one). */
  facts?: StorefrontProductFact[];
  /**
   * **Who made it** — the product's brand as the catalogue names it (the maker line above a product
   * page's title, and under a card's). Absent when the product has no brand; never the shop's own
   * name standing in for one.
   */
  vendor?: string;
  /**
   * The **catalog product's** id — what a volatile refresh addresses this row by
   * (`app/storefront/volatile.ts`) and what a cart add has to send as its `productId`.
   *
   * A cart add names a variant as well: the one in `variantIds` when there is exactly one, else one
   * read from the product (`catalog.product`).
   */
  productId: string;
}

/**
 * A product a **search** found. Every field is a catalogue card's, with one difference: the price
 * may be unknown.
 *
 * The search endpoint carries no money at all, so `search.run()` reads the prices it can from the
 * catalogue itself (`gateway.ts`'s `pricedSearchResponse`) and leaves this `null` for a product it
 * could not — a pricing read that failed, or a found id the catalogue did not return (a stale
 * index, a product deleted since the index was written).
 *
 * `null`, never `0`. A zero amount is a *real* price in the store's currency, and every consumer
 * formats it: the shopper would read "$0.00", which is a worse answer than no answer. What each
 * surface does with an unknown price is its own decision — `SearchResultItem.price` is optional, so
 * a suggestion row keeps the product and drops the price; `ProductCardProduct.price` is required, so
 * `toProductCard()` renders no card at all (see its own comment).
 */
export interface StorefrontSearchProduct extends Omit<StorefrontProductListItem, 'price'> {
  price: StorefrontPrice | null;
}

/**
 * **How the merchant chose to display a variant option**, stored on the option itself by the
 * platform and set in Studio's "Display as" select.
 *
 * `none` is every option that came before the field existed and every option a merchant left alone —
 * a plain list of values. `color` means the values carry a `swatch` each and the picker draws
 * circles. `custom` is a value-list option the merchant has given a **name** to
 * (`StorefrontProductOption.metadata`): it draws as pills like `none`, and the name is there for a
 * theme that wants to render that one option its own way.
 *
 * Read it from a platform that sends it, and **never from the option's key**. The whole point of the
 * field is that `"Colour"`, `"Color"` and `"Litur"` are a merchant's words for an option, not an
 * instruction to the theme, which is what every storefront used to guess from. (A source with no
 * platform to ask derives it from what it does have — `app/storefront/facets.ts` reads the demo's
 * own facets off its values' swatches — but never from the key either.)
 */
export type StorefrontOptionKind = 'none' | 'color' | 'custom';

export interface StorefrontProductOption {
  name: string;
  label: string;
  /** The merchant's own display choice, as the platform stores it. `none` for a source that does not
   *  say — a gateway older than the contract that added it, or a kind this theme cannot draw. */
  kind: StorefrontOptionKind;
  /**
   * **The merchant's name for a `custom` option** — their own vocabulary (`fabric`, `fit`), limited
   * to `[A-Za-z0-9_.-]` by the platform so it is safe to switch on. Absent on every other kind, and
   * absent on a `custom` option a source could not name.
   *
   * Nothing in this theme branches on it: `custom` renders as pills, exactly as `none` does. It is
   * carried so a customer's own fork can render one named option differently without having to match
   * on a label a merchant may translate — see `docs/starter-kit.md`.
   */
  metadata?: string;
  /**
   * **Derived from `kind` and the values' own colours, never from the option's name**: swatches for a
   * `color` option that has at least one `swatch` to show, pills for everything else — including a
   * `color` option whose colours the merchant has not picked or has cleared, because a swatch picker
   * with nothing to paint hides every value's name in visually hidden text. One place makes that
   * decision, `app/storefront/options.ts`'s `optionDisplayType`, and a filter group makes the same
   * one from the same evidence. Kept as its own field because it is what `@eldrajs/ui`'s
   * `VariantPicker` takes.
   */
  type: 'swatches' | 'pills';
  /** `swatch` is a CSS colour from the store — content, never a design token — and the platform
   *  allows one only on a `color`-kind option. */
  values: Array<{ value: string; label: string; swatch?: string; available: boolean }>;
}

export interface StorefrontProduct extends StorefrontProductListItem {
  /**
   * The **variant** the page would add to the cart: the product's first buyable one
   * (`gateway.ts`'s `mapProductDetails`). Distinct from the inherited `productId`, and both halves
   * are sent on an add — the cart service looks the pair up together and refuses a variant that
   * does not belong to the product it was given.
   */
  variantId: string;
  images: StorefrontMedia[];
  /** Pictures that show one value of an option (a colour), by the option's `name` and the value's `value`. */
  optionImages?: Array<{ option: string; value: string; images: StorefrontMedia[] }>;
  options: StorefrontProductOption[];
  categoryTrail: Array<{ label: string; href: string }>;
  description: string;
  /** The description as the rich text it is stored as; absent from a source that has only plain text. */
  descriptionDoc?: { type: string; content?: unknown[] };
  /**
   * Real units of the variant this page would sell — `variantId` above — or `null`. `null` covers two
   * different stores and one honest refusal: a store that tracks no units at all, a read that could
   * not reach inventory, and a product whose count cannot be attributed to one variant (a source that
   * knows M has two left but cannot say the shopper is looking at M sends none, because "only 2 left
   * in L" is worse than no line at all). Either way the low-stock line is simply left off.
   */
  inventory: number | null;
  shipsBy?: string | null;
  /**
   * **Every variant, with the price and stock the page's own variant resolves from** — what the
   * page's structured data writes one offer per. Absent from a source that has no variants to
   * list (the demo), where the structured data falls back to one offer from `price` and `stock`.
   * `barcode` is the catalog's free text; the structured-data builder validates it as a GTIN.
   */
  variants?: StorefrontProductVariant[];
}

export interface StorefrontProductVariant {
  sku: string;
  barcode: string | null;
  /** Major units, like every amount in this file. */
  price: number;
  compareAt: number | null;
  /** As on `StorefrontPrice`. */
  currency?: string;
  soldInCurrency?: boolean;
  /** `variantStock`'s four states for this variant: `out` for an unpublished one. */
  stock: 'in' | 'low' | 'out' | 'preorder';
  /**
   * What the buy box resolves the shopper's selection to (WS-2067). Absent from a source that cannot
   * say which option values a variant has; the buy box then works per option value, as it did.
   */
  id?: string;
  /** The variant's value per option: keyed by `StorefrontProductOption.name`, valued by a value's `value`. */
  options?: Record<string, string>;
  /** Published, and in stock or open to back-order: what an add of this variant needs. */
  buyable?: boolean;
  /** Real units on hand, or `null` when the store does not count them. */
  inventory?: number | null;
  /** A signed-in customer's list price, above `price` (WS-2066). Major units. */
  listPrice?: number;
}

/**
 * A product's prices in one currency the store sells in, for its structured data (WS-1943): a page
 * built once, in the default currency, still carries an offer per currency. Major units. Stock is
 * the same in every currency, so the page's own product says it.
 */
export interface StorefrontCurrencyOffers {
  currency: string;
  price: { amount: number; compareAt: number | null };
  variants: Array<{ sku: string; price: number; compareAt: number | null }>;
}

export interface StorefrontCollectionInfo {
  handle: string;
  title: string;
  description?: string | null;
  image?: StorefrontMedia | null;
  productCount: number;
}

/** One level of a category trail or child strip: what a shopper reads, and the canonical path its
 *  own page sits at (the ancestors' slugs, root first, then its own). */
export interface StorefrontCategoryRef {
  slug: string;
  title: string;
  path: string;
  /** The merchant's picture of the category, where the platform has one. */
  image?: StorefrontMedia;
}

/**
 * **One category, placed in the store's tree** — what a category page is drawn from.
 *
 * The catalog's own read answers `{id, slug, title, parentId}` rows and no trail at all, so every
 * field below the first three is the storefront's walk up and down that tree: `ancestors` root
 * first and excluding the category itself (the page's breadcrumb trail), `children` the **direct**
 * children only, in the list's own order (the header's strip of chips — one level, because a
 * grandchild belongs on its own parent's page).
 *
 * A category the tree cannot place — a parent since unpublished, a `parentId` cycle — is not a
 * category this answers at all: it has no canonical path, so it has no page.
 */
export interface StorefrontCategory extends StorefrontCategoryRef {
  /** The catalog id, which is what a subtree filter is sent as. */
  id: string;
  ancestors: StorefrontCategoryRef[];
  children: StorefrontCategoryRef[];
}

/**
 * One term of a `categories` / `collections` facet.
 *
 * `slug` is the value a filter is expressed with — it is what goes in the URL and in the request —
 * while `title` is what the shopper reads and `id` is the catalog object's own id. The server-side
 * facets carry a real `id`; the client-side fallback (`app/storefront/facets.ts`) has none to carry
 * and repeats the slug there, so nothing may treat `id` as a catalog id without knowing which
 * source filled it in.
 */
export interface CatalogFacetTerm {
  id: string;
  slug: string;
  title: string;
  count: number;
  /**
   * **The id of this term's parent category, or `null` for a root** — what makes the `categories`
   * facet a tree rather than a flat list, and what `collection-grid` draws its indented parent rows
   * from.
   *
   * `undefined` means "this source cannot place the term", which is not the same answer as `null`
   * ("it is a root"): the panel then renders the family flat, exactly as it did before any of this
   * existed.
   *
   * **Only a source that placed its own terms sets it.** The gateway carries the platform's own facet
   * `parentId` through (public contract 3.8.0, which omits the key for a root; it is normalised to
   * `null` once any term in the family is placed), and the demo source fills it from its own fixture
   * tree. It is never synthesised from the store's category list to fill a gap: a parent row is only
   * worth drawing where the platform can also *filter* by one, which is what `categoryCounts` below
   * says and why the two are read together. Never set on `collections`: collections are a flat
   * vocabulary.
   */
  parentId?: string | null;
}

/** One value of a variant-option facet. `swatch` is a CSS colour from the store — content, never
 *  a design token — and is absent for an option that is not a colour. */
export interface CatalogFacetOptionValue {
  value: string;
  label: string;
  swatch?: string;
  count: number;
  /**
   * The size system this value belongs to ("Knitwear", "Socks (EU)"), so sizes are grouped under
   * one sub-heading per system rather than mixed in one grid. Not sent by any storefront today —
   * a Core follow-up, scheduled separately — so `blocks/collection-grid/parts/groups.ts` draws a
   * `size` option as a plain `list` facet until a value here arrives, at which point the same
   * option becomes a `size` facet with its tiles grouped by this field.
   */
  group?: string;
}

/** One variant option, by the key a filter names it with (`colour`, `size`). */
export interface CatalogFacetOption {
  key: string;
  name: string;
  /**
   * The merchant's display choice for this option (`StorefrontOptionKind`), carried through from the
   * platform's own facets so a panel reads the same fact the product page does. `none` for a source
   * that does not say.
   *
   * **It is not what decides the group's control** — that is the values' own swatches
   * (`blocks/collection-grid/parts/groups.ts`'s `facetTypeFor`), the same evidence the product page's
   * picker goes by (`StorefrontProductOption.type`), because a dot with no colour is worse than a
   * pill: a `color`-kind option whose colours the store has not set has nothing to draw. The kind is
   * what makes the platform send those swatches in the first place, and it is carried so a theme can
   * read the merchant's intent even where there is nothing yet to paint.
   */
  kind: StorefrontOptionKind;
  /** The merchant's name for a `custom` option, as on `StorefrontProductOption.metadata`. Absent on
   *  every other kind. */
  metadata?: string;
  values: CatalogFacetOptionValue[];
}

/**
 * **How a catalog read describes the scope it answered from**: the price span it spans, every
 * category, collection and variant-option value in it, and how many products each one would
 * return. This is what the filter UI draws its groups from — values, labels, swatches and counts —
 * so a shopper is never offered a filter the catalogue cannot honour.
 *
 * The shape is the platform's own (`facets` on `GET /catalog/v1/collections/{slug}/products` and
 * `GET /catalog/v1/products/list`, requested with `facets=true`), carried here as a view type so a
 * block reads one shape whichever storefront filled it in. `createGatewayStorefront` reads the
 * response's own object, so its numbers describe the **whole collection** rather than the rows one
 * read could reach; `createDemoStorefront` counts its own fixture by the same rules
 * (`app/storefront/facets.ts`). A source that cannot describe its scope at all answers no facets,
 * and the panel then draws only the groups it can fill without values.
 *
 * Two rules every source agrees on, because the filter UI is built on them:
 *
 * - **Counts ignore the facet's own filter.** A count says how many products *that value* would
 *   return, so it is computed over the scope with every other filter applied and this family's
 *   own left out — ticking "Oat" must not zero every other colour. A value whose count is 0 under
 *   the other filters is still listed, and the UI disables it rather than hiding it.
 * - **Price bounds are the scope's own**, with every filter applied *except* price — so dragging
 *   the price thumbs never moves the track under the shopper's hand.
 *
 * `price` is in **major units**, like every other money field in this file — and **unlike the
 * platform's own facets**, whose `price` is in the same minor units as the `minPrice`/`maxPrice`
 * parameters it is counted over. The gateway implementation converts on the way in, the same way
 * it converts the shopper's bounds on the way out; handing this type a minor-unit span would draw
 * a slider a hundred times too wide on a two-decimal currency and a `?price=` nothing matches.
 */
export interface CatalogFacets {
  /**
   * The scope's own lowest and highest price, in **major** units, counted with every filter except
   * price applied.
   *
   * **Absent when the source could not span the scope at all** — the platform omits the key when the
   * scope minus the price filter holds nothing — which is not the same answer as a span of 0 to 0. A
   * price control handed a 0–0 span is a dead track labelled with the store's currency; absent, the
   * panel falls back to the widest span it has seen for this collection instead.
   */
  price?: {
    min: number;
    max: number;
    /**
     * Product counts over 24 equal buckets spanning `[min, max]`, drawn as the filter panel's
     * decorative histogram above the price track. The platform gateway sends it from contract 3.12.0;
     * a source that leaves it out gets no histogram at all.
     */
    histogram?: number[];
  };
  /**
   * The currency `price` is in (WS-2046): the read's, or the one a site router wrote the span in. Absent
   * on a list from before it was carried, which only a read in the visitor's currency can vouch for.
   */
  priceIn?: string;
  categories: CatalogFacetTerm[];
  /**
   * **Whether a category term's `count` already includes its descendants'.**
   *
   * **It is also what decides whether the panel offers a parent row at all**, which is the whole
   * reason it exists as a field rather than an implementation detail.
   *
   * `'direct'` — what an absent field reads as, and what a gateway older than public contract 3.8.0
   * answers — means each count is the products *assigned to that category*, which in a real store are
   * the leaves. The panel then keeps the family **flat**: no parent row, no indent, no implication.
   * Not a display choice but the only honest one, because the contract that added the ancestor counts
   * added the `categoryId` subtree match with them — so on `'direct'` a `Tableware` row would be a
   * filter the gateway answers by direct membership only: an empty grid under a chip claiming
   * otherwise, which is the one thing this whole filter path exists to remove.
   *
   * `'rolled-up'` means the counts are the whole answer, descendants deduplicated — which a
   * client-side sum cannot be, since a product in two sibling categories is one product and two
   * counts. **No count is ever derived**: the panel uses the numbers as they came, and nests the rows
   * the source placed. The gateway reads this off the response rather than off a contract version:
   * 3.8.0 adds `parentId`, the roll-ups and the subtree match together, so a term that can place
   * itself is a term that has been counted up *and* one a parent filter can reach (`gateway.ts`'s
   * `mapFacets`). The demo source declares it whenever it was given a tree, because its own ancestor
   * counts are deduplicated the same way **and** its filter expands a ticked parent
   * (`app/storefront/facets.ts`'s `categoryTermsOf` and `matchesClause`).
   *
   * **Order is the source's, never this theme's.** 3.8.0 answers depth-first by title, and the panel
   * preserves whatever order it is handed — `parts/groups.ts`'s `nestCategoryTerms` only clusters each
   * parent's children beneath it, which is a no-op on a list that is already depth-first.
   */
  categoryCounts?: 'direct' | 'rolled-up';
  collections: CatalogFacetTerm[];
  /** The brands of the scope; a filter on one (`brand`) names its `id`. Absent when the source has none. */
  brands?: CatalogFacetTerm[];
  /**
   * **Absent when the source could not read stock at all** — which is a different answer from
   * "nothing is in stock", and the reason this one field is optional while the rest are not. The
   * platform omits it rather than sending two zeroes when its inventory read fails, so a filter
   * panel hides the availability group instead of offering a shopper two values it would be lying
   * about. (An availability *filter* in that state is an error, not an empty answer: see
   * `StorefrontResult.error`.)
   */
  availability?: { in_stock: number; out_of_stock: number };
  options: CatalogFacetOption[];
  /**
   * Yes/no facets beyond availability (pre-order, on sale, …), each drawn as one more switch row
   * beside "In stock only" in the same `toggle` facet. The platform gateway sends them from contract
   * 3.12.0 (`on_sale` today); a source that leaves them out offers only availability.
   */
  toggles?: CatalogFacetToggle[];
  /**
   * The store's own number fields (a weight, a length), with the bounds over the whole catalogue.
   * Its select and yes/no fields are entries of `options` and `toggles`, keyed `<schema>.<field>`.
   */
  ranges?: CatalogFacetRange[];
}

/** One number field a shopper can filter between two bounds on: see `CatalogFacets.ranges`. */
export interface CatalogFacetRange {
  /** `<schema>.<field>`. */
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
}

/** One yes/no facet beyond availability — see `CatalogFacets.toggles`. */
export interface CatalogFacetToggle {
  /** The platform's own key (`on_sale`, `pre_order`), snake_case. `parts/groups.ts` camelCases it
   *  for the one query key this toggle reads and writes (`onSale`, `preOrder`). */
  key: string;
  label: string;
  count: number;
}

/**
 * What `catalog.collectionProducts` answers with: the page of cards, the size of the filtered set,
 * and — when the source can describe its scope at all — the facets above.
 *
 * `facets` is optional because describing the scope is a separate capability from listing it: a
 * source reading a backend that cannot aggregate answers `undefined` and the filter panel then
 * shows only the groups it can draw without values (the price range, from the loaded items). It is
 * never an empty-but-present object standing in for "unknown".
 */
export interface StorefrontCollectionProducts {
  items: StorefrontProductListItem[];
  total: number;
  facets?: CatalogFacets;
  /**
   * **The `filters` keys this answer's own scope cannot narrow by.** Absent — the usual answer —
   * means every source the caller sent was honoured.
   *
   * Describing a scope and *filtering* it are different capabilities, and a backend can offer the
   * first without the second: the platform counts the other collections a collection's products are
   * also in, but has no way to ask for the intersection, because its collection parameter is an OR
   * over a list and the scope already is one collection. A source named here is therefore one whose
   * counts may be perfectly real and whose filter would still change nothing.
   *
   * The filter panel **hides a group it names**, even one the author configured, because the
   * alternative is a control that moves the chips and the URL and leaves the grid exactly as it was
   * — the defect the whole server-side filter path exists to remove. A source is named by the same
   * key the `filters` bag uses (`collection`, `option:size`), and a scope that can honour everything
   * says nothing rather than listing every key it knows: a storefront that has never heard of this
   * field is indistinguishable from one answering "all of them", which is the safe reading.
   */
  unfilterable?: readonly string[];
  /**
   * **The block's own sort ids this answer's scope cannot honour.** Absent — the usual answer —
   * means every sort id the grid offers does something real.
   *
   * The same shape as `unfilterable`, for the same reason: a backend can read a sort id the grid
   * knows about and simply have nothing to order by it. `best-selling` is the one example today —
   * the theme offers it because a storefront's catalogue can have sales data to sort by, but the
   * platform gateway's product list exposes none, so picking it would move nothing and the control
   * would look broken. Described rather than silently dropped, because the grid has to know which
   * of its own options are real: `blocks/collection-grid` drops a named id from "Sort by" once this
   * answer arrives, and a shared link naming it falls back to the first option that is left, the
   * same way it falls back from any sort id it does not recognise at all. A scope that can honour
   * every sort id it offers says nothing, which also reads correctly for a source that has never
   * heard of this field.
   */
  unsortable?: readonly string[];
  /**
   * **The catalog read this answer came from, as the page marks it** (`liveListPath`, WS-2046): a site
   * router asks the edge for that read's price facet in the visitor's currency and writes it into the
   * page's live data under this key, so the price filter needs no read from the browser.
   */
  liveList?: string;
}

export interface StorefrontCartLine {
  id: string;
  /** The catalog product this line's variant belongs to — the other half of an add (see
   *  `StorefrontProduct.variantId`), which is what lets Undo re-add a removed line. */
  productId: string;
  variantId: string;
  title: string;
  url: string;
  variantLabel: string;
  quantity: number;
  /** Major units. */
  unitPrice: number;
  /** Major units. */
  lineTotal: number;
  image?: StorefrontMedia | null;
  max: number | null;
  /** `false`: no price in the cart's currency; the line is left out of the totals until removed. */
  soldInCurrency?: boolean;
  /** Major units, one unit. A signed-in customer's line priced below the list price carries the
   *  list price, which the cart strikes through beside the line total; absent otherwise. */
  listPrice?: number;
}

export interface StorefrontCartTotals {
  /** Major units. */
  subtotal: number;
  /** `amount` in major units. */
  discount?: { code: string; amount: number } | null;
  /** Major units. `null` renders "Calculated at checkout". */
  shipping: number | null;
  /** Major units. */
  tax?: number | null;
  /** Major units. */
  total: number;
  /**
   * Every code on the cart: its discount codes and gift cards, each in the order added. Absent from a
   * platform that holds one discount code and no gift card; `discount` is then all there is.
   */
  codes?: StorefrontCartCode[];
  /** Major units: `total` less what the cart's gift cards pay. Absent when none is on it. */
  amountDue?: number;
}

export interface StorefrontCartCode {
  /** What `cart.removeDiscount` takes to take this one off. */
  id: string;
  kind: 'discount' | 'giftCard';
  /** The discount code, or a gift card's last four characters: its whole code is never shown again. */
  code: string;
  /** Major units: what it takes off, or what the card pays. `0` when it changes nothing now. */
  amount: number;
}

export type StorefrontOrderStatus =
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'delayed'
  | 'cancelled';

export interface StorefrontOrder {
  number: string;
  placedAt: string;
  itemCount: number;
  status: StorefrontOrderStatus;
  steps: Array<{
    key: 'ordered' | 'packed' | 'shipped' | 'delivered';
    label: string;
    date: string | null;
    state: 'done' | 'current' | 'upcoming' | 'warning';
  }>;
  carrier?: string;
  eta?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  delayNote?: string;
  cancelNote?: string;
  lines: StorefrontCartLine[];
  totals: StorefrontCartTotals;
  shippingAddress: string[];
  payment: { brand: string; last4: string };
  /** The order's own currency; every amount on it is in this. */
  currency?: string;
}

export interface StorefrontSearchResponse {
  query: string;
  /** How many products, articles and pages this answer holds. */
  total: number;
  /** The answer was full, so there may be more than it holds: the real number is not known. */
  more?: boolean;
  products: StorefrontSearchProduct[];
  articles: Array<{
    title: string;
    href: string;
    category: string;
    readingTime: string;
    image?: StorefrontMedia | null;
    /** When it was first published, ISO 8601. Absent from a platform older than web contract 6.65.0. */
    publishedAt?: string;
  }>;
  pages: Array<{ title: string; href: string; path: string; snippet: string }>;
  /** The shop's categories whose name matches. Not part of `total`. */
  categories?: Array<{ title: string; href: string }>;
  suggestion?: string | null;
}

export interface StorefrontAck {
  ok: boolean;
  /**
   * Why it was refused. `customerPrices` is a discount code refused because the cart is priced at
   * the signed-in customer's own prices, which codes never combine with.
   */
  reason?: 'unsupported' | 'invalid' | 'failed' | 'customerPrices';
  /** The platform's own name for the refusal of a code, such as `CART_GIFT_CARD_EXHAUSTED`. */
  errorId?: string;
  /** With `CART_DISCOUNT_NOT_COMBINABLE`: the code on the cart it cannot be used with. */
  blockingCode?: string;
  /** With `CART_DISCOUNT_CODES_LIMIT_REACHED`: how many discount codes one cart holds. */
  limit?: number;
}

/**
 * The two classes of value that go stale between builds. Everything else on a product — title,
 * images, options, description, category trail — is content, and content changes trigger a
 * rebuild, so the prerendered copy is the truth until the next one.
 */
export type VolatileKey = 'price' | 'stock';

/**
 * One product's volatile values as the backend has them *now*, keyed by the same id the page's
 * own data carries (`StorefrontProductListItem.productId` — what the gateway's product list read
 * fills from the product's `id`). `price` is the whole `StorefrontPrice` this theme already uses,
 * not a second money shape: `amount` and `compareAt` are read off it, `from` is not (the price
 * *spread* is a property of the product's variants, not a value that refreshes).
 *
 * `inventory` is optional and absent means "unknown, keep what the page already shows" — the
 * products list read carries no inventory today (`StorefrontProduct.inventory` is `null` from the
 * gateway), so only a source that genuinely knows sets it.
 */
export interface VolatileSnapshot {
  id: string;
  price: StorefrontPrice;
  /** `available` and `stock` are absent when the refresh could not say: what the page shows stays. */
  available?: boolean;
  stock?: StorefrontProductListItem['stock'];
  /** A card's versions now; `variantIds` is absent from a copy that does not name them. */
  variantCount?: number;
  variantIds?: string[];
  inventory?: number | null;
}

/**
 * **The prerender contract.** `data` is complete from the first paint: a page rendered at build
 * time carries its real title, images, options, description, price and stock line, and hydration
 * paints nothing new. `pending` is therefore the skeleton state and nothing else — a read in
 * flight with nothing to show yet — so a consumer must never show a skeleton for a value it
 * already has, and a read that has answered is not pending even when its answer was `null`
 * ("no such product", "no such collection"): that is a result, not a wait.
 *
 * After mount only the volatile values refresh (`VolatileKey`: money amounts and the stock line).
 * While a refresh is in flight the keys being refreshed appear in `revalidating`, and the
 * prerendered value stays on screen — dimmed, with a small inline spinner beside it — so there is
 * no layout shift and no flash. An empty set means nothing is refreshing, which is the whole of
 * a page's life apart from those few hundred milliseconds. A failed refresh clears the set and
 * keeps the value: a page never regresses to an error state for something it can already show,
 * and `error` stays for the page that has nothing.
 *
 * `loading` is the third flag and the broadest: any read in flight, including the manual
 * `refresh()` and a reload for changed sources. It is what a block shows a spinner from while the
 * value it already has stays on screen.
 *
 * **What a block owes in return: sources that are final at setup time, on both sides.** A result
 * is cached under a key built from its sources' values at creation, and that key is how the
 * browser finds the value the build left for it. A source that resolves to one thing while the
 * page is being generated and to another a moment after hydration — browser-local state, a value
 * some other block settles first — mints a second key, misses the payload and refetches data the
 * page is already showing. So a block gives a result it does not render an *empty* source rather
 * than a live one (`blocks/product-carousel/Block.vue` is the worked example: three results, one
 * variant, two empty sources), and anything genuinely browser-local
 * (`history.recentlyViewed`) is only ever read by the variant that shows it.
 */
export interface StorefrontResult<T> {
  data: Ref<T | null>;
  pending: Ref<boolean>;
  error: Ref<string | null>;
  /**
   * True for the whole of *any* load — the first one, a reload because the sources changed, a
   * manual `refresh()` — and false the rest of the time. The three flags answer three different
   * questions and a block reads all of them: `pending` is "there is nothing to show yet" (draw the
   * skeleton), `loading` is "a read is in flight" (draw a small spinner beside the value that is
   * already on screen — `loading && data !== null`, never a skeleton over it), and `revalidating`
   * is the narrower "only these fields are being refreshed" (below).
   */
  loading: Readonly<Ref<boolean>>;
  /** Empty = nothing refreshing. Written by the storefront implementation, read by a block. */
  revalidating: Readonly<Ref<ReadonlySet<VolatileKey>>>;
  refresh: () => Promise<void>;
}

/** A `reactive()` object: a block reads it, only the app layer writes it. */
export interface StorefrontRoute {
  /**
   * The committed route's path, reactive across client-side navigations (the header marks its
   * current entry from it). Absent or empty where there is no router (Storybook, a block spec); the
   * header then reads `window.location`.
   */
  path?: string;
  productHandle: string | null;
  collectionHandle: string | null;
  /**
   * The **category page**'s own category, when this route is one: the leaf's slug, and the
   * canonical path it is addressed by (`billinn/bilstolar` — the ancestors' slugs, root first, then
   * its own). `null` on every other route, and always both or neither.
   *
   * Two fields because the page needs both halves and neither derives the other cheaply: a surface
   * naming one category wants the slug, and a link back to this page — or a scope sent to the
   * storefront — wants the path, which is the only thing the route resolves.
   */
  categorySlug: string | null;
  categoryPath: string | null;
  orderToken: string | null;
  query: string | null;
  page: number;
  /**
   * The current `?sort=` value, or `null` when absent — read back the same generic way `page`
   * already is, so `collection-grid` can seed its own sort choice from a shared URL instead of
   * always starting from its field's default.
   */
  sort: string | null;
  /** The current `?columns=` value, or `null` when absent — `collection-grid`'s column count. */
  columns: string | null;
  /**
   * Every other query key — not `q`, `page`, `token`, `sort` or `columns`, which already have
   * their own typed field above — as flat string arrays, keyed by query key. A block owns its own
   * filter vocabulary (`collection-grid`'s `category`/`size`/`colour`/`availability`/`minPrice`/
   * `maxPrice`), so `StorefrontRoute` only hands back the raw bag rather than declaring every
   * block's filter keys itself; a value is always an array (even a single-valued one like
   * `minPrice`) so a block never has to branch on whether the URL repeated a key.
   */
  filters: Record<string, string[]>;
  /** The one writer a block may call — the plugin routes it through `useRouter()`. */
  setQuery(patch: Record<string, string | string[] | null>): void;
}

/**
 * How a block names the collection it wants products from. `{ slug }` is the
 * storefront handle — a route segment, or a CMS field an author typed. `{ id }`
 * is a catalog collection id, which is what a `reference` field stores: the
 * public read resolves it to an object carrying the `slug` as well, but the
 * depth-0 stub and the page builder's draft overlay carry only the id, and a
 * block must still be able to ask for its products. A storefront implementation
 * that cannot resolve an id answers `null`, like any other unknown collection —
 * never an error.
 */
export type StorefrontCollectionSelector = { slug: string } | { id: string };

export interface StorefrontCatalog {
  product(handle: Ref<string | null>): StorefrontResult<StorefrontProduct>;
  /**
   * The product's prices in each of `currencies` (the store's offered ones), for the page's
   * structured data (WS-1943); a currency it is not sold in is left out. Read at build, so a page
   * built once carries an offer per currency. Optional: a source without it (the demo) writes the
   * page's own currency only.
   */
  offers?(
    handle: Ref<string | null>,
    currencies: readonly string[]
  ): StorefrontResult<StorefrontCurrencyOffers[]>;
  /**
   * **The whole catalogue**, filtered, sorted, paged and counted the same way one collection's
   * products are — the read behind the `/products` page, where the scope is the store rather than a
   * curated list.
   *
   * Deliberately the same `StorefrontCollectionProducts` answer as `collectionProducts`, so
   * `collection-grid` renders one shape and the filter panel reads one `facets` object whichever scope
   * it is in. One difference, and it is the interesting one: **nothing is `unfilterable` here**. A
   * collection's own product list has no `collectionId` parameter — the scope already *is* one
   * collection and the parameter is an OR, so a second id would widen rather than intersect — while
   * the catalogue-wide list does take it, so the `collection` group filters for real.
   *
   * `opts` set to `null` reads nothing and answers `null`: a read a block holds before it needs one
   * (the filter drawer's pending count, until the drawer is first opened).
   */
  products(
    opts: Ref<{
      page: number;
      pageSize: number;
      sort?: string;
      filters?: Record<string, string[]>;
      /**
       * **A category page's scope**: the current category's canonical path, which narrows the read
       * to that category's whole **subtree** — what the platform's own `categoryId` parameter
       * matches. Absent is the whole catalogue, which is what `/products` sends.
       *
       * The shopper's own `category` filter still applies and is intersected with the subtree
       * rather than OR-ed beside it (`categoryId` is an OR over a list, so a value outside the
       * subtree would widen the page past its own category); with nothing ticked the scope's own id
       * is the filter. A path **no category occupies** is answered `null` — the same answer
       * `collectionProducts` gives an unknown collection, which the grid draws as its empty state —
       * never the unscoped catalogue.
       */
      categoryPath?: string;
      /**
       * `false`: the list without its facets (WS-2057), for a reader that uses only the items, such
       * as the page's structured data. Its answer then carries no price span in the store's
       * currency, so in another currency the page's live values cover it and it is not read again.
       * Absent or `true`: with facets, as the grid reads it.
       */
      facets?: boolean;
    } | null>
  ): StorefrontResult<StorefrontCollectionProducts>;
  /**
   * What `products` (the catalogue-wide read) cannot sort by, known **before** it answers — the
   * same list its answers carry as `unsortable`. A grid settles its sort on this at setup, so the
   * build and the browser key the same read; settling on the answer instead re-read every category
   * page in the browser (WS-1588). Absent: the storefront sorts the catalogue by every id.
   */
  catalogueUnsortable?: readonly string[];
  collection(handle: Ref<string | null>): StorefrontResult<StorefrontCollectionInfo>;
  /**
   * One category by its **canonical path** — the category page's own read: its title, its ancestors
   * and its direct children, all of them the storefront's walk over the store's category tree
   * rather than anything one catalog response carries.
   *
   * `null` for a path no category occupies, exactly as `collection` answers an unknown handle, and
   * for a `null` source — which makes no request at all, so a page that is not a category page pays
   * nothing.
   */
  category(path: Ref<string | null>): StorefrontResult<StorefrontCategory>;
  /**
   * Every category that has a page, placed in the tree, in the platform's order: what a menu or a
   * row of category pictures is drawn from. The roots are those with no `ancestors`.
   */
  categories(): StorefrontResult<StorefrontCategory[]>;
  collectionProducts(
    collection: Ref<StorefrontCollectionSelector | null>,
    opts: Ref<{
      page: number;
      pageSize: number;
      sort?: string;
      filters?: Record<string, string[]>;
      /** As `products`' `facets`: `false` reads the list without them (WS-2057). */
      facets?: boolean;
    }>
  ): StorefrontResult<StorefrontCollectionProducts>;
  related(handle: Ref<string | null>, limit: number): StorefrontResult<StorefrontProductListItem[]>;
  byHandles(handles: Ref<string[]>): StorefrontResult<StorefrontProductListItem[]>;
  /**
   * The live values for a page's products, in one batched read (chunked past the gateway's own
   * comfortable filter size — see `volatile.ts`'s `chunkIds`). An id nothing matches is simply
   * absent from the answer, never an error; an empty `ids` makes no request at all.
   *
   * Deliberately *not* a `StorefrontResult`: this is a one-shot read a caller folds into data it
   * already has (`applyVolatileSnapshots`), not a piece of page state with its own
   * pending/error/refresh life cycle.
   */
  volatileByIds(ids: string[]): Promise<VolatileSnapshot[]>;
  notifyBackInStock(input: { email: string; variantId: string }): Promise<StorefrontAck>;
}

/** The most rows a search answers, of every kind together. */
export const SEARCH_LIMIT = 50;
/** Enough for what comes up while a shopper types. */
export const SUGGESTION_LIMIT = 10;

export interface StorefrontSearch {
  /** `limit`: how many rows to ask for, of every kind together; `SEARCH_LIMIT` unless said. */
  run(query: Ref<string>, limit?: number): StorefrontResult<StorefrontSearchResponse>;
}

export interface StorefrontOrders {
  current(token: Ref<string | null>): StorefrontResult<StorefrontOrder>;
}

/** A saved product by both its names: the handle the wishlist shows, the id the account keeps. */
export interface WishlistEntry {
  handle: string;
  productId: string;
}

/**
 * The account's favourites, as a signed-in wishlist reads and writes them (`docs/my-account.md`,
 * "Favourites and the cart at sign-in"). The account keeps product ids and the wishlist shows
 * handles, so this is also where one turns into the other: `gateway.ts` reads the catalogue by id or
 * by slug, `demo.ts` its fixture.
 */
export interface WishlistAccount {
  /** The favourites, newest first; one the catalogue no longer has is left out. */
  list(): Promise<AccountResult<WishlistEntry[]>>;
  /** The entries for these handles; a handle the catalogue does not sell is left out. */
  resolve(handles: string[]): Promise<WishlistEntry[]>;
  add(productId: string): Promise<AccountResult<unknown>>;
  remove(productId: string): Promise<AccountResult<unknown>>;
}

/**
 * Something the wishlist has to tell the shopper once: the account's list is full (`atSignIn`: some
 * products saved in this browser were not added when they signed in), or a save or removal the
 * account refused, which has been undone on screen.
 */
export type WishlistNotice =
  | { kind: 'full'; limit: number | null; atSignIn: boolean }
  | { kind: 'failed' };

/**
 * The products a shopper saved for later, by storefront handle. Signed out it is this browser's own
 * list, in `localStorage`; signed in it is the account's favourites, and the browser's list is added
 * to them at sign-in (`signIn()`, called by `./accountSync.ts`). `createWishlistStore()` in
 * `app/storefront/history.ts` is the one implementation, shared by the gateway and demo sources,
 * which differ only in the `WishlistAccount` they hand it.
 *
 * **Read it through `useWishlist()`** (`app/composables/useWishlist.ts`), never straight off
 * `useStorefront()`: `items` is empty until `hydrate()` runs in `onMounted`, which is what keeps a
 * visitor's saved list out of prerendered HTML and makes the browser's first render equal the file
 * it hydrates. The gate is written up on `createWishlistStore()` itself.
 */
export interface WishlistStore {
  /** Saved handles, newest first. `[]` before `hydrate()` — see above. */
  items: Ref<string[]>;
  /** `items.value.length`, as a ref so a header can bind a count without reading the array. */
  count: Readonly<Ref<number>>;
  has(handle: string): boolean;
  /** Saves the handle if it is not saved, removes it if it is. Returns the state it is now in:
   *  `true` saved, `false` removed — which is the sentence a caller's toast picks from. Signed in,
   *  the account is written after the list on screen changes; pass the product's id when it is at
   *  hand, or it is looked up by handle first. */
  toggle(handle: string, productId?: string): boolean;
  /** Removes it, or does nothing when it was not saved. */
  remove(handle: string, productId?: string): void;
  /**
   * Empties the list. No surface calls it yet — it is here because a wishlist that cannot be
   * emptied in one gesture is a wishlist whose only way out is pressing twenty hearts, and the two
   * places that will want it (a "Clear wishlist" control beside the list, and a sign-out that must
   * not leave one shopper's saved products in front of the next) are the same two
   * `HistoryStore.clearViews` already exists for. Writing it with the rest is what keeps it on the
   * same `ensureRead`-then-write path as `toggle` and `remove` rather than bolted on later.
   */
  clear(): void;
  /**
   * Reads `localStorage` into `items` and starts following the `storage` event for other tabs —
   * **the gate the whole feature turns on**: nothing of a shopper's saved list is readable until
   * this has run, so a prerendered page cannot carry it and the browser's first render of that page
   * matches the file it is hydrating. Called from `onMounted` by `useWishlist()`, which is the only
   * caller; idempotent, and inert on the server beyond the storage read. A mutation reads storage
   * for itself first, so nothing can write an empty list over a saved one even unhydrated.
   *
   * Paired with `release()`: each call counts one live consumer.
   */
  hydrate(): void;
  /**
   * Gives up one consumer's interest, from `useWishlist()`'s `onUnmounted`. The last one to leave
   * drops the shared `storage` listener; `items` is left alone, so a later `hydrate()` picks up
   * where this left off. It exists because every Storybook story and every block mount is
   * given a storefront of its own, and a listener per store with no way to undo it leaks one for
   * each.
   */
  release(): void;
  /** `browser`: this browser's own list (signed out). `account`: the account's favourites. */
  source: Readonly<Ref<'browser' | 'account'>>;
  /** Said once by the app shell (`app/composables/useAccountNotices.ts`), which sets it back to `null`. */
  notice: Ref<WishlistNotice | null>;
  /**
   * Signed in: adds this browser's list to the account (each product not on it, until the account's
   * limit, which `notice` then says once), forgets what it added, and from then on shows and writes
   * the account's favourites. Answers when that is done. A list the account cannot read (an older
   * platform, a failure) leaves the store on the browser's list. Without a `WishlistAccount`, nothing.
   */
  signIn(): Promise<void>;
  /** Signed out: back to this browser's own list. The account's favourites stay with the account. */
  signOut(): void;
}

export interface HistoryStore {
  recentlyViewed: Ref<string[]>;
  recordView(handle: string): void;
  clearViews(): void;
  isAnnouncementDismissed(message: string): boolean;
  dismissAnnouncement(message: string): void;
}

/** One of the shop's places, as the merchant shows it on the website. */
export type StorefrontShop = EldraLocation;

/** What one place has of a variant. */
export interface StorefrontShopStock {
  /** The `id` of the `StorefrontShop`; absent for stock kept somewhere the website does not show. */
  shopId?: string;
  name: string;
  quantity: number;
  /** The place orders from the site are sent from. */
  isDefault: boolean;
}

/** One variant's stock, place by place. */
export interface StorefrontVariantStock {
  variantId: string;
  /** Whether a shopper can buy it now. */
  available: boolean;
  /** Empty when the store does not count this variant. */
  places: StorefrontShopStock[];
}

export interface StorefrontShops {
  /** The places shown on the website, by name; `[]` when there are none, or the platform is too old. */
  list(): StorefrontResult<StorefrontShop[]>;
  /** What each place has of these variants now, up to 100: one read, for the browser (`useShopStock`). */
  stock(variantIds: readonly string[]): Promise<StorefrontVariantStock[]>;
}

export interface StorefrontSource {
  ready: Ref<boolean>;
  /** See `StorefrontCommerce`: what the store sells in, or `null` when the platform publishes
   *  nothing. Not reactive — it is a build-time fact about the store, not page state. */
  commerce: StorefrontCommerce | null;
  route: StorefrontRoute;
  catalog: StorefrontCatalog;
  cart: CartStore;
  currency: CurrencyStore;
  search: StorefrontSearch;
  /** The shops: where they are, when they are open (`@eldrajs/sdk`'s `openingOn`) and what they have. */
  shops: StorefrontShops;
  orders: StorefrontOrders;
  forms: StorefrontForms;
  wishlist: WishlistStore;
  history: HistoryStore;
  /** My account: the signed-in customer's session, profile, addresses and orders (`./account.ts`). */
  account: StorefrontAccount;
}

export const STOREFRONT_KEY: InjectionKey<StorefrontSource> = Symbol.for(
  'eldra.starter.storefront'
);

// Re-exported so a consumer only needs `EldraClient` for `createGatewayStorefront` — `gateway.ts`
// re-exports it too, but importing it from here keeps a caller who only touched `types.ts` honest
// about where the dependency comes from.
export type { EldraClient };
