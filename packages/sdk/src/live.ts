/**
 * Live value markers: the grammar a prerendered storefront page marks every price and stock value
 * with, so a router can swap in current values at serve time (Cloudflare `HTMLRewriter`) while the
 * baked text stays as the fallback. Framework-free and DOM-free: the components that write the
 * markers, the build that collects them and the Worker that rewrites them all import this file.
 *
 * ```html
 * <span data-eldra-live="variant:v_123:price" data-eldra-minor="480000"
 *       data-eldra-currency="ISK" data-eldra-locale="is-IS">4.800 kr.</span>
 * <span data-eldra-live="product:p_9:available" data-eldra-state="false">…</span>
 * ```
 *
 * See the package README, "Live value markers", for the full grammar.
 */
import { formatMinorAmount } from './format/number';
import { appendQueryValue } from './query';

/** Whose value it is: a catalogue product or one of its variants. */
export type LiveKind = 'product' | 'variant';

/**
 * The money fields, each carrying its baked amount in minor units. `saving` is derived: the
 * compare-at less the price (a product's `price`, else its `minPrice`), written only on a sale.
 * `listPrice` is a signed-in customer's list price (WS-2066), written only when the answer has one.
 */
export type LiveMoneyField =
  | 'price'
  | 'compareAt'
  | 'minPrice'
  | 'maxPrice'
  | 'saving'
  | 'listPrice';
/** The state fields, each carrying its baked state in `data-eldra-state`. */
export type LiveStateField = 'available' | 'stock';
export type LiveField = LiveMoneyField | LiveStateField;

/** `available`'s states. */
export type LiveAvailability = 'true' | 'false';
/** `stock`'s states: `@eldrajs/ui`'s `StockLevel`s. */
export type LiveStockState = 'in' | 'low' | 'out' | 'preorder';

export const LIVE_ATTRIBUTE = 'data-eldra-live';
export const LIVE_MINOR_ATTRIBUTE = 'data-eldra-minor';
export const LIVE_CURRENCY_ATTRIBUTE = 'data-eldra-currency';
export const LIVE_LOCALE_ATTRIBUTE = 'data-eldra-locale';
export const LIVE_NARROW_ATTRIBUTE = 'data-eldra-narrow';
export const LIVE_STATE_ATTRIBUTE = 'data-eldra-state';
export const LIVE_QUANTITY_ATTRIBUTE = 'data-eldra-quantity';
/** A part shown only on a sale (`liveSaleAttributes`): `<kind>:<id>:<price field it compares>`. */
export const LIVE_SALE_ATTRIBUTE = 'data-eldra-sale';
/** Whether that record is on sale, `true` or `false`; a router rewrites it, styles key off it. */
export const LIVE_ON_SALE_ATTRIBUTE = 'data-eldra-on-sale';
/**
 * An element whose whole text is a sale's rounded percentage, `−20%` (`livePercentOffAttributes`):
 * `<kind>:<id>:<price field it compares>`. A router writes it from the live values on a sale.
 */
export const LIVE_PERCENT_OFF_ATTRIBUTE = 'data-eldra-percent-off';
/**
 * A part of a signed-in customer's price (WS-2095): "Your price", the struck-through list price and
 * its label (`liveCustomerPriceAttributes`), `<kind>:<id>:<price field it compares>`. Always rendered
 * with a live price and styled off `data-eldra-on-customer-price`, which a router rewrites from the
 * live values, so the page it serves a customer already reads "Your price".
 */
export const LIVE_CUSTOMER_PRICE_ATTRIBUTE = 'data-eldra-customer-price';
/** Whether that part shows, `true` or `false`; a router rewrites it, styles key off it. */
export const LIVE_ON_CUSTOMER_PRICE_ATTRIBUTE = 'data-eldra-on-customer-price';
/**
 * The "X% below list price" line (`liveBelowListAttributes`): marked like a customer-price part,
 * and shown (`data-eldra-on-customer-price`) only when the percentage is at least 1.
 */
