import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { createCurrencyPreference, type EldraCurrencyPreference } from '@eldrajs/sdk';
import { resolveVisitorCurrency, VISITOR_COUNTRY_PATH } from '@eldrajs/theme-core';
import type { CartStore } from './cart';
import type { StorefrontFailure } from './feedback';

/** The visitor's currency, derived: the cart's, else the preference, else the default (docs/starter-kit.md, "Currencies"). */
export interface CurrencyStore {
  /** The store's own currency, or `undefined` when it publishes none. Offered or not, every product has a price in it. */
  base: string | undefined;
  /** What pages are built in and a visitor starts in: `base` unless the store turned it off. */
  defaultCurrency: string | undefined;
  /** What the visitor may pick from, `defaultCurrency` first. One entry or none: no picker. */
  offered: Ref<readonly string[]>;
  /** The currency the site shows: `defaultCurrency` until `start` settles, then the cart's, the preference's or the default. */
  active: ComputedRef<string | undefined>;
  /** `start` has settled. */
  started: Ref<boolean>;
  /** Prices on screen may still change currency: more than one is offered and `start` has not settled. */
  pending: ComputedRef<boolean>;
  /** A move of the cart is in flight or queued. */
  busy: ComputedRef<boolean>;
  /** The currency catalog reads ask for, or `undefined` to read in `base`, as a read naming none does. */
  requested: ComputedRef<string | undefined>;
  /** A business customer, whose cart the store keeps in `base` even while it is not offered: no picker, no move. */
  ownCurrencyOnly: Ref<boolean>;
  /** Set when the visitor was moved off a currency, for a one-time notice. */
  movedTo: Ref<string | null>;
  /** A cart move that failed for another reason than the currency, for an error toast. */
  failure: Ref<StorefrontFailure | null>;
  /** The visitor's explicit choice. With a cart it moves the cart, last choice wins. */
  choose(code: string): void;
  /** Chooses `defaultCurrency`; named for when the default was always the store's own. */
  chooseBase(): void;
  /** For a theme with business sign-in, on every page load while signed in: keeps them in `base` and moves a cart there; `false` on sign-out. */
  keepOwnCurrency(on?: boolean): void;
  /** Stops following other tabs; for a store made for one component (a demo, a story), not the app's. */
  dispose(): void;
  /** Reads the stored preference, else the visitor's country. Call once, after mount. */
  start(country: () => Promise<string | null>): Promise<void>;
}

export const CURRENCY_NOT_SOLD = 'CART_CURRENCY_NOT_SOLD';
export const CUSTOMER_ISK_ONLY = 'CART_CURRENCY_CUSTOMER_ISK_ONLY';
const CURRENCY_PREFERENCE_KEY = 'eldra.currency';

function refusedForCurrency(failure: StorefrontFailure | null): boolean {
  return failure?.errorId === CURRENCY_NOT_SOLD;
}

/**
 * The page's own build (`@eldrajs/theme-nuxt`'s currency pages, docs/starter-kit.md "Currencies"):
 * the currency it was prerendered in, and which currencies the site has prerendered copies in.
 */
export interface CurrencyPageOptions {
  /** What this page was built in when it is a currency copy (`useEldraPageCurrency()`), else `null`. */
  pageCurrency?: string | null;
  /** The currencies the build wrote page copies in, besides the default. */
  copies?: readonly string[];
  /** Loads the page again, so the site's router serves the copy in the currency just chosen. */
  reload?: () => void;
  /**
   * Tells the site's router which currency to serve the next page in (the `eldra_currency`
   * cookie), without making it the visitor's choice: a currency their country picked. Without it
   * the router serves every page in the default and each page load moves it again.
   */
  serveIn?: (code: string) => void;
}

