import type { Component } from 'vue';
import type { HeadingLevel } from '../../composables/useHeadingTag';
import type { ImageMedia } from '../image/types';
import type { StockLevel } from '../badge/types';
import type { IconComponent } from '../icon/types';

/**
 * The media ratios `ProductCard` itself offers (spec "Product card" → Properties, `ratio` row):
 * a subset of `Image`'s own `ImageRatio` — the three the spec names for commerce grids, not
 * every preset `Image` supports (a product card is never `16x9` or `3x2`).
 */
export type ProductCardRatio = '4x5' | '1x1' | '3x4';

/**
 * One product, exactly the API contract's own `ProductCardProduct` type. `price` mirrors `Price`'s
 * own minor-units/`compareAt`/`from` inputs verbatim, so it passes straight through; `colours` is
 * the swatch-dot data (`swatch` is a colour string from product data, the one per-item colour the
 * design spec allows — see `VariantPicker`'s own precedent); `badge` is the caller's own sale/new
 * decision (the spec's "derived automatically... when tagged `new`" needs a tag vocabulary this
 * type does not carry, so the card trusts this field instead of re-deriving it — see
 * `ProductCard.vue`'s own comment); `stock`, kept deliberately separate from `available`, is an
 * addition beyond the spec's own 8-part anatomy — see `ProductCard.vue`'s comment on
 * `showStockLine` for why it exists and how it composes `StockBadge`.
 */
export interface ProductCardProduct {
  /** The product's full name — also the link's accessible name in full, even while the visible
   * title is clamped to two lines. */
  title: string;
  /** The product page. Also what `quickAdd` events identify the product by, alongside `title`. */
  url: string;
  /** Shown when `showVendor` is on: above the title, or after the price with
   * `vendorPlacement: 'below'`. */
  vendor?: string;
  /** Short facts, ready to print ("180 g", "Oak"), drawn as a quiet list after the price. */
  facts?: readonly string[];
  /** `null`/omitted renders `Image`'s own live "No image" placeholder at the same ratio. */
  featuredImage?: ImageMedia | null;
  /** `Price`'s own inputs, in minor units. Sale styling and the sale badge's percentage both
   * derive from `compareAt > amount` — see `ProductCard.vue`'s `discountPercent`. `listPrice` is a
   * signed-in customer's list price (`Price`'s own prop, WS-2066): above `amount`, the card shows
   * "Your price" with it struck through, and no sale badge. */
  price: { amount: number; compareAt?: number | null; from?: boolean; listPrice?: number | null };
  /** `null`/omitted hides `Rating` regardless of `showRating` — spec: "Hide when the store has
   * no reviews at all." */
  rating?: { value: number; count: number } | null;
  /** The swatch dots' data. `swatch` is an arbitrary CSS colour from product data — data, not a
   * design token, the same allowance `VariantPicker` has for its own swatches. */
  colours?: Array<{ name: string; swatch: string }>;
  /** The caller's own sale/new decision (spec anatomy part 2). `null`/omitted renders no
   * sale/new badge. Ignored while `available` is `false` — the "Sold out" badge replaces it
   * rather than stacking a third badge (`Badge`'s own acceptance criterion: "a third badge is
   * never rendered"). */
  badge?: { variant: 'sale' | 'new' } | null;
  /** An additional stock status line beyond the spec's own 8-part anatomy — see
   * `ProductCard.vue`'s `showStockLine` comment. Ignored while `available` is `false`. */
  stock?: StockLevel | null;
  /** `false` renders the sold-out state (spec "Product card" → Variants, "Sold out" row):
   * media at 60% opacity, an outline "Sold out" badge, and quick add replaced by a disabled
   * "Sold out" button. Omitted/`true` is the ordinary available state. */
  available?: boolean;
  /** A currency code: the product has no price in it. Replaces the price with a line saying so and turns quick add off. */
  notSoldIn?: string | null;
  /**
   * The catalogue product's id, for live value markers (`@eldrajs/sdk/live`). Given, the card's
   * root carries `data-eldra-live="product:<id>:available"` with `data-eldra-state="true|false"`,
   * and its `Price` marks the amount as `price` (`minPrice` with `price.from`) and `compareAt`.
   * The sale badge is then always rendered, marked with `data-eldra-sale` and hidden off a sale,
   * its percentage marked `data-eldra-percent-off`; a `new` badge is hidden on a sale, so a sale
   * outranks it in every currency (WS-1943). Omitted, nothing is marked.
   */
  liveId?: string | null;
}

/** The parts a consumer can restyle through `classes`, named as the spec's anatomy names them,
 * plus `stockLine` for the addition beyond it (see `ProductCardProduct.stock`). */