export const LIVE_BELOW_LIST_ATTRIBUTE = 'data-eldra-below-list';
/** The element inside that line whose whole text is the percentage, `50` (`liveBelowListPercent`). */
export const LIVE_BELOW_LIST_PERCENT_ATTRIBUTE = 'data-eldra-below-list-percent';
/**
 * A part shown only when the record is (`true`) or is not (`false`) sold in the page's currency
 * (`liveSoldAttributes`): `<kind>:<id>:<true|false>`. A router sets or removes `hidden` on it.
 */
export const LIVE_SOLD_ATTRIBUTE = 'data-eldra-sold';
/** An element whose whole text is one text per currency (`currencyTextAttributes`). */
export const CURRENCY_TEXT_ATTRIBUTE = 'data-eldra-by-currency';
/** The `<script type="application/json">` holding the page's sentences per currency. */
export const CURRENCY_SENTENCES_ATTRIBUTE = 'data-eldra-currency-sentences';
/**
 * The global a router sets, in an inline script at the end of `<head>`, to the currency it wrote a
 * page in when that is not the one the page was built in (WS-1943). The app starts in it.
 */
export const SERVED_CURRENCY_GLOBAL = '__ELDRA_CURRENCY__';

const KINDS: ReadonlySet<string> = new Set<LiveKind>(['product', 'variant']);
const MONEY_FIELDS: ReadonlySet<string> = new Set<LiveMoneyField>([
  'price',
  'compareAt',
  'minPrice',
  'maxPrice',
  'saving',
  'listPrice',
]);
const STATE_FIELDS: ReadonlySet<string> = new Set<LiveStateField>(['available', 'stock']);

/**
 * What an id may be: letters, digits, `.`, `_` and `-`. A UUID, a slug-like demo id. Anything else
 * (a `:` above all, which is the separator) gets no marker at all rather than one a router would
 * misread.
 */
const ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

/** One parsed marker. */
export interface LiveMarker {
  kind: LiveKind;
  id: string;
  field: LiveField;
}

export function isLiveMoneyField(field: string): field is LiveMoneyField {
  return MONEY_FIELDS.has(field);
}

export function isLiveStateField(field: string): field is LiveStateField {
  return STATE_FIELDS.has(field);
}

/** `"<kind>:<id>:<field>"`, or `null` when the id cannot be written in the grammar. */
export function liveMarker(kind: LiveKind, id: string, field: LiveField): string | null {
  if (
    !KINDS.has(kind) ||
    !ID_PATTERN.test(id) ||
    !(isLiveMoneyField(field) || isLiveStateField(field))
  )
    return null;
  return `${kind}:${id}:${field}`;
}

/** The inverse of `liveMarker`: `null` for anything that is not exactly one marker. */
export function parseLiveMarker(value: string): LiveMarker | null {
  const parts = value.split(':');
  if (parts.length !== 3) return null;
  const [kind, id, field] = parts as [string, string, string];
  if (!KINDS.has(kind) || !ID_PATTERN.test(id)) return null;
  if (!isLiveMoneyField(field) && !isLiveStateField(field)) return null;
  return { kind: kind as LiveKind, id, field };
}

/** What a money value's element carries, besides its text. */
export interface LiveMoneyInput {
  kind: LiveKind;
  id: string;
  field: LiveMoneyField;
  /** The baked amount, in minor units. Rounded to an integer. */
  minor: number;
  currency?: string;
  locale: string;
  narrowSymbol?: boolean;
}

/**
 * The attributes for the element whose text is a money value: the marker, the baked amount, and
 * everything `formatMinorAmount` needs to write a fresh amount the same way. `{}` when the id
 * cannot be marked or the amount is not finite.
 */