/** Builds the store over `cart`; the returned cart's `add` retries once when its currency is refused. */
export function createCurrencyStore(
  commerce: { currency: string; currencies?: readonly string[]; defaultCurrency?: string } | null,
  cart: CartStore,
  preference: EldraCurrencyPreference = createCurrencyPreference(),
  page: CurrencyPageOptions = {}
): { currency: CurrencyStore; cart: CartStore } {
  const base = commerce?.currency;
  const defaultCurrency = commerce?.defaultCurrency ?? base;
  const listed: readonly string[] =
    defaultCurrency === undefined ? [] : (commerce?.currencies ?? [defaultCurrency]);
  const offered = ref<readonly string[]>(listed);
  const preferred = ref<string | null>(null);
  const started = ref(false);
  const movedTo = ref<string | null>(null);
  const failure = ref<StorefrontFailure | null>(null);
  const ownCurrencyOnly = ref(false);
  let signInChanges = 0;
  const fallback = (): string | undefined => (ownCurrencyOnly.value ? base : defaultCurrency);
  // A currency copy is built in its own currency, and starts in it: the first render and the
  // hydration agree, and its catalog reads at build ask for it.
  const builtIn =
    page.pageCurrency !== null &&
    page.pageCurrency !== undefined &&
    listed.includes(page.pageCurrency)
      ? page.pageCurrency
      : defaultCurrency;
  /** The site has a page copy built in `code` (the default's pages are the unprefixed ones). */
  const hasCopy = (code: string): boolean =>
    page.reload !== undefined &&
    (page.copies?.length ?? 0) > 0 &&
    (code === defaultCurrency || (page.copies?.includes(code) ?? false));
  /** An explicit choice of `code` loads the copy built in it rather than moving this page. */
  const loadsCopy = (code: string): boolean => code !== builtIn && hasCopy(code);
  /**
   * The currency a choice is leaving this page for, until the copy built in it loads. Meanwhile
   * the page stays in the currency it was built in: moving it would have every price on it read
   * again in the new currency (the router's live values, then the catalogue) for a page about to
   * be replaced by one that already has them.
   */
  const leavingFor = ref<string | null>(null);

  /** Where the visitor's choice, their cart and the store's rules put prices. */
  const settled = computed(() => {
    if (!started.value) return builtIn;
    const own = cart.currency.value;
    if (own !== undefined) return own;
    if (preferred.value !== null && offered.value.includes(preferred.value)) return preferred.value;
    return fallback();
  });
  const active = computed(() => (leavingFor.value === null ? settled.value : builtIn));
  const requested = computed(() => (active.value === base ? undefined : active.value));
  const pending = computed(() => !started.value && offered.value.length > 1);

  function withdraw(code: string): void {
    if (code === defaultCurrency) return;
    offered.value = offered.value.filter((offer) => offer !== code);
    if (preference.read() === code) preference.forget();
    if (preferred.value === code) preferred.value = null;
  }

  async function keepInBase(): Promise<void> {
    if (base === undefined) return;
    ownCurrencyOnly.value = true;
    offered.value = [base];
    const own = cart.currency.value;
    if (own !== undefined && own !== base) await move(base, true);
  }

  function leaveBase(): void {
    ownCurrencyOnly.value = false;
    offered.value = listed;
  }

  // Moves go through the cart's own write queue, where a newer choice replaces a waiting one.
  const busy = computed(() => cart.pending.value);

  async function move(code: string, notice = false): Promise<void> {
    const sentAs = signInChanges;
    const answer = await cart.setCurrency(code);
    // An answer about who the visitor was before they signed in or out says nothing about who they are now.
    const sameVisitor = sentAs === signInChanges;
    // A later choice replaced this one before it was sent.
    if (answer === undefined) return;
    if (answer === null) {
      // No cart came of the work this choice waited behind: it is the preference.
      if (hasNoCart()) {
        preferred.value = code;
        preference.remember(code);
      } else if (cart.currency.value === code) {
        preferred.value = code;
        // A business customer's ISK is the store's rule, not a choice to keep for whoever comes next.
        if (!ownCurrencyOnly.value) preference.remember(code);
        if (notice) movedTo.value = code;
      }
    } else if (answer.errorId === CUSTOMER_ISK_ONLY) {
      // The store's own move off a dropped currency is no choice of the visitor's, so nothing to report.
      if (!notice) failure.value = answer;
      if (sameVisitor) await keepInBase();
    } else if (ownCurrencyOnly.value && code === base && refusedForCurrency(answer)) {
      // The store sees no business customer after all (signed out, or no token on the cart): back to what it offers.
      leaveBase();
      if (!notice) failure.value = answer;
    } else {
      if (refusedForCurrency(answer)) withdraw(code);
      failure.value = answer;
    }
  }

  // A cart that is remembered but not read is still a cart; one without a currency (a demo) is not.
  const hasNoCart = (): boolean =>
    cart.loadState.value !== 'unloaded' && cart.currency.value === undefined;

  const leavingDropped = (): boolean => {
    const own = cart.currency.value;
    return own !== undefined && defaultCurrency !== undefined && !offered.value.includes(own);
  };

  // A cart in a currency this build no longer offers is moved to the default; the watch fires on a change only, so a failed move is not retried in a loop.
  watch([started, cart.currency], ([isStarted, own]) => {
    const to = fallback();
    if (!isStarted || own === undefined || to === undefined) return;
    if (offered.value.includes(own)) return;
    void move(to, true);
  });

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== CURRENCY_PREFERENCE_KEY) return;
    preferred.value = event.newValue;
    if (cart.currency.value !== undefined) void cart.reload();
  };
  const listens = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (listens) window.addEventListener('storage', onStorage);

  const currency: CurrencyStore = {
    base,
    defaultCurrency,
    offered,
    active,
    started,
    pending,
    busy,
    requested,
    movedTo,
    failure,
    ownCurrencyOnly,
    keepOwnCurrency(on = true) {
      signInChanges += 1;
      if (on) {
        void keepInBase();
        return;
      }
      leaveBase();
      const own = cart.currency.value;
      if (own !== undefined && defaultCurrency !== undefined && !offered.value.includes(own)) {
        void move(defaultCurrency, true);
      }
    },
    choose(code) {
      if (!offered.value.includes(code)) return;
      const reloads = loadsCopy(code);
      // A newer choice replaces one still on its way to another page.
      leavingFor.value = reloads ? code : null;
      // Only with no cart and nothing in flight is a choice just a preference; else it queues behind that work.
      if (hasNoCart() && !cart.pending.value) {
        preferred.value = code;
        preference.remember(code);
        if (reloads) page.reload?.();
        return;
      }
      void move(code).then(() => {
        if (!reloads || leavingFor.value !== code) return;
        // The move landed: load the copy. It did not (refused, offline): this page stays as it was.
        if (settled.value === code) page.reload?.();
        else leavingFor.value = null;
      });
    },
    dispose() {
      if (listens) window.removeEventListener('storage', onStorage);
    },
    chooseBase() {
      if (defaultCurrency !== undefined) currency.choose(defaultCurrency);
    },
    async start(country) {
      let forgotten = false;
      const stored = defaultCurrency === undefined ? null : preference.read();
      // With one currency there is no picker and nothing on screen moves, so a stale choice goes quietly.
      const quietlyStale =
        stored !== null && stored !== defaultCurrency && offered.value.length === 1;
      if (quietlyStale && defaultCurrency !== base) preference.forget();
      if (defaultCurrency !== undefined && offered.value.length > 1) {
        if (stored !== null && offered.value.includes(stored)) {
          if (preferred.value === null) preferred.value = stored;
        } else {
          if (stored !== null) preference.forget();
          forgotten = stored !== null;
          const visitorCountry = await country();
          // A choice made during the lookup, or a cart, wins over the country.
          if (cart.currency.value === undefined && preferred.value === null) {
            const fromCountry = resolveVisitorCurrency({
              base: defaultCurrency,
              offered: offered.value,
              country: visitorCountry,
            });
            if (fromCountry !== defaultCurrency) {
              preferred.value = fromCountry;
              // This page moves in place; the next is served in it (a copy where the site has one).
              page.serveIn?.(fromCountry);
            }
          }
        }
      }
      started.value = true;
      // A cart in a dropped currency is about to move; the move says where prices are.
      if (forgotten && !leavingDropped()) movedTo.value = active.value ?? null;
    },
  };

  const followingCart: CartStore = {
    ...cart,
    async add(input) {
      // The visitor's next cart action tries again to leave a currency the store no longer offers.
      const to = fallback();
      if (leavingDropped() && to !== undefined) await move(to, true);
      const hadCart = cart.currency.value !== undefined;
      const sentIn = active.value;
      const sentAs = signInChanges;
      const answer = await cart.add(input);
      if (answer?.errorId === CUSTOMER_ISK_ONLY && sentIn !== base && sentAs === signInChanges) {
        await keepInBase();
        return cart.add(input);
      }
      // The store checks the currency only when the add creates the cart.
      if (
        hadCart ||
        !refusedForCurrency(answer) ||
        sentIn === undefined ||
        sentIn === defaultCurrency
      ) {
        return answer;
      }
      withdraw(sentIn);
      if (active.value !== sentIn) movedTo.value = active.value ?? null;
      return cart.add(input);
    },
  };

  return { currency, cart: followingCart };
}

