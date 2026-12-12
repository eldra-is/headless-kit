/**
 * Address autofill (WS-1933): the town a postcode names and the addresses a typed street could be,
 * from the register the hosted checkout uses. Two public reads, served by Eldra's postcode Worker:
 *
 * - `GET {base}/postcodes/{country}/{code}`: `{ country, postcode, city, province? }`, or 404.
 * - `GET {base}/addresses/{country}?q={text}`: `{ country, suggestions: [{ street, postcode?, city? }] }`.
 *
 * On a site Eldra's router serves, `{base}` is the site's own `/_eldra`
 * (`ELDRA_SAME_ORIGIN_LOOKUP_PATH`); anywhere else it is the hosted checkout's host
 * (`DEFAULT_ELDRA_LOOKUP_BASE_URL`), which answers any origin. Neither read takes a credential.
 */

/** The same-origin base on a site Eldra's router serves: `/_eldra/postcodes/…`, `/_eldra/addresses/…`. */
export const ELDRA_SAME_ORIGIN_LOOKUP_PATH = '/_eldra';

/** The hosted checkout's host, which answers the two reads for any origin. */
export const DEFAULT_ELDRA_LOOKUP_BASE_URL = 'https://checkout.eldra.app';

/** What a postcode names. */
export interface EldraPostcodePlace {
  city: string;
  /** Where the country writes one. */
  province?: string;
}

/** One address a typed street could be. */
export interface EldraAddressSuggestion {
  /** The street and, once the shopper has got that far, the house: "Bæjarlind 8". */
  street: string;
  /** Absent for a street that crosses postcodes, until a house is typed. */
  postcode?: string;
  city?: string;
}

/** The two reads, each asked once per text for the life of the lookup. Neither ever throws. */
export interface EldraAddressLookup {
  /** The town of a whole postcode; `null` for one it does not know, one still being typed, or a failure. */
  lookupPostcode(country: string, code: string): Promise<EldraPostcodePlace | null>;
  /** The addresses a typed street could be; `[]` for a short text, a country without a register, or a failure. */
  suggestAddresses(country: string, text: string): Promise<EldraAddressSuggestion[]>;
}

export interface EldraAddressLookupOptions {
  /**
   * Where the reads are served, without a trailing slash. `DEFAULT_ELDRA_LOOKUP_BASE_URL` when left
   * out; `ELDRA_SAME_ORIGIN_LOOKUP_PATH` on a site Eldra's router serves; `''` for the page's own
   * origin (the hosted checkout).
   */
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}

// The countries the Worker has postcodes for, each with what a whole postcode looks like there:
// nothing is asked while a code is still being typed.
const COMPLETE_POSTCODE: Record<string, RegExp> = { IS: /^\d{3}$/ };
// The countries the Worker has an address register for.
const REGISTERS = new Set(['IS']);
// Fewer letters match too many streets to be worth asking about.
const SHORTEST_STREET = 3;
// As long as the Worker reads; a longer text is not a search.
const LONGEST_STREET = 80;

/** Whether `code` is a whole postcode in a country whose postcodes can be looked up. */
export const postcodeLookupReady = (
  country: string | undefined,
  code: string | undefined
): boolean => COMPLETE_POSTCODE[(country ?? '').toUpperCase()]?.test((code ?? '').trim()) ?? false;

/** Whether addresses are suggested in this country at all. */
export const addressSuggestionsOffered = (country: string | undefined): boolean =>
  REGISTERS.has((country ?? '').toUpperCase());

/** Whether a typed street is long enough to ask about in this country. */
export const addressSuggestionsReady = (
  country: string | undefined,
  text: string | undefined
): boolean => addressSuggestionsOffered(country) && (text ?? '').trim().length >= SHORTEST_STREET;

const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value !== '';

const suggestionOf = (value: unknown): EldraAddressSuggestion | null => {
  const { street, postcode, city } = (value ?? {}) as Record<string, unknown>;
  if (!nonEmpty(street)) return null;
  return {
    street,
    ...(nonEmpty(postcode) ? { postcode } : {}),
    ...(nonEmpty(city) ? { city } : {}),
  };
};

/**
 * The two address reads. Each answer is kept for the life of the lookup, so make one per page (or
 * per app) and share it. A read that failed is asked again next time; an answer is not.
 */
export function createAddressLookup(options: EldraAddressLookupOptions = {}): EldraAddressLookup {
  let base = options.baseUrl ?? DEFAULT_ELDRA_LOOKUP_BASE_URL;
  while (base.endsWith('/')) base = base.slice(0, -1);
  const fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const asked = new Map<string, Promise<unknown>>();

  /** `read` answers `undefined` when the read failed, so it is not kept. */
  function once<T>(key: string, read: () => Promise<T | undefined>, fallback: T): Promise<T> {
    const kept = asked.get(key) as Promise<T> | undefined;
    if (kept) return kept;
    const answer = read().then((value) => {
      if (value === undefined) {
        asked.delete(key);
        return fallback;
      }
      return value;
    });
    asked.set(key, answer);
    return answer;
  }

  async function json(path: string): Promise<{ status: number; body: unknown } | undefined> {
    try {
      const response = await fetchImpl(`${base}${path}`);
      if (!response.ok) return { status: response.status, body: null };
      return { status: response.status, body: await response.json() };
    } catch {
      return undefined;
    }
  }

  return {
    lookupPostcode(country, code) {
      if (!postcodeLookupReady(country, code)) return Promise.resolve(null);
      const place = `${country.toUpperCase()}/${encodeURIComponent(code.trim())}`;
      return once<EldraPostcodePlace | null>(
        `p:${place}`,
        async () => {
          const answer = await json(`/postcodes/${place}`);
          // A 404 is an answer (no such postcode); a 5xx or a failure is asked again.
          if (!answer || answer.status >= 500 || answer.status === 429) return undefined;
          const { city, province } = (answer.body ?? {}) as Record<string, unknown>;
          return nonEmpty(city) ? { city, ...(nonEmpty(province) ? { province } : {}) } : null;
        },
        null
      );
    },
    suggestAddresses(country, text) {
      if (!addressSuggestionsReady(country, text)) return Promise.resolve([]);
      const upper = country.toUpperCase();
      const typed = text.trim().toLowerCase().slice(0, LONGEST_STREET);
      return once<EldraAddressSuggestion[]>(
        `a:${upper}/${typed}`,
        async () => {
          const answer = await json(`/addresses/${upper}?q=${encodeURIComponent(typed)}`);
          if (!answer || answer.status >= 500 || answer.status === 429) return undefined;
          const { suggestions } = (answer.body ?? {}) as { suggestions?: unknown };
          if (!Array.isArray(suggestions)) return [];
          return suggestions.flatMap((value) => suggestionOf(value) ?? []);
        },
        []
      );
    },
  };
}