export function liveMoneyAttributes(input: LiveMoneyInput): Record<string, string> {
  const marker = liveMarker(input.kind, input.id, input.field);
  if (marker === null || !Number.isFinite(input.minor)) return {};
  const attributes: Record<string, string> = {
    [LIVE_ATTRIBUTE]: marker,
    [LIVE_MINOR_ATTRIBUTE]: String(Math.round(input.minor)),
    [LIVE_LOCALE_ATTRIBUTE]: input.locale,
  };
  if (input.currency) attributes[LIVE_CURRENCY_ATTRIBUTE] = input.currency;
  if (input.narrowSymbol) attributes[LIVE_NARROW_ATTRIBUTE] = '';
  return attributes;
}

/**
 * A listing whose price filter's range a router writes into the page (WS-2046): the storefront's own catalog read,
 * `/catalog/v1/products/list?…` or `/catalog/v1/collections/<slug>/products?…`, spelled by `liveListPath`. The router
 * asks the edge for that read's price facet in the visitor's currency and puts it in the page's live data
 * (`lists`, by this same spelling), so the filter is current and in that currency with no read from the browser.
 */
export const LIVE_LIST_ATTRIBUTE = 'data-eldra-live-list';
/** The longest list a router asks the edge about; a longer read is not marked. */
export const LIVE_LIST_MAX_LENGTH = 2048;
/** Parameters that say nothing about a list's price range: its page, the facets switch, the currency it is asked in
 * and whether its rows say what is in stock. */
const LIST_PARAMETERS_IGNORED: ReadonlySet<string> = new Set([
  'page',
  'pageSize',
  'facets',
  'currency',
  'stock',
]);

/**
 * A catalog list read as a page marks it (`LIVE_LIST_ATTRIBUTE`): `path` and `query` as the client's own
 * `listProducts` / `listCollectionProducts` take them, the query spelled exactly as the client sends it, less the
 * page, the facets switch and the currency. `null` for a path that is not a catalog read or a list too long to mark.
 */
export function liveListPath(path: string, query?: object): string | null {
  if (!path.startsWith('/catalog/v1/')) return null;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (!LIST_PARAMETERS_IGNORED.has(key)) appendQueryValue(params, key, value);
  }
  const search = params.toString();
  const list = search === '' ? path : `${path}?${search}`;
  return list.length > LIVE_LIST_MAX_LENGTH ? null : list;
}

/** The attribute that marks a listing with its list (`liveListPath`); `{}` with none. */
export function liveListAttributes(list: string | null | undefined): Record<string, string> {
  return typeof list === 'string' && list !== '' ? { [LIVE_LIST_ATTRIBUTE]: list } : {};
}

/** What a state value's element carries. */
export type LiveStateInput =
  | { kind: LiveKind; id: string; field: 'available'; state: boolean }
  | { kind: LiveKind; id: string; field: 'stock'; state: LiveStockState; quantity?: number | null };

/** The attributes for the element whose state is a stock or availability value; `{}` when unmarkable. */
export function liveStateAttributes(input: LiveStateInput): Record<string, string> {
  const marker = liveMarker(input.kind, input.id, input.field);
  if (marker === null) return {};
  const attributes: Record<string, string> = {
    [LIVE_ATTRIBUTE]: marker,
    [LIVE_STATE_ATTRIBUTE]: String(input.state),
  };
  if (
    input.field === 'stock' &&
    typeof input.quantity === 'number' &&
    Number.isInteger(input.quantity)
  ) {
    attributes[LIVE_QUANTITY_ATTRIBUTE] = String(input.quantity);
  }
  return attributes;
}

/**
 * A money element's text for a fresh amount, from the attributes the build wrote on it — the same
 * text `@eldrajs/ui`'s `Price` would render. `null` when the element is not a marked money value.
 */
export function formatLiveMoney(
  attributes: (name: string) => string | null,
  minor: number,
  currency?: string
): string | null {
  const marker = attributes(LIVE_ATTRIBUTE);
  const parsed = marker === null ? null : parseLiveMarker(marker);
  const locale = attributes(LIVE_LOCALE_ATTRIBUTE);
  if (parsed === null || !isLiveMoneyField(parsed.field) || locale === null) return null;
  return formatMinorAmount(minor, {
    locale,
    // The values' own currency when given (a page written in the visitor's currency), else the baked one.
    currency: currency ?? attributes(LIVE_CURRENCY_ATTRIBUTE) ?? undefined,
    narrowSymbol: attributes(LIVE_NARROW_ATTRIBUTE) !== null,
  });
}