/** The cookie a site's router reads the visitor's currency from (`live.ts`), a year long. */
export const CURRENCY_COOKIE = 'eldra_currency';
const CURRENCY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** What `withCurrencyCookie` uses of `document`. */
export interface CookieJar {
  cookie: string;
}

function browserCookies(): CookieJar | null {
  try {
    const doc = (globalThis as { document?: CookieJar }).document;
    return doc !== undefined && typeof doc.cookie === 'string' ? doc : null;
  } catch {
    return null;
  }
}

/** The `eldra_currency` cookie's value, or `null`. */
export function readCurrencyCookie(jar: CookieJar | null = browserCookies()): string | null {
  if (jar === null) return null;
  for (const part of jar.cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name !== CURRENCY_COOKIE) continue;
    const value = rest.join('=');
    return /^[A-Z]{3}$/.test(value) ? value : null;
  }
  return null;
}

/** Sets (or, with `null`, clears) the `eldra_currency` cookie: the whole site, a year, readable by script. */
export function writeCurrencyCookie(
  code: string | null,
  jar: CookieJar | null = browserCookies(),
  secure = (globalThis as { location?: { protocol?: string } }).location?.protocol === 'https:'
): void {
  if (jar === null) return;
  const value = code === null ? '' : encodeURIComponent(code);
  const maxAge = code === null ? 0 : CURRENCY_COOKIE_MAX_AGE;
  try {
    jar.cookie = `${CURRENCY_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`;
  } catch {
    // A sandboxed document refuses cookies; the preference itself is still kept.
  }
}

