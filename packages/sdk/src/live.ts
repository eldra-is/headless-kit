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

/** Whose value it is: a catalogue product or one of its variants. */
export type LiveKind = 'product' | 'variant';

/** The money fields, each carrying its baked amount in minor units. */
export type LiveMoneyField = 'price' | 'compareAt' | 'minPrice' | 'maxPrice';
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

const KINDS: ReadonlySet<string> = new Set<LiveKind>(['product', 'variant']);
const MONEY_FIELDS: ReadonlySet<string> = new Set<LiveMoneyField>([
  'price',
  'compareAt',
  'minPrice',
  'maxPrice',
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
  minor: number
): string | null {
  const marker = attributes(LIVE_ATTRIBUTE);
  const parsed = marker === null ? null : parseLiveMarker(marker);
  const locale = attributes(LIVE_LOCALE_ATTRIBUTE);
  if (parsed === null || !isLiveMoneyField(parsed.field) || locale === null) return null;
  return formatMinorAmount(minor, {
    locale,
    currency: attributes(LIVE_CURRENCY_ATTRIBUTE) ?? undefined,
    narrowSymbol: attributes(LIVE_NARROW_ATTRIBUTE) !== null,
  });
}

/** The records a page renders live values for, each list sorted and without repeats. */
export interface LiveIds {
  product: string[];
  variant: string[];
}

const MARKER_IN_HTML = /\sdata-eldra-live=(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

/** Every product and variant id a rendered HTML document marks, read with no DOM. */
export function collectLiveIds(html: string): LiveIds {
  const product = new Set<string>();
  const variant = new Set<string>();
  for (const match of html.matchAll(MARKER_IN_HTML)) {
    const parsed = parseLiveMarker(match[1] ?? match[2] ?? match[3] ?? '');
    if (parsed === null) continue;
    (parsed.kind === 'product' ? product : variant).add(parsed.id);
  }
  return { product: [...product].sort(), variant: [...variant].sort() };
}
