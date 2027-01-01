import { defineNuxtPlugin, useAsyncData, useRouter, useRuntimeConfig } from 'nuxt/app';
import { getCurrentInstance, nextTick, reactive, watchEffect } from 'vue';
import { createEldraClient, type EldraFormDefinition, type EldraRetryOptions } from '@eldrajs/sdk';
import {
  STOREFRONT_KEY,
  type StorefrontRoute,
  type StorefrontSource,
  type VolatileSnapshot,
} from '../storefront/types';
import { toStorefrontCommerce } from '../storefront/commerce';
import {
  fetchVisitorCountry,
  readCurrencyCookie,
  writeCurrencyCookie,
} from '../storefront/currency';
import {
  createGatewayStorefront,
  type StorefrontPrerenderHandle,
  type StorefrontRuntime,
} from '../storefront/gateway';
import { createSharedRead } from '../storefront/sharedRead';
import { withAnalytics } from '../storefront/analytics';
import { createVolatileRefresher } from '../storefront/refresh';
import {
  builtInCurrencyAnswer,
  createLiveValues,
  fetchLiveData,
  NAVIGATION_LIVE_WAIT_MS,
  readInlineLiveData,
  waitAtMost,
  watchStaleTab,
} from '../storefront/live';
import {
  mapPrerenderHandle,
  prerenderThroughAsyncData,
  type KeyedAsyncData,
  type KeyedAsyncDataOptions,
} from '../storefront/prerender';

/**
 * The only file under `app/storefront/*`'s orbit that touches Nuxt globals (`useRouter`,
 * `useRouter`, `useRuntimeConfig`) — every block reads `useStorefront()` instead, which never
 * does: the route context it exposes is read-only data, and a block may not read the URL itself.
 *
 * Builds the `@eldrajs/sdk` commerce client the theme-nuxt module does not create for you — that
 * module only creates `@eldrajs/theme-core`'s CMS/Studio-bridge client (`ELDRA_KEY`'s
 * `EldraContext.client`), a different, unrelated `EldraClient` with no `catalog`/`cart`/`search`/
 * `orders` at all. Reuses the same gateway URL and org id the module already resolved onto
 * `runtimeConfig.public.eldra` (`@eldrajs/theme-nuxt`'s `module.ts`) rather than asking a customer
 * to configure the same two values twice.
 *
 * `useEldraPage()` is the module's own auto-import (`@eldrajs/theme-nuxt`), called here for one
 * value: `catalog`, the `{ kind, slug }` a catalog-backed route template resolved for this path.
 * It shares Nuxt's `useAsyncData` cache key with `app/pages/[...slug].vue`'s own call, so the page
 * is still resolved once per route.
 *
 * It is also where the storefront's **prerender/refresh runtime** is implemented, for the same
 * reason: both halves are Nuxt's, and `app/storefront/*` may not import Nuxt.
 *
 *   * `prerender` runs a result's first load through `useAsyncData` under a stable key, so
 *     `nuxi generate` awaits it and writes the value into `_payload.json`, and the hydrating
 *     browser reads it back out instead of fetching it again. A result created *after* hydration —
 *     a client navigation, a search as the shopper types — gets `null` and loads live, which is
 *     what it always did.
 *   * `register` collects the page's results into one batched volatile refresh
 *     (`app/storefront/refresh.ts`), fired a tick after the app mounts. Not on the server: a
 *     prerender's values are the freshest there are at the moment it runs.
 *
 * The refresh is scheduled off the app's mount rather than off the plugin, because the commerce
 * blocks are lazily imported components: their `setup()` — and therefore the result they create —
 * can run well after the plugin has finished.
 *
 * `formsEndpoint` is this starter's own optional config — `runtimeConfig.public` is read
 * defensively (not through the module's typed `eldra` key) since a customer may not have declared
 * it in `nuxt.config.ts` yet; see `README.md` for where to add it. There is no checkout URL to
 * configure: the platform hosts the checkout page and the SDK reads where from the platform
 * itself.
 */
