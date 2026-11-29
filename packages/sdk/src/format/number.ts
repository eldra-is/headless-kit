import { NumberFormat } from '@formatjs/intl-numberformat';
import en from './data/number-en.json';
import is from './data/number-is.json';
import { cached, usesBundledData } from './locale';

type LocaleData = Parameters<typeof NumberFormat.__addLocaleData>[0];

const RuntimeNumberFormat = Intl.NumberFormat;
let loaded = false;
const formats = new Map<string, Intl.NumberFormat>();

/** `new Intl.NumberFormat(locale, options)` with the same text on every runtime, Chrome and Workers included. */
export function numberFormat(
  locale: string,
  options: Intl.NumberFormatOptions = {}
): Intl.NumberFormat {
  return cached(formats, locale, options, () => {
    if (!usesBundledData(locale)) return new RuntimeNumberFormat(locale, options);
    new RuntimeNumberFormat('en', options); // the runtime's own option checks and error messages
    if (!loaded) {
      NumberFormat.__addLocaleData(en as unknown as LocaleData, is as unknown as LocaleData);
      loaded = true;
    }
    return new NumberFormat(locale, options) as unknown as Intl.NumberFormat;
  });
}

/** Runs `build` with the global `Intl.NumberFormat` set to ours: formatjs ponyfills build their number formatters from it. */
export function withOurNumberFormat<T>(build: () => T): T {
  const global = Intl.NumberFormat;
  Intl.NumberFormat = numberFormat as unknown as typeof Intl.NumberFormat;
  try {
    return build();
  } finally {
    Intl.NumberFormat = global;
  }
}

/** A price in major units, the way every Eldra surface writes it: `12.900 kr.`, `ISK 12,900`. */
export function formatPrice(amount: number, currency: string, locale: string): string {
  return numberFormat(locale, { style: 'currency', currency }).format(amount);
}

/** What `formatMinorAmount` formats in. */
export interface MinorAmountFormat {
  /** A BCP 47 locale tag. */
  locale: string;
  /** ISO 4217. `undefined` or `''`: the store published none, and the amount is a plain decimal. */
  currency?: string;
  /** `currencyDisplay: "narrowSymbol"` (`kr 2,800`) rather than the wide sign (`ISK 2,800`). Default `false`. */
  narrowSymbol?: boolean;
}

/** ISO 4217's own default, for no currency and for a code `Intl` rejects. */
const DEFAULT_MINOR_DIGITS = 2;

/** How many minor units a currency counts in: 2 for `USD`, 0 for `ISK`, 3 for `KWD`; 2 for none or an unknown code. */
export function currencyMinorDigits(currency: string | undefined, locale = 'en-US'): number {
  if (currency === undefined || currency === '') return DEFAULT_MINOR_DIGITS;
  try {
    return (
      numberFormat(locale, { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? DEFAULT_MINOR_DIGITS
    );
  } catch {
    return DEFAULT_MINOR_DIGITS;
  }
}

/**
 * An amount in **minor units** as the exact text `@eldrajs/ui`'s `Price` renders for it: the
 * currency's own digit count as both minimum and maximum (`$48.00`, `ISK 2,800`), the wide sign
 * unless `narrowSymbol`, a plain decimal with no currency, and a plain decimal plus the raw code
 * for a code `Intl` rejects (`1,234 XYZ1`). Never throws for a bad code.
 *
 * Imports no framework and no DOM, so a Cloudflare Worker rewriting a prerendered page's
 * `data-eldra-live` values (`@eldrajs/sdk/live`) writes them character for character as the
 * build did.
 */
export function formatMinorAmount(minor: number, format: MinorAmountFormat): string {
  const { locale, narrowSymbol = false } = format;
  const code = format.currency === '' ? undefined : format.currency;
  const digits = currencyMinorDigits(code, locale);
  const major = minor / 10 ** digits;
  const decimal = () => numberFormat(locale, { style: 'decimal' }).format(major);
  if (code === undefined) return decimal();
  let formatter: Intl.NumberFormat;
  try {
    // The option order `@eldrajs/ui`'s `formatUnit` builds, so the two share one cached formatter.
    formatter = numberFormat(locale, {
      style: 'currency',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      currency: code,
      currencyDisplay: narrowSymbol ? 'narrowSymbol' : 'symbol',
    });
  } catch {
    return `${decimal()} ${code}`;
  }
  return formatter.format(major);
}