/** The price a sale is measured against: a product page's `price`, a card's `minPrice`. */
export type LiveSaleField = 'price' | 'minPrice';

/** The money a record's live values carry, as far as a sale is concerned. Minor units. */
export interface LiveSaleValues {
  price?: number | null;
  minPrice?: number | null;
  compareAt?: number | null;
  /** A signed-in customer's list price (WS-2066). */
  listPrice?: number | null;
}

function priceOf(values: LiveSaleValues, field: LiveSaleField): number | null {
  const own = field === 'price' ? (values.price ?? values.minPrice) : values.minPrice;
  return typeof own === 'number' && Number.isFinite(own) ? own : null;
}

/** Whether the values are a sale: a compare-at above the price `field` names (`Price`'s own rule). */
export function liveOnSale(values: LiveSaleValues, field: LiveSaleField): boolean {
  return liveSaving(values, field) !== null;
}

/** The compare-at less the price, in minor units, or `null` when it is not a sale. */
export function liveSaving(values: LiveSaleValues, field: LiveSaleField): number | null {
  const price = priceOf(values, field);
  const compareAt = values.compareAt;
  if (price === null || typeof compareAt !== 'number' || !Number.isFinite(compareAt)) return null;
  return compareAt > price ? compareAt - price : null;
}

/** What a sale part carries: the record, the price it compares, and the baked sale state. */
export interface LiveSaleInput {
  kind: LiveKind;
  id: string;
  field: LiveSaleField;
  onSale: boolean;
}

/**
 * The attributes for a part of a price that shows only on a sale — the struck-through compare-at,
 * its "Regular price" label, the sale colour, a "Save …" badge. The part is always rendered, so the
 * markup is the same in every currency, and styled off `data-eldra-on-sale`; a router serving the
 * page in another currency rewrites that from the live values (WS-1943). `{}` when unmarkable.
 */
export function liveSaleAttributes(input: LiveSaleInput): Record<string, string> {
  if (!KINDS.has(input.kind) || !ID_PATTERN.test(input.id)) return {};
  if (input.field !== 'price' && input.field !== 'minPrice') return {};
  return {
    [LIVE_SALE_ATTRIBUTE]: `${input.kind}:${input.id}:${input.field}`,
    [LIVE_ON_SALE_ATTRIBUTE]: String(input.onSale),
  };
}

/** The inverse of a sale marker: `null` for anything but `<kind>:<id>:<price|minPrice>`. */
export function parseLiveSaleMarker(
  value: string
): { kind: LiveKind; id: string; field: LiveSaleField } | null {
  const parts = value.split(':');
  if (parts.length !== 3) return null;
  const [kind, id, field] = parts as [string, string, string];
  if (!KINDS.has(kind) || !ID_PATTERN.test(id)) return null;
  if (field !== 'price' && field !== 'minPrice') return null;
  return { kind: kind as LiveKind, id, field };
}

/**
 * A sale's rounded percentage off, `Math.round(saving / compareAt * 100)`, or `null` when the values
 * are not a sale or it rounds to 0 — the rule a router writes a `data-eldra-percent-off` element's
 * text with, and `@eldrajs/ui`'s `ProductCard` its sale badge's.
 */
export function livePercentOff(values: LiveSaleValues, field: LiveSaleField): number | null {
  const saving = liveSaving(values, field);
  const compareAt = values.compareAt;
  if (saving === null || typeof compareAt !== 'number' || compareAt <= 0) return null;
  const percent = Math.round((saving / compareAt) * 100);
  return percent > 0 ? percent : null;
}

