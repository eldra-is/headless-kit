# @eldrajs/theme-nuxt

Nuxt module for Eldra themes: wires `@eldrajs/vite-plugin-theme`, the gateway client, draft
overlays and the Studio preview bridge into a Nuxt 4 site. It prerenders every published page and
dynamic route from the CMS, writes the generated `.eldra/manifest.json` and the CSP
`frame-ancestors` header the Studio preview bridge needs, and exposes `useEldraPage` for resolving
the current route's page/template/entry.

```bash
pnpm add @eldrajs/theme-nuxt
```

## Usage

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@eldrajs/theme-nuxt'],
  eldra: {
    gatewayUrl: process.env.ELDRA_GATEWAY_URL,
    orgId: process.env.ELDRA_ORG_ID,
    siteId: process.env.ELDRA_SITE_ID, // the default; only an organisation with several sites needs it
    studioOrigins: ['https://acme.eldracms.com'],
  },
});
```

Environment: `ELDRA_GATEWAY_URL` and `ELDRA_ORG_ID` are required for a real build. `ELDRA_SITE_ID`
(`eldra.siteId`) names the website the build is for; an organisation with several sites refuses
the page, route-template and site-settings reads without it (`400 CMS_SITE_REQUIRED` /
`SITE_REQUIRED`), so Eldra's builds always set it. It is sent as `siteId` on those reads and on the
product, search and entry-list reads, which leave out what another website alone shows, at build time and from the browser (`runtimeConfig.public.eldra.siteId`). Point
`ELDRA_GATEWAY_URL` at the **edge API host**: the edge recognises the build token
(`X-Eldra-Build-Token`, its own rate bucket), so the build's reads and the visitor's browser both
go through the same host.

During a prerender the page list, route-template list and category list are read once per build
(and locale), not once per route (`@eldrajs/theme-nuxt/prerender`); request-time rendering never
shares reads. One process is one build: the shared reads live for the length of one `nuxi generate`
and are cleared when a prerender starts. The build logs one line with the counts
(`[eldra] prerender shared reads: N made, M avoided`).

Below that, every identical public gateway read is made once per build (`./runtime/prerenderReadCache.ts`,
a Nitro plugin that puts a cache in front of `fetch` under `import.meta.prerender` only): the route
template, the navigation's lists, a product read by its page in every locale and currency copy. A
read is kept only when it is a `GET` (or the stock read, a `POST` keyed by its body) under
`gatewayUrl` whose headers are all public (`X-Org-Id`, `Accept`, `Accept-Language`, the build
token, which is never part of the key); a preview, cart or order token, a cookie or
`Authorization` sends it to the network as before. Only answers are kept (a `2xx` or a `404`); a
`429`, a `5xx` or a failed connection is asked again. Request-time rendering, `nuxi dev` and the
browser never see it. The build logs `[eldra] prerender read cache: N gateway reads, M answered
from the build's cache`. On the Northwind demo (928 routes) it takes a build from about 4,800 reads
to about 500, below the edge's per-client limit, whose `429`s (with a `Retry-After` of up to a
minute) were what stalled whole batches of routes for 45 s and more.

```vue
<script setup lang="ts">
import { EldraLayout } from '@eldrajs/theme-vue';
const { page, layout, blocks } = useEldraPage();
</script>
<template>
  <main>
    <EldraLayout v-if="page && layout" :layout="layout" :blocks="blocks" />
  </main>
</template>
```

## `eldraRouteKey` — required on your `<NuxtPage>`

Give your `app.vue` the route key this module auto-imports:

```vue
<!-- app/app.vue -->
<template>
  <NuxtPage :page-key="eldraRouteKey" />
</template>
```

This is not cosmetic on a **generated** site. `nuxi generate` writes each route as
`<route>/index.html`, and static hosts disagree about which URL that file lives at — some serve
`/products/ash-glaze-mug`, others answer it with a redirect to `/products/ash-glaze-mug/`. When the
URL the visitor lands on differs from the path the page was prerendered at, Nuxt re-navigates
between the two while the page hydrates; a catch-all page's default route key interpolates the
splat parameter, so those two spellings key differently and Vue destroys and re-creates the page —
and every block on it. Each block's `setup` then runs twice, so every read a commerce block makes
goes out twice. Only one of the two instances ever mounts, so nothing in the DOM gives it away.

`eldraRouteKey(route)` keys by the canonical path — the same identity `useEldraPage()` resolves
content under — so the move is a no-op. Themes scaffolded before this was added should add the
binding.