export type ProductCardPart =
  | 'media'
  | 'badges'
  | 'saleBadge'
  | 'newBadge'
  | 'soldOutBadge'
  | 'body'
  | 'vendor'
  | 'facts'
  | 'fact'
  | 'title'
  | 'link'
  | 'price'
  | 'notSold'
  | 'rating'
  | 'stockLine'
  | 'swatches'
  | 'swatch'
  | 'swatchOverflow'
  | 'quickAdd'
  | 'quickAddLabel'
  | 'skeleton';

export interface ProductCardProps {
  /** The product. See `ProductCardProduct`. */
  product: ProductCardProduct;
  /** Shows the vendor line. Defaults to `false` (spec "Product card" → Properties). */
  showVendor?: boolean;
  /**
   * Where the vendor line sits: `'above'` the title (the default, the spec's anatomy) or
   * `'below'`, after the price — a maker line under the product name.
   */
  vendorPlacement?: 'above' | 'below';
  /** Shows `Rating`, when the product has one. Defaults to `true` — turn it off store-wide when
   * the shop has no reviews at all. */
  showRating?: boolean;
  /** Shows the colour dots, when the product has any. Defaults to `true`. */
  showSwatches?: boolean;
  /** The most colour dots drawn before the rest collapse into "+N". Defaults to `3`. */
  maxSwatches?: number;
  /**
   * The sale badge's text in place of the rounded percentage ("Sale" rather than "−25%"). Unset,
   * the badge reads the percentage with a hidden " off".
   */
  saleBadgeLabel?: string;
  /** The quick-add button's visible text. Defaults to the `quickAddLabel` message ("Quick add"). */
  quickAddLabel?: string;
  /**
   * The quick-add button's full accessible name, product included ("Add Merino crew sweater to
   * cart"). Defaults to the `quickAdd` message for the product's title.
   */
  quickAddName?: string;
  /** A leading icon on the quick-add button (a plus, say). None by default. */
  quickAddIcon?: IconComponent;
  /** Shows the quick-add control (the live button when available, the disabled "Sold out"
   * button when not). Defaults to `true`. */
  quickAdd?: boolean;
  /** The media's aspect ratio; one ratio per grid (spec "Product card" → Properties). Defaults
   * to `'4x5'`. */
  ratio?: ProductCardRatio;
  /** The title heading's level; follows the surrounding block. Defaults to `3` (h3 under a
   * block h2, spec "Product card" → Anatomy, part 4). */
  headingLevel?: HeadingLevel;
  /** Renders the loading skeleton (spec "Product card" → Variants, Loading row) instead of the
   * card. */
  loading?: boolean;
  /**
   * The card's volatile values — the price and the stock line — are on screen but fresher ones are
   * on their way, which is what a prerendered grid does after load. Passed straight through to
   * `Price` and `StockBadge`, each of which dims its own value, draws a spinner beside it and
   * announces the refresh; the rest of the card (title, media, badges, quick add) is untouched and
   * stays interactive. Ignored while `loading`, which replaces the whole card with a skeleton.
   */
  revalidating?: boolean;
  /**
   * Whether the card's price and stock line announce their own refresh, passed straight through to
   * both. `true` by default. A grid should set it to `false` and announce once at page level:
   * 24 refreshing cards otherwise hold 48 polite live regions, all speaking at once. `aria-busy`
   * on each value, the dim and the spinners are unaffected.
   */
  announce?: boolean;
  /**
   * `Price`'s own `currency` prop, passed straight through. Defaults to `useEldraUiCurrency()`,
   * which has no default code: with no currency from either, the price is a plain number.
   */
  currency?: string;
  /** `Price`'s own `locale` prop, passed straight through. Defaults to `useEldraUiLocale()`. */
  locale?: string;
  /**
   * Every currency the store sells in. With two or more and a `product.liveId`, the card keeps one
   * markup whether or not the product is sold in the page's currency (WS-1943): the price and the
   * "Not available in …" line, quick add and its disabled stand-in, are all rendered, each marked
   * `data-eldra-sold` and the one that does not apply `hidden`, and the line holds its text in every
   * one of these currencies (`data-eldra-by-currency`), so a site router writing the page in another
   * currency only flips `hidden` and the text. Omitted (or one currency), nothing changes.
   */
  currencies?: readonly string[];
  /**
   * The currency the page shows prices in (the shopper's), for the "Not available in …" line's
   * text while it is hidden. Defaults to `product.notSoldIn`, then `currency`.
   */
  shopperCurrency?: string;
  /**
   * Render the title link as a different component (e.g. a router link), which receives the
   * destination as `to` instead of `href` — the same contract as `Link`/`Rating`'s `as`. Named
   * `linkAs`, not `as`: this card's own root is a fixed `<article>`/`<div>` (loading), so `as`
   * would be ambiguous with `Badge`/`Container`/`Section`'s `as`, which picks the root tag itself —
   * see this package's README "as vs linkAs" note.
   */
  linkAs?: string | Component;
  /** Per-part classes, appended to the kit's own (they win by cascade layer). The root is styled
   * with `class`. */
  classes?: Partial<Record<ProductCardPart, string>>;
}
