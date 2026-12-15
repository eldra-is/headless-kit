import type { LiveKind } from '@eldrajs/sdk/live';

/**
 * The design spec's three sizes (spec "Price" → Sizes). `md` is the odd one out: its current
 * price has no size of its own and inherits whatever the surrounding text sets (1rem by default),
 * which is why `PriceProps.size` defaults to `md` rather than to a fixed rem value.
 */
export type PriceSize = 'sm' | 'md' | 'lg';

/** The parts a consumer can restyle through `classes`, named as the spec's anatomy names them.
 * `srText` covers both hidden labels (the "Sale price" before `current` and the "Regular price"
 * before `compareAt`) — two elements sharing one part name, the same shape as a repeated part in
 * any list-like component. Named `srText`, not `srLabel`, to match the same visually-hidden part
 * on `Avatar`/`LogoItem` — see this package's README for the naming rule.
 *
 * `currentValue` and `compareAtValue` are the inner spans holding the formatted amounts inside
 * `current`/`compareAt`. They exist so the refresh dim (on the part) and the fade a changed amount
 * plays (on the span) are not the same element fighting over `opacity`; they add no box of their
 * own, and a consumer who only wants to restyle the amount's text can reach either one. */
export type PricePart =
  | 'current'
  | 'currentValue'
  | 'compareAt'
  | 'compareAtValue'
  | 'yourPrice'
  | 'listPrice'
  | 'listPriceValue'
  | 'belowList'
  | 'from'
  | 'unit'
  | 'srText'
  | 'skeleton'
  | 'spinner'
  | 'srStatus';

export interface PriceProps {
  /**
   * The current price, in minor units (cents) — for a zero-decimal currency like `ISK`, whole
   * units, since that currency has no minor unit to count in. Converted to major units with
   * `currencyFractionDigits(currency, locale)` before formatting.
   */
  amount: number;
  /**
   * The regular price, in minor units, same shape as `amount`. Sale state turns on automatically
   * only when this is greater than `amount`; a `compareAt` that is equal to or lower than `amount`
   * is ignored entirely (spec "Price" → Properties, `compareAt` row).
   */
  compareAt?: number | null;
  /**
   * A signed-in customer's list price, in minor units, same shape as `amount` (WS-2066): the
   * store's public price when `amount` is the customer's own, from a price list. Only when it is
   * greater than `amount` does the price show the customer state: a visible "Your price" label
   * before the amount, the list price struck through after it, and "X% below list price" on a line
   * of its own (rounded down, left out below 1%). Never a sale: no sale colour, no sale labels, and
   * `compareAt` is ignored while it shows, since a customer's price is not a reduction from a
   * prior price. Equal to or below `amount`, it is ignored.
   */
  listPrice?: number | null;
  /**
   * ISO 4217 currency code, e.g. `"USD"`, `"ISK"`. Defaults to `useEldraUiCurrency()`, and with
   * no currency from either the amount is rendered as a plain number — there is no default code
   * (see that composable). `""` means "no currency" here too, the same as it does there.
   */
  currency?: string;
  /** BCP 47 locale tag, e.g. `"en-US"`, `"is-IS"`. Defaults to `useEldraUiLocale()`. */
  locale?: string;
  /**
   * Whether the currency's **narrow** sign is used — `"kr 2,800"` rather than `"ISK 2,800"` under
   * `en-US`/`ISK`, `"$"` rather than `"US$"` in a locale that distinguishes the two. `false` by
   * default, the same default `CurrencyInput.narrowSymbol` carries, so a price and a currency
   * field on the same page can only write the same sign, and an English price reads `ISK 2,800`:
   * a bare "kr" is also the Danish, Norwegian and Swedish krone.
   *
   * It changes only the sign: the fraction digits stay the currency's own either way (none for
   * `ISK`, two for `USD`), and a locale whose narrow and wide signs are the same (`is-IS`'s `kr.`)
   * is unaffected.
   */
  narrowSymbol?: boolean;
  /** See `PriceSize`. */
  size?: PriceSize;
  /** Shows the `labels.from` text before the price, for a product whose variants differ in price. */
  from?: boolean;
  /**
   * A per-unit price rendered on its own line ("$6.00 / 100 g"), required by law in some markets.
   * `amount` is in minor units, same conversion as the main price; `per` is rendered verbatim
   * after `messages.perUnit`'s separator (e.g. `"100 g"`).
   */
  unitPrice?: { amount: number; per: string } | null;
  /**
   * Overrides the three labels the component otherwise reads from `useMessages()`
   * (`salePrice`, `regularPrice`, `from`). Each key falls back to its message independently, so a
   * consumer overriding only `from` still gets the default hidden sale/regular labels.
   */
  labels?: Partial<{ sale: string; regular: string; from: string }>;
  /** Set on the root when the price's language differs from the page's, e.g. `"is"`. */
  lang?: string | null;
  /** Renders a text skeleton at 35% width instead of the price (spec "Price" → Properties). */
  loading?: boolean;
  /**
   * The price is on screen but a fresher one is on its way — a prerendered amount being refreshed
   * after load, say. The amount stays exactly where it is and keeps its text, dimmed to
   * `--eldra-revalidating-opacity`, with a small spinner beside it (drawn outside the root's own
   * box, so nothing moves) and `aria-busy="true"` on the root; a visually hidden live region says
   * `messages.updatingPrice`. Distinct from `loading`, which means there is no price yet and shows
   * a skeleton instead — and `loading` wins when both are set.
   *
   * Independently of this flag, a changed `amount`/`compareAt` fades in over
   * `--eldra-duration-base` rather than simply appearing — enter only, on the element that already
   * holds the new text, so the amount is correct the instant the prop changes and a stale one is
   * never left on screen; instantly, with no animation at all, under
   * `prefers-reduced-motion: reduce`. The value never regresses to a skeleton, and there is never
   * more than one copy of it in the accessibility tree.
   */
  revalidating?: boolean;
  /**
   * Whether this price announces its own refresh. `true` by default: while `revalidating`, the
   * visually hidden `aria-live="polite"` region reads `messages.updatingPrice`. Set it to `false`
   * when the page announces the refresh once itself — a grid of 24 refreshing cards would
   * otherwise hold 48 polite regions, all speaking at once. `aria-busy`, the dim and the spinner
   * are unaffected; only the region goes.
   */
  announce?: boolean;
  /** Per-part classes, appended to the kit's own (they win by cascade layer). The root is styled
   * with `class`. */
  classes?: Partial<Record<PricePart, string>>;
  /**
   * The catalogue record this price belongs to, for live value markers (`@eldrajs/sdk/live`).
   * Given, `currentValue` carries `data-eldra-live="<liveKind>:<liveId>:<liveField>"` and
   * `compareAtValue` the same with `compareAt`, each with its baked amount in minor units, its
   * currency and locale, so a router can rewrite the amount at serve time. Omitted (the default),
   * nothing is marked. An id outside the grammar (`[A-Za-z0-9._-]`) is not marked either.
   */
  liveId?: string | null;
  /** Whose id `liveId` is. `'product'` by default. */
  liveKind?: LiveKind;
  /** Which field the current amount is. Defaults to `'minPrice'` with `from`, else `'price'`. */
  liveField?: 'price' | 'minPrice' | 'maxPrice';
}