The module also takes that trailing slash off the address again before Nuxt's router reads it
(`history.replaceState`, no navigation), when it is the only difference from the path the page was
prerendered at: otherwise the catch-all page has other route params in the browser than at build
(`['about', '']` against `['about']`), a link to the page itself is exact-active on the server and
not in the browser, and the page fails to hydrate cleanly. The address is then the one every link on
the site points at, and the browser's canonical URL and breadcrumb data match the prerendered ones.

## Route resolution on a generated site

On a **static build in a browser**, `useEldraPage()` resolves routes from the build, not from the
gateway. `nuxi generate` ships the list of paths it prerendered (Nuxt's app manifest,
`/_nuxt/builds/meta/<buildId>.json`), and that list answers both questions the resolver used to ask
the gateway:

- **The path is in the build.** Its page, template and entry are in the `_payload.json` Nuxt's own
  payload plugin loads in `router.beforeResolve`, before the page component exists — so a client
  navigation between two prerendered routes renders the destination in the same tick, with `pending`
  never true and no gateway read at all.
- **The path is not in the build.** It does not exist: `useEldraPage()` returns the empty route
  (`page === null && template === null`) straight away, so the theme draws its not-found shell
  without the five reads it used to take to conclude the same thing. A route published since the
  build is not in the artifact either — publishing triggers a rebuild, which is what makes the build
  the authority.

Three situations keep the old dynamic resolution, and are the reason the manifest is consulted
rather than assumed:

- **Studio preview.** Inside an allowed `studioOrigins` frame the route may be a draft, an
  unpublished page or a path no build has ever contained, so every resolution is live — from the
  first render, before the bridge has even said hello.
- **`nuxi dev`.** The dev server ships a manifest that prerendered nothing.
- **An SSR deployment** (`nuxt build` plus a Node server), for the same reason: nothing is in the
  build, so an empty prerendered list means "this build prerendered nothing", never "this route does
  not exist".

### A resolution that **failed** is not a route that is missing

The empty route above is an answer: there is no such page. A read the gateway could not answer is
not, and `useEldraPage()` keeps the two apart — a failed resolution carries `error` on the resolution
itself (`ResolvedEldraRoute.error`), so `error` is non-null while `page`/`template` are null and a
theme can draw its error branch instead of its not-found shell. The error lives on the resolution
rather than inside the composable because `useAsyncData` keeps **one** entry per route key and runs
only the first caller's handler: a theme that calls `useEldraPage()` twice on a page (a plugin for
the catalog route beside the page component) would otherwise see the failure in one call and an
ordinary empty route in the other.

**On the server such a route is answered `500`.** Nitro's prerenderer marks a non-200 route failed
before it writes anything, so a page the gateway could not be asked about is absent from the
artifact and named in the prerender log, instead of being written as the theme's not-found shell
under a path a visitor can reach. Pair it with `nitro.prerender.failOnError` if a build must not ship
without every page — the status alone turns a wrong page into a missing one, and that flag turns a
missing one into a failed build. Note the real exposure is about twice the route count: with
`crawlLinks: false` Nitro still prerenders each page's own `_payload.json`, which resolves the route
again.

A build with **no `ELDRA_GATEWAY_URL` / `ELDRA_ORG_ID`** is exempt from both: there every read fails
by definition, so such a route resolves to the plain empty route with no `error` and the theme
renders its static shell, which is the whole point of a scaffold build.

This is also why `eldraRouteKey` above is required rather than advisory: one page component per
canonical route is what lets the composable resolve the route its page is being created for. Nuxt
hands a page its own route through an injection private to Nuxt's app module, which a composable
shipped in a package cannot reach; `useEldraPage()` therefore reads the router's committed route and
pins it for the page's lifetime.

## When the gateway rate-limits the build

The gateway limits a client to a number of requests per minute. A `generate` of a real site is
thousands of reads from one address — every page, every route template, every catalog document,
times the site's locales, and roughly twice over because each page's `_payload.json` resolves its
route again — so a large build meets that limit routinely. The gateway's answer is `429`; with
`failOnError` set, one of them used to end the build.

**Nothing has to be configured for this.** Every gateway read — this module's own prerender reads,
the theme's reads at request time, and the platform read behind `commerce`/`locales` — retries an
idempotent request that answered `429` or `503` (and a dropped connection), honouring `Retry-After`
and otherwise backing off exponentially with jitter, five attempts including the first. A rate limit
is waited out rather than fought.