export default defineNuxtPlugin({
  name: 'eldra-storefront',
  setup(nuxtApp) {
    const router = useRouter();
    // The router's **committed** route, not `useRoute()`.
    //
    // `useRoute()` is Nuxt's app-level route, and `NuxtPage` syncs that only once the destination
    // page's `<Suspense>` has resolved (`nuxt/dist/pages/runtime/page.js`, `onResolve`). A page's
    // blocks are lazily imported components created *inside* that pending branch, so every
    // storefront result on the page being navigated to would be created under the route context of
    // the page it replaces: a product page whose `productHandle` is still `null` and whose
    // `collectionHandle` is still the collection the shopper clicked from. That is a result keyed
    // differently from the one the build prerendered — so it misses the payload — and then a
    // second, live read the moment the route catches up.
    //
    // `router.currentRoute` is the destination from the moment the navigation is confirmed, which
    // is before any of that happens.
    const activeRoute = router.currentRoute;
    // The catalog object a route template matched, when this path is served by one
    // (`schemaApiId: 'catalog:product' | 'catalog:collection' | 'catalog:category'`); `null` on
    // every other route.
    const { catalog } = useEldraPage();
    // Which content locale this page is — the locale its path prefix names, or the one a Studio
    // preview is driving (`@eldrajs/theme-nuxt`, auto-imported like `useEldraPage`).
    const activeLocale = useEldraLocale();

    function firstOf(value: string | string[] | undefined | null): string | null {
      if (Array.isArray(value)) return value[0] ?? null;
      return value ?? null;
    }

    const route: StorefrontRoute = reactive({
      path: '',
      productHandle: null,
      collectionHandle: null,
      categorySlug: null,
      categoryPath: null,
      orderToken: null,
      query: null,
      page: 1,
      sort: null,
      columns: null,
      filters: {},
      setQuery(patch: Record<string, string | string[] | null>) {
        const nextQuery: Record<string, string | string[]> = {};
        for (const [key, value] of Object.entries(activeRoute.value.query)) {
          if (value !== null && value !== undefined) nextQuery[key] = value as string | string[];
        }
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) delete nextQuery[key];
          else nextQuery[key] = value;
        }
        void router.push({ query: nextQuery });
      },
    });

    // Query keys with their own typed `StorefrontRoute` field — everything else lands in
    // `route.filters` (see that field's own doc comment in `types.ts`).
    const RESERVED_QUERY_KEYS = new Set(['q', 'page', 'token', 'sort', 'columns']);

    // Resolved generically off the current path/query since this starter's own commerce page
    // routes are just `/products/:handle`, `/collections/:handle` and an order
    // status page reading `?token=`/`?q=`/`?page=` — a page can still override `productHandle`/
    // `collectionHandle` with its own field before falling back to this.
    //
    // The product/collection handle has two sources, in this order:
    //
    // 1. The catalog route template that matched (`useEldraPage().catalog`). This is the
    //    authoritative one: the template owns its own `routePattern`, so a merchant who seeds or
    //    edits it to `/shop/:slug` still gets `productHandle` set, and the pattern's parameter is
    //    resolved by the same code that loaded the object.
    // 2. The `/products/` / `/collections/` path prefix, for a path this theme serves without a
    //    catalog template behind it — the storefront pages a site has before its first deploy
    //    seeds the templates, and the demo/Storybook routes.
    watchEffect(() => {
      route.path = activeRoute.value.path;
      const handle = firstOf(activeRoute.value.params.handle as string | string[] | undefined);
      const match = catalog.value;
      if (match === null) {
        route.productHandle = activeRoute.value.path.startsWith('/products/') ? handle : null;
        route.collectionHandle = activeRoute.value.path.startsWith('/collections/') ? handle : null;
        // A **category** has no path-prefix fallback, deliberately: unlike a product or a
        // collection its route is addressed by a whole canonical path, and only the resolution that
        // walked the tree knows which prefix of the URL was the category and whether it was
        // canonical at all. A path this theme serves without a category template behind it is
        // therefore not a category page.
        route.categorySlug = null;
        route.categoryPath = null;
      } else {
        route.productHandle = match.kind === 'product' ? match.slug : null;
        route.collectionHandle = match.kind === 'collection' ? match.slug : null;
        route.categorySlug = match.kind === 'category' ? match.slug : null;
        route.categoryPath = match.kind === 'category' ? (match.path ?? null) : null;
      }
      route.orderToken = firstOf(activeRoute.value.query.token as string | string[] | undefined);
      route.query = firstOf(activeRoute.value.query.q as string | string[] | undefined);
      const page = Number(firstOf(activeRoute.value.query.page as string | string[] | undefined));
      route.page = Number.isFinite(page) && page > 0 ? page : 1;
      route.sort = firstOf(activeRoute.value.query.sort as string | string[] | undefined);
      route.columns = firstOf(activeRoute.value.query.columns as string | string[] | undefined);

      const filters: Record<string, string[]> = {};
      for (const [key, value] of Object.entries(activeRoute.value.query)) {
        if (RESERVED_QUERY_KEYS.has(key) || value === null || value === undefined) continue;
        filters[key] = Array.isArray(value) ? (value as string[]) : [value as string];
      }
      route.filters = filters;
    });

    const publicConfig = useRuntimeConfig().public as unknown as {
      eldra?: {
        gatewayUrl?: string;
        orgId?: string;
        siteId?: string;
        commerce?: unknown;
        currencyPages?: unknown;
        retry?: EldraRetryOptions | null;
        forms?: Record<string, EldraFormDefinition> | '';
        contractVersion?: string | null;
      };
      formsEndpoint?: string;
    };

    // Build-wide reads (the category tree) are shared across the routes of a prerender (WS-406).
    const shared = createSharedRead(publicConfig.eldra);
    // The site's own `/_eldra/api` in a browser on a site Eldra's router serves, so a signed-in
    // shopper's session cookie goes with every call; the gateway itself in the build
    // (`@eldrajs/theme-nuxt`'s `useEldraApiBase`, auto-imported).
    const api = useEldraApiBase();
    const client = createEldraClient({
      apiBaseUrl: api.apiBase || undefined,
      orgId: publicConfig.eldra?.orgId || undefined,
      // The website this build is for (`ELDRA_SITE_ID`): forms are one site's, and an organisation
      // with several sites refuses a form read that names none.
      siteId: publicConfig.eldra?.siteId || undefined,
      // The theme's own retry policy, set once in `nuxt.config.ts`'s `eldra`
      // block and carried here in the runtime config: a prerender of this site
      // reads the catalogue through this client and the pages through
      // @eldrajs/theme-nuxt's, and a rate limit that only one of them waits
      // out still fails the build.
      retry: publicConfig.eldra?.retry ?? undefined,
      // The read-only build token (`ELDRA_BUILD_TOKEN`), from the build environment and only during a prerender (`undefined` in
      // the browser): it gives the build its own rate-limit budget at the gateway.
      buildToken: useEldraBuildToken(),
    });

    let source: StorefrontSource | null = null;

    // The blocks' results are created while the app hydrates; the app is mounted once they all
    // are. `nextTick` after that gives every result registered in the same render a seat in the
    // one batch — the point of collecting them at all.
    let mounted = false;
    const afterMount: Array<() => void> = [];
    nuxtApp.hook('app:mounted', () => {
      mounted = true;
      for (const run of afterMount.splice(0)) run();
    });

    const refresher = createVolatileRefresher(
      (ids: string[]): Promise<VolatileSnapshot[]> =>
        source === null ? Promise.resolve([]) : source.catalog.volatileByIds(ids),
      (run) => {
        const schedule = (): void => void nextTick(run);
        if (mounted) schedule();
        else afterMount.push(schedule);
      }
    );

    const commerce = toStorefrontCommerce(publicConfig.eldra?.commerce);

    /**
     * **Live values** (WS-1528, `app/storefront/live.ts`): when the site's router swapped current
     * prices and stock into the document it served, it says so with `window.__ELDRA_DATA__`, and
     * then, for this whole page load:
     *
     *   * every prerendered result is painted with the live **money** *before* hydration
     *     (`prerender` below), so hydration renders the amounts the router wrote rather than
     *     reverting them; the live **state** (`available`, `stock`) the router only marked with
     *     `data-eldra-state`, so hydration renders it as built and the result takes it right after
     *     (WS-1725) — the sold-out card replaces the in-stock one as an update, not a mismatch;
     *   * no result joins the volatile refresh or shows `revalidating` — the values are current;
     *   * a client navigation asks `/_eldra/live/<path>` for the destination, started in
     *     `router.beforeEach` so it runs beside Nuxt's own `_payload.json` read (whose guard is a
     *     `beforeResolve` that awaits it), and the page's results take the answer when it lands. A
     *     404, a 503 or a failure hands that page's results to the volatile refresh, which is what
     *     a navigation did before live values;
     *   * a tab restored from the back/forward cache, or visible again after five minutes hidden,
     *     asks once more for the page it shows. No interval.
     *
     * Without `__ELDRA_DATA__` (the router's live values switched off, a dev server, a preview)
     * nothing of this runs and no `/_eldra/live` request is made: today's refresh after mount.
     */
    // Live state waits for the end of hydration (WS-1725, `live.ts`): Nuxt clears `isHydrating` and
    // calls `app:suspense:resolve` once the root `<Suspense>` has resolved, lazily imported blocks
    // included; a tick later the hydrated DOM is Vue's to patch.
    const afterHydration: Array<() => void> = [];
    if (import.meta.client) {
      nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
        void nextTick(() => {
          for (const run of afterHydration.splice(0)) run();
        });
      });
    }
    const live = createLiveValues({
      inline: import.meta.client ? readInlineLiveData(window) : null,
      base: commerce?.currency,
      fetch: (path, signal, currency) =>
        fetchLiveData(path, { signal, currency: currency ?? source?.currency.active.value }),
      currentPath: () => activeRoute.value.path,
      fallback: (entry) => refresher.register(entry),
      hydrating: () => nuxtApp.isHydrating === true,
      afterHydration: (run) => {
        if (nuxtApp.isHydrating) afterHydration.push(run);
        else void nextTick(run);
      },
    });
    if (import.meta.client && live.enabled) {
      // The destination's values, asked for beside its `_payload.json`.
      let arriving: Promise<void> | null = null;
      router.beforeEach((to, from) => {
        if (!nuxtApp.isHydrating && to.path !== from.path) arriving = live.navigate(to.path);
      });
      // In another currency than the build's, the page waits for them as it waits for its payload
      // (WS-2057): its results are created over the build's answers in the store currency and fit
      // them to the visitor's only from the live values (`builtInCurrencyAnswer`), so without them
      // every list and card would read again, skeleton and all. In the store currency the payload is
      // already the page, and nothing waits. Registered after Nuxt's payload guard, so the two
      // reads overlap and only a slower live answer adds time, at most NAVIGATION_LIVE_WAIT_MS.
      router.beforeResolve(async () => {
        const waiting = arriving;
        arriving = null;
        const active = source?.currency.active.value;
        if (waiting === null || active === undefined || active === commerce?.currency) return;
        await waitAtMost(waiting, NAVIGATION_LIVE_WAIT_MS);
      });
      watchStaleTab(window, document, () => void live.refresh());
    }

    /**
     * Nuxt's own keyed async data, narrowed to the shape `app/storefront/prerender.ts` works
     * against — which is also where the two options that matter, and why, are written down. The
     * cast is the one thing that needs saying here: `useAsyncData` re-describes its data as
     * `PickFrom<T, KeysOf<T>>` for its `pick` option, which tells this caller nothing it does not
     * already know — the value is whatever the load returned.
     */
    function keyedAsyncData<T>(
      key: string,
      load: () => Promise<T | null>,
      options: KeyedAsyncDataOptions
    ): KeyedAsyncData<T> {
      const handle = useAsyncData<T | null>(key, load, options);
      return {
        data: handle.data as unknown as { value: T | null | undefined },
        error: handle.error,
        status: handle.status,
        execute: () => handle.execute(),
        settled: handle,
      };
    }

    const runtime: StorefrontRuntime = {
      prerender<T>(
        key: string,
        load: () => Promise<T | null>
      ): StorefrontPrerenderHandle<T> | null {
        // `useAsyncData` outside a component's `setup()` has no server-prefetch to register on.
        if (getCurrentInstance() === null) return null;
        // After hydration, only when the build actually answered this key. Nuxt's payload plugin
        // loads the destination's `_payload.json` in `router.beforeResolve` and writes every key in
        // it into `nuxtApp.static.data` before the page component exists
        // (`nuxt/dist/app/plugins/payload.client.js`), so on a navigation to a **prerendered**
        // route the answer this result wants is already in memory — reading it back is what makes
        // a client navigation land on real prices instead of a skeleton, and what leaves the page
        // with the same one batched volatile refresh a hard load makes.
        //
        // A key that is not there is a route the build does not have (a preview, a dev server) or
        // a result the build could not know about (a search as the shopper types): it loads live,
        // exactly as it always did, and stays out of the volatile refresh because it has just read
        // the live values itself (`app/storefront/gateway.ts`'s `ranUnderPrerender`).
        if (import.meta.client && !nuxtApp.isHydrating && !(key in nuxtApp.static.data))
          return null;
        const handle = prerenderThroughAsyncData<T>(keyedAsyncData, key, load);
        // The router's live values over the build's, before the first client render (the money
        // only while hydrating; `live.overlay`).
        return live.enabled ? mapPrerenderHandle(handle, (data) => live.overlay(data)) : handle;
      },
      // The build's answer under `baseKey` (the page payload, or a navigation's `_payload.json`),
      // read directly: after hydration `useAsyncData` no longer looks in the page payload. Only
      // when the router answered this page in `currency` and its values cover the whole answer,
      // so the result has nothing to read (WS-1588).
      // While hydrating a page the site's router wrote in `currency` (WS-1943), the build's answer as
      // served, whatever the live values cover; the result fits or reads it once hydrated.
      builtInLiveCurrency<T>(
        baseKey: string,
        currency: string
      ): { data: T | null; hydrating?: boolean } | null {
        if (!import.meta.client) return null;
        return builtInCurrencyAnswer<T>(
          [nuxtApp.payload.data, nuxtApp.static.data],
          baseKey,
          currency,
          live,
          nuxtApp.isHydrating === true
        );
      },
      afterHydration: import.meta.client
        ? (run) => {
            if (nuxtApp.isHydrating) afterHydration.push(run);
            else void nextTick(run);
          }
        : undefined,
      // A currency switch takes the page's values in the new currency from the router, once, before
      // any result reads the catalogue (WS-1588). `undefined` is the store's own currency.
      currencySwitch: (currency: string | undefined): Promise<void> | null => {
        const code = currency ?? commerce?.currency;
        return import.meta.client && live.enabled && code !== undefined
          ? live.switchTo(code)
          : null;
      },
      // Only the browser refreshes: on the server the read that just ran *is* the live value. With
      // live values in use the result takes those instead (`live.register` falls back to the
      // refresh when a page has none).
      register: import.meta.client ? (entry) => live.register(entry) : undefined,
      // A draft preview session's veil waits for the loads a draft's render starts
      // (`@eldrajs/theme-nuxt`'s `holdPreviewSession`, a no-op outside a covered session).
      hold: import.meta.client ? (load) => holdPreviewSession(load) : undefined,
    };

    source = createGatewayStorefront(client, {
      route,
      // Build-wide reads (the category tree) are made once per prerender, not once per route.
      shared,
      // What the store sells in, as the platform published it — the module read it once during the
      // build (`@eldrajs/theme-nuxt`), so a prerendered page already has it. `app/plugins/
      // eldra-ui-messages.ts` provides the currency half to `@eldrajs/ui`; this puts the whole
      // record on `useStorefront()` for the blocks that need the tax-inclusive flag.
      commerce,
      // Currency pages (`@eldrajs/theme-nuxt`): a page built in a currency starts in it, and a
      // choice of a currency the site has a copy in loads that copy. A page the site's router wrote
      // in the visitor's currency (one prerender per page, WS-1943) starts in that one, and a choice
      // moves it in place. No copies and no router: as before.
      currencyPages: {
        pageCurrency: useEldraPageCurrency(),
        copies: currencyCopies(publicConfig.eldra?.currencyPages),
        reload: import.meta.client ? () => window.location.reload() : undefined,
        serveIn: import.meta.client ? (code) => writeCurrencyCookie(code) : undefined,
        // The cookie the router served this page by: a cart moved elsewhere (checkout) writes it again.
        servedIn: import.meta.client ? () => readCurrencyCookie() : undefined,
      },
      // The page's own content locale, read fresh on every call so it follows a language switch.
      // Every catalog, search and order read carries it, and it is part of each result's cache key
      // — see `withContentLocale` in `app/storefront/gateway.ts`. Search is the exception to the
      // `undefined` rule below: see `searchLocale`.
      //
      // `undefined` for the locale served at `/`, which is the same rule `@eldrajs/theme-nuxt`
      // applies to its own CMS reads (`localeForPath`): that locale's content *is* what the gateway
      // answers without a `locale`, so sending it would change every request every existing site
      // makes without changing one answer — and would change every prerendered payload's keys with
      // it. So a single-locale store, and the default half of a multi-locale one, send exactly what
      // they sent before locales existed.
      locale: () =>
        activeLocale.active === null || activeLocale.active === activeLocale.defaultLocale
          ? undefined
          : activeLocale.active,
      // Search always names its language, the default included: `GET /api/search/v1` without a
      // `locale` searches EVERY language (it is not "the default one", as catalog reads are), so
      // `locale` above being `undefined` would show the default-language shopper every translation.
      searchLocale: () => activeLocale.active ?? activeLocale.defaultLocale ?? undefined,
      formsEndpoint: publicConfig.formsEndpoint,
      // The form definitions the build baked (`@eldrajs/theme-nuxt`'s `forms` read); a form the
      // build could not read, or the merchant made after it, is fetched when the page opens.
      formDefinitions:
        typeof publicConfig.eldra?.forms === 'object' ? publicConfig.eldra.forms : undefined,
      // The default locale included: a submission always says which language it was written in,
      // where `locale` above is `undefined` for it so catalogue reads keep their old keys.
      formLocale: () => activeLocale.active ?? activeLocale.defaultLocale ?? undefined,
      // From 6.60.0 the cart itself says that a paid order left lines in it.
      contractVersion: publicConfig.eldra?.contractVersion,
      // The hosted checkout opens in the language of the page the shopper leaves.
      checkoutLocale: () => activeLocale.active ?? activeLocale.defaultLocale ?? undefined,
      // My account: sign-in exists only on a deployed site the router serves (`api.accounts`).
      account: { available: api.accounts },
      runtime,
    });

    // After mount, so the hydrated page is the prerendered one; only then may the visitor's currency differ.
    if (import.meta.client) {
      const currency = source.currency;
      const start = (): void => void currency.start(() => fetchVisitorCountry());
      if (mounted) start();
      else afterMount.push(start);
    }

    // Who is signed in, once per page load after mount, where this site signs anyone in: the cart
    // and the wishlist follow the session (`app/storefront/accountSync.ts`), and a shopper who has
    // just come back from signing in may land on a page with no account block to read it.
    if (import.meta.client && api.accounts) {
      const account = source.account;
      const read = (): void => void account.loadSession();
      if (mounted) read();
      else afterMount.push(read);
    }

    // Commerce events (`app/storefront/analytics.ts`) go through the tracker `@eldrajs/theme-nuxt`
    // loads on a deployed site; everywhere else (dev, preview, no organisation, opted out)
    // `enabled` is false and the source is provided untouched. The unwrapped `source` stays the one
    // the refresher above reads.
    const analytics = useEldraAnalytics();
    nuxtApp.vueApp.provide(
      STOREFRONT_KEY,
      analytics.enabled ? withAnalytics(source, analytics.track) : source
    );
  },
});

/** The currencies `@eldrajs/theme-nuxt` built page copies in (`runtimeConfig.public.eldra.currencyPages`). */
function currencyCopies(value: unknown): string[] {
  const list = (value as { currencies?: unknown } | null | undefined)?.currencies;
  return Array.isArray(list)
    ? list.filter((code): code is string => typeof code === 'string' && /^[A-Z]{3}$/.test(code))
    : [];
}