/** A percentage off as a badge reads it: `−20%`, with a real minus sign (U+2212). */
export function percentOffText(percent: number): string {
  return `\u2212${percent}%`;
}

/** What a percentage-off element carries: the record and the price it compares. */
export interface LivePercentOffInput {
  kind: LiveKind;
  id: string;
  field: LiveSaleField;
}

/**
 * The attribute for an element whose whole text is a sale's percentage off (`percentOffText`), a
 * card's "−20%" badge: a router serving the page in another currency writes the text from the live
 * values on a sale and keeps the baked text otherwise, so the element also carries the sale marker
 * (`liveSaleAttributes`) and is hidden off a sale (WS-1943). `{}` when unmarkable.
 */
export function livePercentOffAttributes(input: LivePercentOffInput): Record<string, string> {
  if (!KINDS.has(input.kind) || !ID_PATTERN.test(input.id)) return {};
  if (input.field !== 'price' && input.field !== 'minPrice') return {};
  return { [LIVE_PERCENT_OFF_ATTRIBUTE]: `${input.kind}:${input.id}:${input.field}` };
}

/**
 * Whether the values are a signed-in customer's own price: a list price above the price `field`
 * names (`Price`'s `listPrice` rule, WS-2066).
 */
export function liveCustomerPrice(values: LiveSaleValues, field: LiveSaleField): boolean {
  const price = priceOf(values, field);
  const list = values.listPrice;
  return price !== null && typeof list === 'number' && Number.isFinite(list) && list > price;
}

/**
 * How far below the list price, a whole percent rounded **down** (the claim is never larger than
 * the truth), or `null` when it is not a customer price or rounds below 1: `Price`'s
 * "X% below list price" rule, which a router writes a `data-eldra-below-list-percent` text with.
 */
export function liveBelowListPercent(values: LiveSaleValues, field: LiveSaleField): number | null {
  if (!liveCustomerPrice(values, field)) return null;
  const price = priceOf(values, field) as number;
  const list = values.listPrice as number;
  const percent = Math.floor(((list - price) / list) * 100);
  return percent >= 1 ? percent : null;
}

/** What a customer-price part carries: the record, the price it compares, and whether it shows. */
export interface LiveCustomerPriceInput {
  kind: LiveKind;
  id: string;
  field: LiveSaleField;
  on: boolean;
}

function customerMarker(input: {
  kind: LiveKind;
  id: string;
  field: LiveSaleField;
}): string | null {
  if (!KINDS.has(input.kind) || !ID_PATTERN.test(input.id)) return null;
  if (input.field !== 'price' && input.field !== 'minPrice') return null;
  return `${input.kind}:${input.id}:${input.field}`;
}

/**
 * The attributes for a part of a customer's price that a router turns on (WS-2095): "Your price",
 * the list price's label and the struck-through list price. `{}` when unmarkable.
 */
export function liveCustomerPriceAttributes(input: LiveCustomerPriceInput): Record<string, string> {
  const marker = customerMarker(input);
  if (marker === null) return {};
  return {
    [LIVE_CUSTOMER_PRICE_ATTRIBUTE]: marker,
    [LIVE_ON_CUSTOMER_PRICE_ATTRIBUTE]: String(input.on),
  };
}

/**
 * The attributes for the "X% below list price" line: shown (`on`) when `liveBelowListPercent` is
 * not `null`. `{}` when unmarkable.
 */
export function liveBelowListAttributes(input: LiveCustomerPriceInput): Record<string, string> {
  const marker = customerMarker(input);
  if (marker === null) return {};
  return {
    [LIVE_BELOW_LIST_ATTRIBUTE]: marker,
    [LIVE_ON_CUSTOMER_PRICE_ATTRIBUTE]: String(input.on),
  };
}

/** The attribute for the element whose whole text is that line's percentage. `{}` when unmarkable. */
export function liveBelowListPercentAttributes(input: {
  kind: LiveKind;
  id: string;
  field: LiveSaleField;
}): Record<string, string> {
  const marker = customerMarker(input);
  return marker === null ? {} : { [LIVE_BELOW_LIST_PERCENT_ATTRIBUTE]: marker };
}