The knob exists for a gateway with an unusually narrow limit, or for a build that should fail fast:

```ts
// nuxt.config.ts
eldra: {
  // The defaults. `attempts` counts the first request; `{ attempts: 0 }` turns retrying off.
  retry: { attempts: 5, baseDelayMs: 250, maxDelayMs: 5000 },
}
```

It is carried in the public runtime config, so a storefront that builds its own `@eldrajs/sdk`
client for commerce reads can hand it the same policy (`useRuntimeConfig().public.eldra.retry`) —
the starter does.

Two Nitro knobs sit beside it, and neither is this module's to set: `nitro.prerender.concurrency`
(**1** by default, which is already the gentlest setting — there is nothing to lower unless you have
raised it) and `nitro.prerender.retry`/`retryDelay` (3 × 500 ms by default), which re-render a route
whose response was one of ofetch's retryable statuses — 408, 409, 425, 429, 500, 502, 503, 504, and
so the 500 this module answers a failed resolution with, but not a 404.

**The new failure mode is a build that crawls, not one that fails.** A `Retry-After` is honoured up
to a minute, and `maxDelayMs` caps the _computed_ backoff rather than a wait the gateway asked for,
so four waits on a limit that keeps asking for a minute is about four minutes on **one** read —
times Nitro's own re-renders, at `concurrency: 1`, with no output and no error meanwhile. That is
the intent (a build that waits beats a build that fails), but it is the one thing nobody can
diagnose from the outside, so `retry: { attempts: 0 }` is the fail-fast lever: one request, and the
`429` surfaces the way it used to.

**The same policy governs reads a shopper triggers**, not only a build: the runtime plugin's client
serves SSR, a client-side route change and the Studio preview. A visitor who meets the rate limit on
a client-side navigation therefore waits — up to a minute on one `Retry-After` — where before they
were shown an error, which for a transient limit is the better of the two. A site that would rather
fail fast in the browser than wait can set a smaller `attempts`; the prerender reads use the same
value, so it is one trade-off, not two.

## Catalog-backed route templates

A route template whose `schemaApiId` is `catalog:product`, `catalog:collection` or
`catalog:category` is backed by the store's catalog rather than a CMS schema: the module prerenders
one route per active product, collection or category, and `useEldraPage()` resolves the object from
the path.

```vue
<script setup lang="ts">
const { template, entry, catalog, layout, blocks } = useEldraPage();
// catalog is { kind: 'product' | 'collection' | 'category', slug, path? } here, and null on every
// other route. `path` is set for a category and for nothing else.
// entry.data carries the binding paths a catalog template addresses —
// product: slug, title, description, status, categoryId, tags, variants[], images[]
// collection: slug, title, description, productCount, image
// category: slug, title, path, ancestors[], children[] (+ description as plain text, and
//           productCount, when the catalog read carries them)
</script>
```

A slug the catalog does not know resolves to the empty route, so the theme renders its not-found
shell. During generation a slug that cannot become a route is skipped with a warning naming it and
the build continues.

### Categories are nested, and canonical only

A category route's pattern ends in a **catch-all** parameter — `/categories/:path*` — and its
`slugField` is `path`. The parameter matches one or more segments and carries them joined with `/`:
a category's canonical path is the slugs of its ancestors, root first, then its own
(`/categories/billinn/bilstolar`).

There is no read that takes a path, so the whole category list is read once per request and the
path's segments are walked down the tree by slug. **Only the canonical path resolves** — a leaf on
its own, a wrong parent and a trailing extra segment are each the not-found shell rather than a
redirect — and the prerender pass generates exactly those canonical paths, one per category, times
the site's locales. A category the list cannot place (no slug, or a parent the list does not hold)
has no route at all, and neither has the subtree under it.

A `link` field pointing at a category resolves through the same path: `collectLinkTargets` reads the
tree whole for that reason, and a target it cannot place renders as plain text rather than as a link
to a path the site answers with its not-found shell.

`studioOrigins` must be explicit — this module never supplies a broad fallback origin for the
preview bridge. See [examples/starter-nuxt](../../examples/starter-nuxt) for a full theme and
[docs/theme-reference.md](../../docs/theme-reference.md) for the integration guide.

## What the store sells in