/**
 * The preference, kept in the `eldra_currency` cookie as well, so a site's router answers the next
 * request — the document and its live values — in it (`live.ts`). `localStorage` stays the record:
 * a remembered choice the cookie lacks (one made before the cookie existed) is written to it when
 * read, and a cookie with no stored choice behind it (storage blocked or cleared) is the choice.
 */
export function withCurrencyCookie(
  preference: EldraCurrencyPreference,
  jar: CookieJar | null = browserCookies()
): EldraCurrencyPreference {
  return {
    read() {
      const stored = preference.read();
      const cookie = readCurrencyCookie(jar);
      if (stored === null) return cookie;
      if (cookie !== stored) writeCurrencyCookie(stored, jar);
      return stored;
    },
    remember(code) {
      preference.remember(code);
      writeCurrencyCookie(code, jar);
    },
    forget() {
      preference.forget();
      writeCurrencyCookie(null, jar);
    },
  };
}

/** The visitor's country from the site's own edge route; `null` on any failure or after `timeoutMs`, so a slow edge never holds Add to cart. */
export function fetchVisitorCountry(timeoutMs = 1500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(VISITOR_COUNTRY_PATH, { signal: controller.signal })
    .then((response) => (response.ok ? response.json() : null))
    .then((body: { country?: string | null } | null) => body?.country ?? null)
    .catch(() => null)
    .finally(() => clearTimeout(timer));
}