/** What a part shown by whether the record is sold in the page's currency carries. */
export interface LiveSoldInput {
  kind: LiveKind;
  id: string;
  /** `true`: shown when the record is sold in the page's currency (its price, Add to cart); `false`: when it is not (a "Not available in EUR" line). */
  when: boolean;
}

/**
 * The attribute for a part shown only when the record is (`when: true`) or is not (`when: false`)
 * sold in the page's currency. Both parts are always rendered and the one that does not apply
 * carries `hidden`, bound by the component (`liveSoldHidden`), so the markup is the same in every
 * currency; a router serving the page in another currency sets or removes `hidden` from what the
 * live values say (WS-1943). Beside `data-eldra-by-currency` only the text is that attribute's;
 * `hidden` is this one's. `{}` when unmarkable.
 */
export function liveSoldAttributes(input: LiveSoldInput): Record<string, string> {
  if (!KINDS.has(input.kind) || !ID_PATTERN.test(input.id)) return {};
  return { [LIVE_SOLD_ATTRIBUTE]: `${input.kind}:${input.id}:${String(input.when)}` };
}

/** Whether a part marked `when` is hidden for a record that is (`sold`) or is not sold in the page's currency. */
export function liveSoldHidden(when: boolean, sold: boolean): boolean {
  return when !== sold;
}

/** The inverse of a sold marker: `null` for anything but `<kind>:<id>:<true|false>`. */
export function parseLiveSoldMarker(
  value: string
): { kind: LiveKind; id: string; when: boolean } | null {
  const parts = value.split(':');
  if (parts.length !== 3) return null;
  const [kind, id, when] = parts as [string, string, string];
  if (!KINDS.has(kind) || !ID_PATTERN.test(id)) return null;
  if (when !== 'true' && when !== 'false') return null;
  return { kind: kind as LiveKind, id, when: when === 'true' };
}

const CURRENCY_CODE = /^[A-Z]{3}$/;

/**
 * The attribute for an element whose whole text depends on the currency — the code a currency
 * picker shows, its name, a sentence naming a store amount — holding the text for every currency,
 * written at build: `data-eldra-by-currency='{"EUR":"EUR","ISK":"ISK"}'`. A router serving the page
 * in another currency replaces the element's text with that currency's, and hides the element
 * (`hidden`) when the currency has none (WS-1943). A `null` or missing text is "none". `{}` when no
 * currency has a text.
 */
export function currencyTextAttributes(
  texts: Readonly<Record<string, string | null | undefined>>
): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const code of Object.keys(texts).sort()) {
    const text = texts[code];
    if (CURRENCY_CODE.test(code) && typeof text === 'string') clean[code] = text;
  }
  return Object.keys(clean).length === 0
    ? {}
    : { [CURRENCY_TEXT_ATTRIBUTE]: JSON.stringify(clean) };
}

/** The texts of a `data-eldra-by-currency` value, or `null` for one that is not a JSON object. */
export function parseCurrencyTexts(value: string): Record<string, string> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const out: Record<string, string> = {};
  for (const [code, text] of Object.entries(parsed as Record<string, unknown>)) {
    if (CURRENCY_CODE.test(code) && typeof text === 'string') out[code] = text;
  }
  return out;
}

/**
 * One text of the page that is written differently per currency: a merchant's sentence holding a
 * price token (`⟦store freeShippingThreshold⟧`, `⟦price …⟧`), as it was written in the page's
 * currency (`text`) and in each other one (`by`; `''` where the currency leaves every sentence out).
 */
export interface CurrencySentence {
  text: string;
  by: Record<string, string>;
}