The module reads the organisation's commerce settings once, during the build, and puts them on the
runtime config beside the gateway URL and the org id. `StoreCommerce` is exported for exactly this,
so the key's shape is not re-declared per theme. Beside `currency` (the store's own) it may carry
`currencies` (what the storefront offers, the default first, when more than one) and
`defaultCurrency` (what pages are built in, when it is not `currency`: the store turned its own off):

```ts
import type { StoreCommerce } from '@eldrajs/theme-nuxt/commerce';

const raw = (useRuntimeConfig().public.eldra as { commerce: StoreCommerce | null | '' }).commerce;
const commerce: StoreCommerce | null = typeof raw === 'object' ? raw : null;
```

`commerce` is `null` when the store has not configured commerce, when the site is built without
gateway credentials, or when the read failed — the build prints one warning (naming the cause when
there was one) and finishes, because a currency nobody can fetch should cost a symbol, not a deploy.
A theme that formats prices should treat that as "render a plain number", never as a currency to
guess at; the starter does exactly that in `app/storefront/money.ts`.

One detail of Nuxt's own serialisation matters when you read the key: a `null` public runtime-config
value reaches the page as an **empty string**, so on a store that published nothing `commerce` is
`''` rather than `null` (the module's `locale` does the same). Treat anything that is not an object
as "no currency" — not as a malformed record — and only complain about a record that is present but
incomplete.

The module supplies no override of its own, on purpose: the platform publishes the currency the
catalogue's prices are actually in, so a theme-side setting could only ever relabel real amounts.
(Nuxt's own public-runtime-config environment overriding — `NUXT_PUBLIC_ELDRA_COMMERCE_CURRENCY` and
its siblings — still applies wherever Nuxt reads runtime config at request time, as it does to every
other public key. On a prerendered site there is nothing for it to override: the value is baked into
each page's payload at build.) It is read at build rather than in the browser because every price on
a prerendered page is formatted against it.

## The theme options, for tools (`eldra:theme-options`)

`setup()` calls one Nuxt hook, once, with the options it hands `@eldrajs/vite-plugin-theme`'s
plugin — everything `.eldra/manifest.json` is made from (routes, `customPages`, `templates`,
`templateRoles`, `formSeeds`, `breakpoints`, capabilities, `framework: 'nuxt'`, the theme root):

```ts
nuxt.hook('eldra:theme-options', (options) => {
  // Readonly<EldraThemeOptions>; scan it with scanThemeOptions(options, options.themeDir)
});
```

Register it before the modules run (`loadNuxt({ ready: false })`, then `nuxt.ready()`). It is
typed on `NuxtHooks`. Treat the object as read-only: the plugin closes over it. `resolveMessages`
and `resolveTokens` are set on it later in `setup()`, once the platform reads settle; they shape
only `virtual:eldra/messages` and `virtual:eldra/tokens.css`, never the manifest, so a tool that
reads the hook needs neither.

`eldra-theme manifest` is that tool: it loads the theme with `eldra: { manifestOnly: true }` (an
option for it, not for a theme), which keeps `setup()` from making its build-time platform reads
(commerce, locales, region, store amounts, messages, design tokens, icons, SEO, site profile, crawl,
forms, redirects). None of them shapes the manifest, and with credentials in the environment they
would otherwise go to the gateway.

## Live ids per prerendered page

Every price and stock value a page renders can carry a live value marker (`data-eldra-live`, the
grammar in `@eldrajs/sdk`'s README, "Live value markers"; `@eldrajs/ui`'s `Price`, `StockBadge` and
`ProductCard` write them when given the record's id). So that a router rewriting a page at serve time
knows which records' current values to read, the build scans each prerendered HTML page for
markers (Nitro's `prerender:generate`) and writes one file into the static output,
`.eldra/live-ids.json`:

```json
{
  "version": 1,
  "routes": {
    "/products/oat": { "product": ["3fa8…"], "variant": ["9c1e…"] },
    "/en-US/products/oat": { "product": ["3fa8…"], "variant": ["9c1e…"] }
  }
}
```

The keys are the paths Nitro prerendered (each locale prefix its own), the ids sorted and once
each; a page that marks nothing is left out, and a build that marks nothing writes `"routes": {}`.
The manifest declares the runtime's capabilities, `{ draftPreview: 1, liveValues: 1 }`, so
Studio knows the deployment swaps live values at the edge and offers it draft preview (see
`docs/theme-reference.md`, draft preview). Core accepts both from site-service v3.21.0.

## Currency pages

A store that offers more than one currency (`commerce.currencies`) gets every page prerendered once
more per other currency, under a hidden prefix: `/_c/EUR/products/oat/` beside `/products/oat/`,
HTML and `_payload.json` alike, every locale and every `customPages` path included. The site's router
(site-deploy-worker, "Currency pages") serves the copy that matches the visitor's `eldra_currency`
cookie at the visitor's own address, so a visitor in euros gets a page **built** in euros: its prices,
its price order and its sentences. The address never changes, and the copies are in no sitemap.

- **The default.** Unprefixed pages are built in `commerce.defaultCurrency`, else `commerce.currency`.
- **In the app.** A copy renders the visitor's path; only its currency differs.
  `useEldraPageCurrency()` (auto-imported) returns the currency the page was built in, or `null` for a
  default page. A storefront starts its currency there, so the first render and the hydration agree
  (the starter's `createCurrencyStore` does). The public runtime config carries the plan at
  `eldra.currencyPages` (`{ defaultCurrency, currencies }`, or `null`), so a picker knows which
  currencies have copies and can load the page again after a choice.
- **The manifest.** The build writes `.eldra/currency-pages.json`, which is how the router knows a
  deployment has copies:

  ```json
  { "version": 1, "defaultCurrency": "ISK", "currencies": ["EUR"], "prefix": "/_c/" }
  ```

- **The budget.** HTML and payload, once per currency, must stay within 18,000 page files (the
  deploy limit is 20,000). A build that would go over writes no copies, prints one warning, and is
  served as one prerender for every currency (below).
- **Live ids** are read from the default pages only: a copy marks the same records.
- **Off.** `eldra: { currencyPages: false }` builds no copies.

### One prerender for every currency

`eldra: { currencyPages: 'router' }` (or `ELDRA_CURRENCY_PAGES=router`; the option wins, and the
variable also takes `copies` and `off`) builds every page **once**, in the default currency, and
leaves it to the site's router to write it in the visitor's (site-deploy-worker, "Currency pages",
WS-1943). Copies stay the default for now. Use it only on a host whose router knows `"copies": false`
(site-deploy-worker with WS-1943): an older router treats the manifest as absent and serves every
visitor the default-currency page, with only the marked prices swapped. The manifest says there are none:

```json
{ "version": 1, "defaultCurrency": "ISK", "currencies": ["EUR"], "prefix": "/_c/", "copies": false }
```

- **What the router writes.** Prices from its live values in the visitor's currency, and every other
  value the page marks as depending on the currency (`@eldrajs/sdk`'s README, "A page served in another
  currency than it was built in"): sale parts, a saving, a sale's percentage off, parts shown only
  when a product is (or is not) sold in the currency, per-currency texts (a currency picker's value,
  a rich-text price), and the page's price sentences, in its text and in `alt`, `title`,
  `aria-label` and `placeholder` attributes. Theme code that prints anything else in the page's
  currency should mark it the same way.
- **In the app.** The router sets `window.__ELDRA_CURRENCY__`, and in the browser
  `useEldraPageCurrency()` answers it (when the store sells in it) before the app renders, so a
  storefront that starts its currency there hydrates in the visitor's currency. The runtime config's
  `currencyPages` is `null`: there are no copies to load.
- **Over the budget.** A copies build that would write more than 18,000 page files writes this
  manifest instead, and is served the same way.
- **Edge cases.** A page the router cannot answer prices for is served as built, in the default
  currency, and the app moves it after it loads. A `_payload.json` is the same for every visitor.

## Which locales the site serves

The module reads the organisation's configured content locales once, during the build, and puts
them on the runtime config beside `commerce`. `StoreLocales` is exported for exactly this:

```ts
import type { StoreLocales } from '@eldrajs/theme-nuxt/locales';

const raw = (useRuntimeConfig().public.eldra as { locales: StoreLocales | null | '' }).locales;
const locales: StoreLocales | null = typeof raw === 'object' ? raw : null;
```

`locales` is `{ default, supported }` with `supported` default-first, or `null` — for an
organisation that has configured none, for a site built without gateway credentials, and for a read
that failed (that last one, and only that one, prints a warning naming the cause). `null` means the
site behaves exactly as it did before locales existed: one unprefixed site, no language switcher.
The same empty-string serialisation note as `commerce` applies, which is what the `typeof` guard
above is for.

A theme rarely needs to read the key itself: the module turns it into routing (see below) and
`useEldraLocale()` is the composable that answers "which locale is this page, and what are the
others".

## Which regional format the site writes in

The module also reads the organisation's **regional format** once, during the build:
`runtimeConfig.public.eldra.region` is `{ countryCode, formatLocale, timeZone }` or `null`. It is
not the content locale: format money, numbers and dates with `formatLocale` and show a timestamp's
day in `timeZone`, and keep the page's words on the content locale. An English-language Icelandic
store then prints "4.790 kr." on its English pages.

```ts
const region = useEldraRegion(); // StoreRegion | null, from '@eldrajs/theme-nuxt/region'
const formatLocale = region?.formatLocale ?? useEldraLocale().active ?? 'en-US';
```

`null` for an organisation that publishes none, for a site built without gateway credentials, for a
record whose tag or zone `Intl` would refuse, and for a read that failed (only that last one prints a
warning). With `null`, format in the content locale, as before.

## Which look the site is in

A theme with `looks.json` is built in the look the site was given in Studio, or in the theme's default when
it was given none the theme has. `<html>` carries it as `data-eldra-look` in every document, `useEldraLook()`
(auto-imported) answers it, and the look's design tokens stand under the merchant's own. `ELDRA_LOOK`, or
`eldra.look`, names the look of a build that has no platform to ask. When the platform does not answer, the
build goes on in that look or the default, and its warning names the look. A theme without the file is built as
before. How to make one: [Two looks in one theme](../../docs/themes/looks.md).

## Locale-prefixed routing

With two or more locales the site serves the default locale at `/` and every other supported
locale under a path prefix — `/is-IS/products/ash-glaze-mug`. The first path segment selects the
locale (matched case-insensitively, canonicalised to the spelling the organisation stored) and the
rest of the path resolves exactly as it does unprefixed; every gateway read made for that page
carries that `locale`. `/<default-locale>/…` is deliberately **not** generated and resolves as an
unknown path, because the default locale lives at `/` only.

Path segments are not translated: a page is at its default-locale slug under every prefix, so
`/is-IS/about` is the Icelandic rendering of the same document `/about` serves. The prerender pass
therefore lists each content path once and writes it once per locale — pages, route templates,
catalog routes and the seeded `cart`/`wishlist`/`search` pages alike.

`eldra.locale` / `ELDRA_LOCALE` keeps the meaning it always had: an override of the **default**
locale. Naming one of the organisation's supported locales moves that locale to `/` and prefixes
the others; naming anything else (or deploying against an organisation with no locales) changes no
URL and still forwards the value on every read.

The module gives every page `<html lang>` and a `rel="alternate" hreflang` link per supported
locale (plus `x-default` for the unprefixed path) on its own — a theme adds nothing for either.

```vue
<script setup lang="ts">
// Auto-imported, like `useEldraPage`.
const { active, defaultLocale, supported, name, path, switchPath, select } = useEldraLocale();

// `path()` prefixes one same-site destination for the active locale, and is idempotent.
const cartHref = computed(() => path('/cart'));
// `switchPath()` is the same page in another language, query and fragment included;
// `select()` navigates there.
</script>
```

`name(locale)` is that locale's own name ("íslenska (Ísland)") for a switcher's option label. It is
resolved **once, on the server**, and carried in the payload: `Intl.DisplayNames` is ICU data and a
renderer and a browser need not have the same of it — Node answers "íslenska (Ísland)" for `is-IS`
where a reduced-ICU browser build answers "Icelandic (Iceland)" — so a page that let each side
compute its own labels would hydrate into a mismatch and repaint.

Links are already handled where the kit owns them: `useEldraLink()` resolves a `link` field's href
under the active locale, and a theme's router-link component should put every internal `to`
through `path()` once (the starter's `app/components/EldraRouterLink.vue` is the reference).

## Development

`src/runtime/**` is compiled by Nuxt at build/dev time, not by `tsc` — it imports `nuxt/app` and
Nuxt's virtual modules (`#imports`, `virtual:eldra/*`), which only exist inside a Nuxt build
graph. `tsconfig.json`'s `include` is narrowed to `src/index.ts` and `src/module.ts` (the module
entry, which only imports resolvable packages — and, through it, the framework-free runtime files
it shares with the composable) so `pnpm typecheck` proves the part `tsc` can
actually resolve; the runtime files that reach for Nuxt are still type-checked as part of
`nuxt-module-build build`
and by consuming Nuxt apps (see `examples/starter-nuxt`'s `nuxi typecheck`).