/**
 * The page's sentences for the `<script type="application/json" data-eldra-currency-sentences>`
 * in its `<head>`: a router serving the page in another currency replaces each `text` it finds in
 * the page's text with that currency's (WS-1943). Only sentences a router can find and that change:
 * an empty `text` and a currency whose text is the same are left out. `null` when none is left.
 * Safe inside an inline script: `<`, `>`, `&` and the line separators are escaped.
 */
export function currencySentencesJson(sentences: readonly CurrencySentence[]): string | null {
  const seen = new Set<string>();
  const kept: CurrencySentence[] = [];
  for (const sentence of sentences) {
    if (sentence.text === '' || seen.has(sentence.text)) continue;
    const by: Record<string, string> = {};
    for (const code of Object.keys(sentence.by).sort()) {
      const text = sentence.by[code];
      if (CURRENCY_CODE.test(code) && typeof text === 'string' && text !== sentence.text)
        by[code] = text;
    }
    if (Object.keys(by).length === 0) continue;
    seen.add(sentence.text);
    kept.push({ text: sentence.text, by });
  }
  if (kept.length === 0) return null;
  return JSON.stringify({ version: 1, sentences: kept })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

/** The sentences of a parsed `data-eldra-currency-sentences` script, or `null` when not version 1. */
export function parseCurrencySentences(value: unknown): CurrencySentence[] | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as { version?: unknown; sentences?: unknown };
  if (record.version !== 1 || !Array.isArray(record.sentences)) return null;
  const out: CurrencySentence[] = [];
  for (const entry of record.sentences as unknown[]) {
    if (entry === null || typeof entry !== 'object') continue;
    const { text, by } = entry as { text?: unknown; by?: unknown };
    if (typeof text !== 'string' || text === '' || by === null || typeof by !== 'object') continue;
    const texts: Record<string, string> = {};
    for (const [code, written] of Object.entries(by as Record<string, unknown>)) {
      if (CURRENCY_CODE.test(code) && typeof written === 'string') texts[code] = written;
    }
    out.push({ text, by: texts });
  }
  return out;
}

/** The records a page renders live values for, each list sorted and without repeats. */
export interface LiveIds {
  product: string[];
  variant: string[];
  /** The listings it marks (`LIVE_LIST_ATTRIBUTE`, WS-2046), sorted, without repeats; absent with none. */
  list?: string[];
}

const LIST_IN_HTML = /\sdata-eldra-live-list=(?:"([^"]*)"|'([^']*)')/g;
const HTML_ENTITY = /&(?:amp|quot|apos|lt|gt|#39|#x27|#34);/g;
const HTML_ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&quot;': '"',
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&#39;': "'",
  '&#x27;': "'",
  '&#34;': '"',
};

/** Every listing a rendered HTML document marks, its attribute's HTML entities decoded. */
export function collectLiveLists(html: string): string[] {
  const lists = new Set<string>();
  for (const match of html.matchAll(LIST_IN_HTML)) {
    const list = (match[1] ?? match[2] ?? '').replace(HTML_ENTITY, (e) => HTML_ENTITIES[e] ?? e);
    if (list.startsWith('/catalog/v1/') && list.length <= LIVE_LIST_MAX_LENGTH) lists.add(list);
  }
  return [...lists].sort();
}

const MARKER_IN_HTML =
  /\sdata-eldra-(live|sale|percent-off|sold|customer-price|below-list)=(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

/** Every product and variant id a rendered HTML document marks, read with no DOM. */
export function collectLiveIds(html: string): LiveIds {
  const product = new Set<string>();
  const variant = new Set<string>();
  for (const match of html.matchAll(MARKER_IN_HTML)) {
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    const parsed =
      match[1] === 'live'
        ? parseLiveMarker(value)
        : match[1] === 'sold'
          ? parseLiveSoldMarker(value)
          : parseLiveSaleMarker(value);
    if (parsed === null) continue;
    (parsed.kind === 'product' ? product : variant).add(parsed.id);
  }
  const list = collectLiveLists(html);
  return {
    product: [...product].sort(),
    variant: [...variant].sort(),
    ...(list.length > 0 ? { list } : {}),
  };
}
