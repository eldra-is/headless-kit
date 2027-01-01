# @eldrajs/theme-nuxt changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

- **A not-found page in every language (WS-2675).** A theme that prerenders `/404` has it prerendered under each other language's prefix too, and written to `<locale>/404.html`. A host that answers with the nearest `404.html`, as Cloudflare does, then answers in the language of the address. A language is left out where no page of the theme matches its `/404`, or the page that does answers with a 404 error.
- **Looks (WS-2675).** A theme with `looks.json` is built in the look the site was given in Studio, or its default: `data-eldra-look` on `<html>` in every document, the look's tokens under the merchant's own, `useEldraLook()` auto-imported. `ELDRA_LOOK` or `eldra.look` names the look of a build with no platform to ask; a build whose read of the design failed says which look the site is in. A draft preview session shows the saved look. Nothing changes for a theme without looks.
- A form with a `date` field, `helpText`, `prefill` or the new limits is baked into the site as it is, where the build used to leave the form out, and a field type the build does not know is kept as a text field (WS-2670).
- **A site without a shop builds without a shop's warnings (WS-2669).** When the organisation says its `ECOMMERCE` feature is off, the missing currency is not warned about, nor the refused read of the delivery thresholds (403 `FEATURE_DISABLED`), and `runtimeConfig.public.eldra.sellsNothing` is `true` (absent otherwise), for a theme that leaves its cart and account out (WS-2675). An organisation that does not say, and a read that fails for any other reason, still print their warning.
- **Lists of pages (WS-2665).** The module provides what `@eldrajs/theme-vue`'s `usePublishedPages` lists from. A build reads the published pages with their blocks once per language, each page's payload carries only what its own lists show, and a failed read leaves the list for the visitor's browser with one line in the build log.
- **A site without a shop builds (WS-2665).** An organisation without the catalogue feature (403 `FEATURE_DISABLED` on the catalog reads) gets no product, collection or category page and one line in the build log, where the build failed before. Any other refusal still fails it.
- A page's payload names the site's other pages and route templates by what a link needs (title, slug and parent, or the route), no longer with the layout of each, which grew with the number of pages (WS-2665).
- `nuxi dev` works again outside this workspace (WS-2594): every page answered 500 with "Cannot find module …/runtime/prerenderReadCache", because the generated Nitro plugin imported it without `.js` and a dev server loads that plugin unbundled. A theme that inlined `.nuxt/eldra` or `@eldrajs/theme-nuxt` in `nitro.externals` for this can stop.
- **The platform's web contract version (WS-2395).** The build reads `info.version` of the gateway's OpenAPI document into `runtimeConfig.public.eldra.contractVersion` (`'6.60.0'`), so a theme can tell a platform that says no from one too old to say. `null` when it could not be read, without a warning; a theme takes that for an older platform. It is as of the build: the platform is at that version or past it.
- **The listing query mark (WS-2020).** The module writes `@eldrajs/theme-core/listing-query`'s head script first in every page's `<head>`, so a prerendered page opened with a filter, price or sort in its URL is marked before it paints and a listing that knows the mark shows skeletons instead of the unfiltered list. A page without such a query is unchanged.
- **A click onto a protected page goes through the router (WS-1994).** A click is Nuxt's own navigation, so a signed-out visitor who clicked through to a page only signed-in customers may see was shown it, rendered from the public content reads; only a reload reached the router's check. The module now reads what the router answered the payload fetch Nuxt makes for every click (or the prefetch the click joins) and loads a refused page in full, so the visitor gets the sign-in (or the site's 404) as on a reload. It sends no request of its own and wraps `fetch` only to note the status of same-origin `_payload.json` responses, which it passes on untouched; a failed fetch lets the click through.
- `dataTypeSeeds` (WS-1950): the module passes a theme's data type seeds (a prescription, a pet: what the shop asks its buyers for) to `@eldrajs/vite-plugin-theme`, which validates them into the manifest; a value or a function, as `formSeeds`.
- **Pages only some visitors may see (WS-1946).** The build writes `.eldra/audiences.json`, `{ "version": 1, "routes": { "/members": { "audience": "SIGNED_IN", "customerType": "COMPANY" } } }`: every prerendered address whose page (or route template target record) has an audience other than everyone, in every locale, for the site's router to check before it serves the page or its payload. Those addresses are left out of `sitemap.xml`. A record whose audience the build cannot read is skipped with a warning rather than built.
- **One prerender for every currency (WS-1943).** `currencyPages` takes `'router'` (or `ELDRA_CURRENCY_PAGES=router`; the option wins; `copies` and `off` too): every page is built once, in the default currency, with no `/_c/` copies, and `.eldra/currency-pages.json` says so with `"copies": false`; the site's router then writes each page in the visitor's currency (site-deploy-worker, "Currency pages"). Copies stay the default for now. A copies build over the file budget is written the same way instead of being served in the default only. `useEldraPageCurrency()` is, in the browser, also the currency the router wrote a default page in (`window.__ELDRA_CURRENCY__`, when the store sells in it), so the app hydrates in it; the public runtime config's `currencyPages` names copies only and is `null` in mode `router`.
- **The build reads each public gateway URL once (WS-1935).** During a prerender a Nitro plugin answers an identical public read (a `GET` under `gatewayUrl` with only public headers, or the stock read) from an in-memory cache for the rest of the build, so every route, locale and currency copy stops re-reading the route template, the navigation and the same product. A read with a preview, cart or order token, a cookie or `Authorization`, and every `429`, `5xx` or failed read, goes to the network as before; request-time rendering and the browser are untouched. The Northwind demo goes from about 4,800 reads to about 500 per build, which keeps it under the edge's per-client rate limit: its `429`s were stalling whole batches of routes for 45 s or more while the readers waited out `Retry-After`. The build logs `[eldra] prerender read cache: N gateway reads, M answered from the build's cache`.
- The page builder draws drafts again on a site built with `sameOriginApi` on. Its reads carry `X-Preview-Token`, which the site's `/_eldra/api` never forwards, so the canvas stayed blank; reads with a preview token now go to the gateway directly (WS-1931).
- **The same-origin API on router-served sites (WS-1903).** New option `sameOriginApi`, **off by default**: on, a browser calls the gateway through the site's own `/_eldra/api`, so the shopper's session cookie (`__Host-eldra_session`, HttpOnly) rides along and account reads are signed in; prerendering and a loopback host keep the gateway URL. Turn it on (the option, or `ELDRA_SAME_ORIGIN_API=on`; the option wins) once your platform serves `/_eldra/api`, i.e. the site router and Core sessions are live; a later release flips the default. Nothing changes for a site that leaves it off. New auto-import `useEldraApiBase()`, `{ apiBase, sameOrigin, accounts }`, which the Studio preview client uses as well.
- `useEldraPage().reusableComponentProjection` is typed `ReusableComponentProjection | undefined` (was `unknown`), what `EldraLayout` takes, so a theme's page passes it without a type error under newer vue-tsc (WS-1731). The expansion still checks it.
- A prerendered page hydrates at the path it was rendered for: when the host has added a trailing slash to the address (`/about` answered at `/about/`), it is taken off again (`history.replaceState`) before Nuxt's router reads it. The catch-all page had other route params in the browser than on the server, so a link to the page itself kept `router-link-exact-active` and `aria-current` from the server and every such page logged "Hydration completed but contains mismatches." A draft preview session does the same, and starts a draft-only page at its path without the slash, so the builder shows what Publish puts live (WS-1720).
- **The theme options, for a manifest dry run (WS-1538).** `setup()` calls the new Nuxt hook `eldra:theme-options` once with the options it hands `@eldrajs/vite-plugin-theme` (typed on `NuxtHooks`), which is what `eldra-theme manifest` reads. New option `manifestOnly` (set by that command, not by a theme) skips the build-time platform reads.
- `eldra.templates`, `eldra.templateRoles` and `eldra.formSeeds` take a function as well as a value, called on every scan (`@eldrajs/vite-plugin-theme`'s `DeclaredValue`), so `nuxi dev` writes the manifest from the seeds as they are now (WS-1277).
- **Live ids per prerendered page (WS-1525).** The build scans every prerendered HTML page for live value markers (`data-eldra-live`, `@eldrajs/sdk/live`) and writes `.eldra/live-ids.json` into the static output: `{ "version": 1, "routes": { "/products/oat": { "product": [...], "variant": [...] } } }`, pages that mark nothing left out. The runtime's capabilities name `liveValues: 1`, declared in the manifest once `DECLARE_MANIFEST_CAPABILITIES` is turned on with `draftPreview`.
- **Store amounts for price tokens (WS-1473).** The build reads the free-shipping threshold per currency once, beside the other reads (`features.getStoreAmounts()`, fail-soft, `STORE_AMOUNTS_READ_FAILED_WARNING`), into `runtimeConfig.public.eldra.storeAmounts`: `{ freeShippingThreshold: { ISK: 1500000 } }` in minor units, or `null`. New subpath `@eldrajs/theme-nuxt/store-amounts` (`toStoreAmounts`, `readStoreAmounts`).
- **The organisation's regional format (WS-1277).** The build reads it once beside the commerce settings and locales (`features.getRegion()`, fail-soft with its own warning, `REGION_READ_FAILED_WARNING`) and bakes it into `runtimeConfig.public.eldra.region`: `{ countryCode, formatLocale, timeZone }` or `null`. New subpath `@eldrajs/theme-nuxt/region` (`StoreRegion`, `resolveStoreRegion`, `readStoreRegion`) and auto-import `useEldraRegion()`. Format money, numbers and dates with `formatLocale` and keep strings on the content locale.
- **A theme can keep a draft preview session's veil up for its own reads (WS-1277).** New
  auto-import `holdPreviewSession(work)`: work started while a session is covered (a read outside
  Nuxt's async data that the draft's own render started, such as a block whose draft names a
  collection the pinned build never read) keeps the veil up until it settles, and the session
  renders once more before the draft is shown, within the same 15 s bound. A no-op outside a
  covered session. A focus the session replays now lands on the settled page.
- **Link targets carry a card's picture and price (WS-1326).** `collectLinkTargets` fills
  `LinkTargetInfo.image` from a product's `thumbnail` or a collection's `image` and
  `LinkTargetInfo.price` from a product's `minPrice`, out of the reads it already makes.
- **A store's own currency can be off (WS-1399).** `commerce` on `runtimeConfig.public.eldra` carries `defaultCurrency` when it is not the store's own `currency`, and `currencies` is cleaned with the default first. A store selling in its own currency gets the same config as before.
- **Selling in more than one currency (WS-1391).** `commerce` on `runtimeConfig.public.eldra` carries `currencies`, the currencies the store offers with its own first, when it offers more than one (a one-currency store's config is unchanged). New server route `GET /_eldra/visitor` answers `{ country }` from Cloudflare's `CF-IPCountry` header, `private, no-store`, so a prerendered page can start a first-time visitor in their country's currency; it answers `null` off Cloudflare.
- **Draft preview sessions (WS-1303).** On the preview router's session host (its
  `<meta name="eldra-preview" content="session">`, or a `p-<session>.previews-{env}.eldra.dev` host)
  the theme renders drafts read through the router's same-origin proxy: no route is answered from
  the build, a draft-only page renders, the published prerender is veiled until the draft is on
  screen, an exit banner links to `/__eldra/preview/exit`, and a refused session shows an
  expired or unavailable notice in Icelandic or English, never the published page. Commerce reads
  stay published. Outside a session nothing changes. See `docs/themes.md`, "Draft preview sessions".
- **A draft preview session renders exactly what Publish puts live (WS-1358).** A page or route
  template placing shared components is rendered in the public read's shape (no authored node ids,
  no `data-eldra-reusable-placement`, the component not rebuilt); `useEldraPage().pending` stays
  `false` while the session re-reads the route it has just hydrated, so the page is patched in place
  rather than rebuilt; and a `focus()` asked for under the veil is given once the draft is shown.
  Outside a session nothing changes. The starter's parity spec is the release gate; see
  `docs/themes.md`, "Parity with the published page".
- **A draft preview session shows the saved design tokens and theme texts (WS-1394).** After
  hydration, before the veil comes down and inside the same bound, a session reads
  `/site/v1/design-tokens` and `/site/v1/theme-messages` through the router (`@eldrajs/theme-core`'s
  new `getSiteSetting`) and puts them where the build put its own: `context.designTokens` (so
  `EldraLayout`'s token style re-renders) and `context.messages`, resolved as the build resolves
  them. One 10 s bound covers the chunk (loaded from the session's start) and the reads; a failure
  keeps the build's values and never ends the session, except a 401, which is the router refusing
  the session itself. In its own chunk, loaded only in a session; outside a session nothing
  changes.
- **A draft preview session shows the saved design tokens and theme texts (WS-1394).** From its
  start, a session reads `/site/v1/design-tokens` and `/site/v1/theme-messages` through the router
  (`@eldrajs/theme-core`'s new `getSiteSetting`) and, once the page is hydrated and before the veil
  comes down, puts them where the build put its own: `context.designTokens` (so `EldraLayout`'s
  token style re-renders) and `context.messages`, resolved as the build resolves them. One 10 s
  bound covers the chunk and the reads, counted from the session's start like its 15 s deadline,
  so it always ends first; a failure keeps the build's values and never ends the session, except a
  401, which is the router refusing the session itself. In its own chunk, loaded only in a
  session; outside a session nothing changes.

- **A session lifts the preview router's early hide (WS-1376).** The router hides a session
  document's body (for at most 12 s) until `data-eldra-preview-ready` is on `<html>`, so the
  published prerender shows only blurred, under the veil, never as the page itself. The kit sets it as soon as its veil (or the built-in fallback
  notice) is mounted and covering the page, and on every way the session leaves the veil in case
  it never mounted: the draft shown, a refusal, the 15 s bound, a render that failed (now the
  unavailable notice rather than a veil left up), or a client that cannot read drafts. A UI that
  throws while mounting falls back to the built-in notice, as a chunk that cannot load does. The
  first refusal is the one a session shows: an expired or revoked one is never replaced by the
  invalid ones the reads after it get once the router has cleared the session's cookies. The veil,
  the banner and the fallback notice set `visibility: visible`, so they show under the hide.
  Outside a session nothing changes.

- **Needs Nuxt 4.7.0 or later (WS-1358).** Nuxt shares `useAsyncData` answers between the
  routes of one `nuxi generate`; before 4.7.0 a read that failed left every route rendered after it
  an empty answer (`null`) where the routes rendered before or alongside it baked the error, so the
  same content built different pages depending on route order (nuxt/nuxt#37241). Nuxt 4.7.0 reads
  a failed key again on each later route. **Breaking:** the module declares `nuxt: '>=4.7.0'` and
  Nuxt does not run it on an older Nuxt (the build logs "Module `@eldrajs/theme-nuxt` is disabled
  due to incompatibility issues", and fails with `experimental.enforceModuleCompatibility`), so
  upgrade Nuxt with the kit; `nuxt >=4.7.0` is also a peer dependency, so the package manager warns
  at install.

- **A draft preview session renders exactly what Publish puts live (WS-1358).** Shared components
  render in the public read's shape (`@eldrajs/theme-core`'s session client reshapes every answer);
  `useEldraPage().pending` stays `false` while the session re-reads the route it has just hydrated,
  so the page is patched in place rather than rebuilt; the veil drops only once the head manager
  has written the draft's head (never on the pinned title); a `focus()` asked for under the veil is given
  once the draft is shown; and a page that exists only as a draft, opened directly, resolves the
  address bar's path rather than the not-found document's (only a document rendered for `/404`,
  compared without the app's `baseURL`; its route read, still at its `default`, is read through the
  session, and no other entry is run). A session's page always keeps the router's
  `noindex, nofollow` robots tag, whatever a page writes. Outside a session nothing changes. The
  starter's parity spec is the release gate; see `docs/themes.md`, "Parity with the published
  page", for what it proves and the known differences it pins.

- **Draft preview sessions (WS-1303).** On the preview router's session host
  (`p-<session>.previews-{env}.eldra.dev`; its `<meta name="eldra-preview" content="session">` in the
  head counts only there or on a local development host) the theme renders drafts read through the
  router's same-origin proxy: no route is answered from the build, every async data entry the
  server filled is re-run once through the session after hydration (the theme's own `useAsyncData`
  CMS reads included; never an entry that did not run on load, such as an `immediate: false` submit),
  bounded at 15 s from the session's start (whether or not the app finishes hydrating) before the
  unavailable notice, a
  draft-only page renders, the published prerender is veiled (once the kit's JavaScript has loaded)
  until the drafts are on screen, an exit banner links to `/__eldra/preview/exit`, and a refused
  session clears what it read and shows an expired or unavailable notice in Icelandic or English,
  never the published page. Commerce reads stay published. Outside a session nothing changes, and
  the session UI is a chunk a storefront never loads. A CMS read the router refuses as
  `404 PREVIEW_GATEWAY_PATH_NOT_ALLOWED` (a typed address with `%` or `/` in a route value) is a
  not-found read, not the end of the session. See `docs/themes.md`, "Draft preview sessions", for
  which reads are covered. **Not usable yet from this release:** Core refuses a session for a theme
  whose manifest does not declare `draftPreview`, and this release does not declare it
  (`DECLARE_MANIFEST_CAPABILITIES` is off). Preview works from the kit release that turns it on
  (WS-1375), once site-service accepts the key everywhere; themes must then rebuild and deploy
  again.

- **Campaign landings are captured (WS-546).** A client plugin calls `@eldrajs/sdk`'s
  `captureCampaignAttribution` on the first page and after every navigation, so a theme's cart adds
  carry the campaign a visitor came from (`utm_*` tags only, one `localStorage` key, 30 days). New
  option `campaignAttribution: false` turns it off.

- **The site profile carries the registered company.** `readSiteProfile`, `resolveSiteProfile` and
  `useSiteProfile()` gain `legal` (`{name, kennitala, streetAddress, postalCode, city,
countryCode}` or `null`), from `GET /site/v1/site-profile` since public contract 5.1.0; a
  platform before that reads as `null`. The starter writes it on the home `Organization` as
  `legalName`, `taxID` and `address`.

- **Prerender reads shared lists once per build (WS-406).** `nuxi generate` created a client per
  route, so the page list, the route-template list and the category list behind link resolution
  were read once per route (the category list about 136 times in one staging build). During a
  prerender they are now read once per gateway, organisation and locale and shared across routes;
  a failed read is not remembered. SSR requests and the browser are unchanged and never share
  reads. New subpath `@eldrajs/theme-nuxt/prerender` (`memoizeForPrerender`, `prerenderMemoScope`,
  `prerenderMemoStats`) for a theme's own build-wide reads; the build logs the counts once, and the
  starter shares its category read with the module's (one read per locale).
  `ELDRA_GATEWAY_URL` should be the edge API host: the edge recognises the build token, so builds
  and browsers use the same base.

- **A build sends a read-only build token for its own rate-limit bucket (WS-403, WS-409).**
  `ELDRA_BUILD_TOKEN` (`eldra_bld_…`, created in Studio → Settings → Developers → Build tokens) is
  sent as `X-Eldra-Build-Token` by the module's build-time reads and by the clients of a
  `nuxi generate` prerender; never in the browser, `nuxi dev` or a deployed server answering a
  visitor. The site deploy token is never read or sent by the build: keep `ELDRA_DEPLOY_TOKEN` on the
  `eldra-theme deploy` job only. The starter's GitHub, GitLab and Bitbucket pipelines are split
  into a build job (with the build token, uploading `.output/public`) and a deploy job (the pinned
  CLI against that artifact, no project install) so build-time code never sees the deploy token. The token is stored in no runtime config (public or private) and appears in no build output,
  server bundle included: it is read from the environment at call time. New auto-import
  `useEldraBuildToken()` returns it (prerender only) for a theme's own `@eldrajs/sdk` client.

- **Baked form definitions keep `consentText` (WS-386).** `toFormDefinition` carries a subscribing
  form's consent sentence per locale and refuses a malformed one, like the other localized texts.

- **The analytics tracker never loads on `localhost` or `*.previews.eldra.dev` (WS-387).** A local
  `nuxi generate` is a production build now, so the browser skips the tracker on a developer's
  machine and on the Studio preview host. `ELDRA_BUILD_TARGET` is also read once in `setup()`, so a
  mistyped value warns once, in context, instead of at import.

- **Baked form definitions accept `number` and `url` fields (WS-386).** `readFormDefinitions` no
  longer drops a form that has one.

- **Breaking: a build is production unless `ELDRA_BUILD_TARGET=preview` (WS-387).** The marker
  flipped. Before, only `ELDRA_BUILD_TARGET=production` was a production build and everything else
  was a noindex preview; now an unset or empty variable is production, `preview` is the preview
  (noindex, `robots.txt` `Disallow: /`, no sitemap, no analytics), and any other value warns and
  counts as production. `nuxi dev` is unchanged: always a preview, with no tracker. A pipeline that
  must not be indexed sets `ELDRA_BUILD_TARGET=preview`; the starter's CI files no longer set
  `production`. The `buildTarget` module option still overrides.

- **`_redirects` rules that would match `/.eldra/manifest.json` are dropped (WS-384).** A theme's own
  `public/_redirects` catch-all (or a platform rule) used to make every deploy fail the validator's
  manifest check; the build now drops such a rule with one warning naming it and ships the rest.
- **Form definitions are read at build time and baked in (WS-386).** The module reads
  `GET /site/v1/forms/{key}` for every key in the new `formSeeds` option (also passed to
  `@eldrajs/vite-plugin-theme`) and the new `forms: string[]` option, once per `nuxi generate`, each key
  independently fail-soft — one warning naming the key, never a failed build, and one form's failure
  never costs another its definition. The validated definitions are written to
  `runtimeConfig.public.eldra.forms` and read with the new auto-imported `useEldraForms()`; the starter's
  `forms.definition` serves a baked key with no request and fetches any other when the page opens.
  `nuxi dev` reads none.
- **Built-in analytics: the Eldra tracker, `useEldraAnalytics`, the `analytics` option.** A production
  build (`ELDRA_BUILD_TARGET=production`) with an organisation id loads the tracker
  (`analyticsTrackerScript` from `@eldrajs/sdk`) through a client plugin, so a deployed site reports
  pageviews, SPA navigations included, with no code. Never `nuxi dev`, a preview build, a credential-less
  build or a Studio preview frame. New module option `analytics: false | { enabled?, eventOrigin? }`
  (env `ELDRA_ANALYTICS=off`, `ELDRA_ANALYTICS_ORIGIN`) on `runtimeConfig.public.eldra.analytics`; an
  invalid `eventOrigin` is warned about and ignored. New auto-import `useEldraAnalytics()` returns
  `{ track(name, props?), enabled }`, a no-op wherever tracking is off. No cookie or storage identifier.
  Documented in `docs/themes.md`.

- **Structured data: `useStructuredData`, `provideStructuredData`, `useSiteProfile`.** Writes a
  page's schema.org JSON-LD (nodes from `@eldrajs/theme-core`'s builders) into the head as one
  `<script type="application/ld+json">` under a fixed key, for `enabled` pages only (pass
  `!seo.noindex`). New module option `structuredData: { disable }` (`true`, or the node kinds
  `product`, `breadcrumb`, `itemList`, `organization`, `website`) on `runtimeConfig.public.eldra`;
  editing a node at runtime is `provideStructuredData((type, node, { path, locale }) => node |
null)`. The build reads the shop's profile from `GET /site/v1/site-profile` (`readSiteProfile`,
  `./runtime/siteProfile.ts`; fail-soft like the other platform reads, build-only) and carries it,
  with the site name and the site icon's 512 px rendering filling its gaps, on
  `runtimeConfig.public.eldra.siteProfile`; `useSiteProfile()` returns it with the site origin.
  Documented in `docs/theme-seo.md`.

- **`sitemap.xml` and `robots.txt`, generated from the prerendered routes.** `nuxi generate` writes
  both into the static output. A preview build (the default) writes `Disallow: /` and no sitemap; a
  production build (`ELDRA_BUILD_TARGET=production`) writes `Allow: /`, the merchant's own lines
  and the sitemap line, and a sitemap with every content path once per locale, `xhtml:link`
  hreflang alternates plus `x-default`, `lastmod` from the entry's or product's `updatedAt`, noindex
  pages left out and a same-origin `seo.canonicalUrl` as the `loc`. It splits into a
  `sitemapindex` and children past 50,000 URLs or 50 MiB. The origin is `ELDRA_SITE_URL`, else the
  production URL from a seventh fail-soft read, `GET /site/v1/crawl` (`readCrawlSettings`,
  `./runtime/crawl.ts`, production builds only); with neither, nothing is written and one line says
  why. A theme's own `public/robots.txt` or `public/sitemap.xml` is never replaced (one line, `[eldra]
<file> generation skipped: theme ships its own`). New module option `sitemap` (`false`, or
  `{ maxUrls, maxBytes }`). The head's hreflang `<link>`s are absolute when the origin is known. The
  runtime `eldraSeo.siteUrl` now follows the same origin. Documented in `docs/theme-seo.md`.

- **Page titles and SEO metadata, set in Studio.** A sixth fail-soft read, `GET /site/v1/seo`
  (`readSeo`, `./runtime/seo.ts`), carries the site's title pattern, description, share image,
  Twitter handle and per-context patterns (one warning and the default pattern
  `{{page.title}} · {{site.name}}` when it fails). A new auto-imported composable,
  `useEldraSeo(context, data, options?)`, sets `<title>`, description, canonical link, `og:*`,
  `twitter:*` and `robots` through the resolver in `@eldrajs/theme-core`. New module options
  `siteUrl` (`ELDRA_SITE_URL`; without it no canonical, `og:url` or relative image is written) and
  `buildTarget` (`ELDRA_BUILD_TARGET`): anything but `production` is a preview build, and a preview
  build, `nuxi dev` and a page framed by Studio are always `noindex`. The public runtime config
  gains `eldraSeo`. Documented in `docs/theme-seo.md`.

- The runtime registers the theme's own id (`manifest.theme.id`) with `registerBlockFields`, and
  the draft projection validates slots against bare block ids when a published entry's
  `schemaApiId` is `<themeId>:<apiId>`. Route-template targets (a merchant's own schema) and
  `catalog:*` are unchanged. The theme must declare `eldra.themeId` in `package.json` (see the
  `@eldrajs/vite-plugin-theme` changelog).

- **Site icons, set in Studio and rendered by the media worker.** A fifth fail-soft read, `GET
/site/v1/site-icons` (`readSiteIcons`, `./runtime/siteIcons.ts`), answers the site's icon (a
  media-library raster, square, at least 512 px), background colour, theme colour, short name and
  `icons`, the URLs of the variants the media worker renders (`null` when no icon is set). When an
  icon is set, `nuxi generate` writes only `site.webmanifest` into the static output (on both
  nitro `compiled` and `prerender:done`) and adds `<link rel="icon" type="image/png"
sizes="32x32">`, `<link rel="apple-touch-icon">`, `<link rel="manifest">` and `<meta
name="theme-color">` to every page; the icon tags point at the media URLs. No image is fetched or
  processed at build time and no `favicon.ico` is generated (the theme's own `public/favicon.ico`
  stays the root fallback). The theme colour defaults to the primary design token and the short name
  to the site name. With no icon set or a failed read, nothing is written or tagged and the theme's
  `public/` files stay. The icons replace the theme's own icon, manifest and `theme-color` tags in
  `app.head`. `sharp` was removed (an earlier draft of this feature generated the files with it):
  native image processing in every theme build was fragile, and the media worker renders the sizes.
  Documented in `docs/themes.md` (Site icons).

- **The deployed site now carries Studio's design-token overrides, not only the open preview.** A
  fourth fail-soft read, alongside the store's currency, its locales and the theme-message overrides
  — `GET /site/v1/design-tokens`, same client, same retry policy, absent gateway or any error
  answering `null` with one warning (`readDesignTokens`, `./runtime/designTokens.ts`) — answers the
  organisation's resolved catalog (the theme's own tokens with the site's overrides already
  applied, re-validated through `@eldrajs/theme-core`'s `normalizeThemeDesignTokens`). The result is
  what `virtual:eldra/tokens.css` now generates its CSS from — `@eldrajs/vite-plugin-theme`'s
  `eldraTheme()` gained a `resolveTokens` option for exactly this, set once the module's own
  platform read settles — and what the runtime plugin seeds `context.designTokens` from
  (`runtimeConfig.public.eldra.designTokens`, carried the same way `commerce`/`locales` are), so a
  generated static artifact's CSS and its runtime context both reflect the override through SSR,
  prerender and hydration. The preview bridge path (`applyResolvedDesignTokens`) is unchanged.

- **The theme's message catalogue is now merged with the platform's overrides at build time.** A
  third fail-soft read, alongside the store's currency and locales — `GET /site/v1/theme-messages`,
  same client, same retry policy, absent gateway or any error answering `null` with one warning
  (`readThemeMessages`, `./runtime/messages.ts`) — is merged over the manifest's own `messages`
  block and resolved over the organisation's locales (falling back to the theme's own locales/
  default locale when those are unknown) via `@eldrajs/theme-core/i18n`'s
  `mergeMessageCatalogues`/`resolveMessageCatalogue`. The result is what `virtual:eldra/messages`
  now serves — `@eldrajs/vite-plugin-theme`'s `eldraTheme()` gained a `resolveMessages` option for
  exactly this, set once the module's own platform read settles — and what the runtime plugin
  assigns to `context.messages`, so the starter's `vue-i18n` plugin (next) reads one source for
  every organisation locale's full key set, gateway or none.

- **Fix: a `link` field's mega-menu/footer column heading no longer vanishes on a locale that never
  got its own `group`.** The runtime plugin now resolves the organisation's content locales before
  building the gateway client, and hands it `defaultLocale` (the store's own `locales.default`,
  falling back to the resolved routing default for a single-locale site) — `@eldrajs/theme-core`'s
  per-field link fallback (see its changelog) then fills an untranslated field of a `link` node from
  the default locale's node instead of leaving it empty.

- **`eldra.retry` — how hard a build tries again when the gateway says "not now".**
  `{ attempts, baseDelayMs, maxDelayMs }`, defaulting to five attempts with exponential backoff and
  jitter while honouring `Retry-After`; `{ attempts: 0 }` turns it off. It reaches every gateway read
  a site makes: this module's own `prerender:routes` reads and the platform read behind
  `commerce`/`locales`, and the client the runtime plugin builds for the theme. It is also written to
  the public runtime config (`useRuntimeConfig().public.eldra.retry`), so a storefront that builds
  its own `@eldrajs/sdk` client for commerce reads can hand it the same policy. Nothing has to be set
  for the default behaviour, which is what keeps a `nuxi generate` of a large site alive through the
  gateway's per-minute rate limit — see the README's "When the gateway rate-limits the build".

- **Category pages.** A route template whose `schemaApiId` is `catalog:category` is now resolved
  against the store's category tree. Its pattern ends in a catch-all parameter and its `slugField`
  is `path` (`/categories/:path*`), and a category is addressed by its **canonical path** — the
  slugs of its ancestors, root first, then its own (`/categories/billinn/bilstolar`). There is no
  read that takes a path, so the whole category list is read and the path's segments are walked down
  the tree by slug; **only the canonical path resolves**, so a leaf on its own, a wrong parent and a
  trailing extra segment are each the not-found shell rather than a redirect. `useEldraPage()`'s
  `catalog` is `{ kind: 'category', slug, path }` there — the leaf's slug and the whole path — and
  the resolved entry carries the binding paths `slug`, `title`, `path`, `ancestors[]` and
  `children[]`, plus `description` (plain text, like a collection's) and `productCount` only when the catalog read
  carried them (the category model may have neither, and an invented key would bind a template to an
  empty value on every site without one).
- `prerender:routes` adds one route per **canonical** category path, times the site's locales, the
  same way it fans out collections. A category the list cannot place — no slug, or a parent the list
  does not hold — gets no route, and neither does the subtree under it: a path built over that gap
  addresses a different category.
- A `link` field pointing at a **category** now resolves to the canonical path. The category targets
  are read as one whole tree rather than in `id:in:` chunks, because a chunked read keyed on the
  wanted ids alone discards the ancestors the path is built from; a target the tree cannot place
  carries no path and renders as plain text rather than as a link the site answers with its
  not-found shell. A reader with no `listCategories` resolves none, exactly as before.

- **A route the gateway could not be asked about is no longer rendered as the not-found page.**
  `useEldraPage()`'s resolution failure now travels with the resolution itself rather than in the
  calling composable's own `error` ref: `useAsyncData` keeps one entry per route key and runs only
  the **first** caller's handler, so a theme that calls `useEldraPage()` twice on a page (a plugin
  for the catalog route beside the page component — which the starter does) saw the failure in one
  of them and an ordinary empty resolution in the other. That is indistinguishable from "there is
  no such page", so a transient gateway failure drew the theme's not-found shell, and `nuxi
generate` wrote it to disk under a path a visitor can reach, with exit code 0. On the server such
  a route is now answered `500` as well, so Nitro writes no file for it and names it in the
  prerender list (pair it with `nitro.prerender.failOnError` to stop the build — its real exposure is
  about twice the route count, because each page's `_payload.json` is prerendered too and resolves
  the route again). A build with no `ELDRA_GATEWAY_URL` / `ELDRA_ORG_ID` is exempt from **both** the
  status and the error: there every read fails by definition, so such a route resolves to the plain
  empty route and the theme renders its static shell, exactly as it did before. The resolved route's
  new optional `error` field is set only for a failure — a genuine not-found (no match, or a 404 from
  the gateway) carries none, exactly as before — and `useEldraPage()`'s `error` is now typed
  `ComputedRef<string | null>`, which is what it has always been at runtime.

- **Locale-prefixed routing.** `runtimeConfig.public.eldra` now carries `locales` — the
  organisation's own `{ default, supported }` record, read once during the build, or `null` — and
  the module serves the default locale at `/` with every other supported locale under a path
  prefix (`/is-IS/products/ash-glaze-mug`). The first path segment selects the locale, the rest of
  the path resolves as it does unprefixed, and every gateway read for that page carries that
  `locale`; `/<default-locale>/…` is not generated and resolves as an unknown path. Path segments
  are not translated — a page keeps its default-locale slug under every prefix — so the prerender
  pass lists each content path once and writes it once per locale, seeded `cart`/`wishlist`/`search`
  pages included. The key's type ships as `StoreLocales` (`@eldrajs/theme-nuxt/locales`, a new
  subpath export beside `./commerce`), a new auto-imported `useEldraLocale()` answers which locale
  the page is and prefixes a destination for it, and the module writes `<html lang>` plus an
  `hreflang` alternate per locale (and `x-default`) itself. `useEldraLocale().name(locale)` is that
  locale's own name for a switcher's label, resolved **on the server** and carried in the payload —
  `Intl.DisplayNames` is ICU data and a renderer and a browser need not have the same of it, so a
  page that let each side compute its own labels would hydrate into a mismatch and repaint.
  `eldra.locale` / `ELDRA_LOCALE` keeps its meaning as an override of the **default** locale: naming a supported locale moves it to `/`,
  naming anything else changes no URL and is still forwarded on every read. An organisation with no
  locales, a site built without gateway credentials and a failed read all behave exactly as every
  site did before this: one unprefixed site, no switcher — and only the failed read prints a
  warning, because the other two are not mistakes.

- `eldra.templates` accepts static **page** seeds beside the route-template seeds it already took —
  `{ page: { slug }, title, blocks }`, where an entry of `blocks` is either a block
  (`{ apiId, data, required? }`) or a placement of the site's shared header or footer
  (`{ role: 'header' | 'footer' }`). See `@eldrajs/vite-plugin-theme`'s changelog for the grammar;
  this module only widens the option's type and forwards it.

- `useEldraPage` no longer replaces the page with an error alert for the first 401 of a preview
  read. A preview token is one hash per organization, so minting one anywhere else revokes the one
  a live preview is using; the editor answers `theme:request-failed` by minting again and
  re-sending `editor:init`, usually within a second, and reporting that first failure blanked the
  page for exactly that second — and, because every keystroke re-reads the drafts, produced one
  alert per keystroke with the page gone. The first failure is held back (what is on screen stays,
  rather than collapsing to the not-found shell) and the error is reported once a 401 arrives on a
  _newer_ token — the retry failed too — or after a 10s grace window, so a preview nobody is going
  to recover still says so.

- `runtimeConfig.public.eldra` now carries `commerce` — `{ currency, taxInclusivePricing,
defaultTaxRate }`, or `null` — read once from the organisation during the build, so a prerendered
  page's prices are formatted in the currency the store actually sells in instead of one the theme
  guessed from the content locale. The key's type ships with the package as `StoreCommerce`, so a
  theme reading it does not hand-write the record (`@eldrajs/theme-nuxt/commerce`, a new subpath
  export — the package root's declarations are generated by `nuxt-module-build` and carry the module
  and its options only). A store with no commerce settings, a site built
  without gateway credentials and a read that failed all land on `null` with a single warning
  (`[eldra] the store publishes no currency — prices render as plain numbers`, plus the cause in
  brackets when the read itself failed); the build never fails over it. The module adds no
  environment override: the platform is the source, and a theme-side currency could only relabel
  real amounts. See the README for what a theme should do with `null`.

- The batched target reads behind a `link` field now page to the end of a result rather than
  stopping at the first hundred rows, and the category read asks for the ids it actually needs
  (`id:in:`, in chunks, like the product and collection reads) and keeps only those. A target lost
  past a page boundary renders as a link with no destination, which is indistinguishable from a
  deleted one; and a category tree read whole would otherwise put every category a site has into
  the prerendered payload of every page that links to one.

- The walk that finds which targets a page names reaches far deeper before it gives up, and says so
  when it does — naming the entry — instead of returning silently. The old bound could be reached
  by a link nested inside a composite inside a list, and the only symptom was a link that quietly
  had no destination.

- A `link` field's destinations now resolve to real hrefs on a generated site. Route resolution
  fills the theme context's `links` slice from the page and route-template lists it already reads,
  plus one batched read per target type for the objects the resolved document's blocks name — all
  inside the same `useAsyncData` call, so a `nuxi generate` build bakes every href into the page's
  payload and a prerendered page resolves them with no client request. A read that fails leaves
  those targets unknown: the links pointing at them render unlinked rather than failing the page.
  `useEldraPage()` also returns the slice as `links`.

- Fix: on a **generated** site in a browser, `useEldraPage()` now resolves routes from the build
  instead of the gateway. A path Nuxt prerendered (its app manifest ships the list) is read back out
  of the route payload Nuxt has already loaded, so a client navigation between two prerendered
  routes renders in the same tick — `pending` never true, no gateway read — and a path the build
  does not contain is the not-found state immediately, instead of after listing every page and every
  route template to reach the same answer. Studio preview (the route may be a draft), `nuxi dev` and
  an SSR deployment all keep the dynamic resolution they had. New pages need a rebuild to become
  routes, which is what publishing already triggers.

- Fix: a page component now resolves the route **it** is being created for. `useRoute()` inside a
  package resolves to Nuxt's app-level route, which `NuxtPage` syncs only after the destination
  page's `<Suspense>` has resolved — and a page's blocks are created inside that pending branch. So
  on every client navigation the destination page ran its `setup` under the route it was replacing:
  it rendered the **departing** page's blocks, ran every read on them a second time, and only then
  swapped to its own content. `useEldraPage()` now reads the router's committed route and pins it
  for the page's lifetime (the identity `eldraRouteKey` already gives `<NuxtPage>`); called outside
  a component — for a plugin's route context — it follows the committed route directly.

- Fix: a page served at a URL that differs from the one it was prerendered at only by a trailing
  slash is no longer built twice. A generated site is `<route>/index.html`, and a static host may
  answer `/products/ash-glaze-mug` with a redirect to `/products/ash-glaze-mug/`; Nuxt then
  re-navigates between the two paths while the page hydrates, and the catch-all route's default key
  differs between them — so the page, and every block on it, was destroyed and created again,
  running each block's `setup` (and every storefront read in it) a second time. `useEldraPage()` now
  watches the **canonical** path, the one its async-data key already used, and the module
  auto-imports `eldraRouteKey` for a theme to give `<NuxtPage>` (`:page-key="eldraRouteKey"`) so the
  page survives that move. Themes scaffolded before this should add the `page-key` binding; the
  starter does.

- Feat: `useEldraPage()` exposes `reusableComponentProjection` on a **route-template** route. Core
  attaches the projection to whichever document the read returned, and a route resolves exactly one
  of the two — a static route a `page`, a dynamic one a `template` — so the composable now reads the
  page's, else the template's. It is a fallback and never a merge: `@eldrajs/theme-core` refuses a
  projection carrying a binding the rendered document does not place, so a page's projection on a
  template route would fail the layout closed. Preview drafts already reach a placement inside a
  template the same way they reach one inside a page; nothing there needed lifting. The public
  route-template read carries no projection — it is pre-expanded and redacted like a public page
  read — so a prerendered template route renders its header and footer with no component or site
  identity anywhere in the HTML or the payload.
- Fix: a blank locale is no longer forwarded to the gateway. A site that configures none carries
  `""` — that is what `runtimeConfig.public.eldra.locale` holds, and what an unset `ELDRA_LOCALE`
  becomes — which went out as `?locale=` on every read and came back a 400 from the collection
  lookup. Every boundary that forwards a locale (`useEldraPage()`, route resolution, the catalog
  reads, the module's `prerender:routes` pass and the public runtime config it writes) now treats
  a blank or whitespace-only locale as no locale at all, so the request carries no `locale`
  parameter and the gateway serves the site's default. A blank `locale` from the Studio preview
  bridge falls back to the configured one instead of shadowing it.

- Removed the unused `catalogTemplateRoutes` helper from the runtime (never exported from the
  module's public entry, and `prerender:routes` cannot use it: it lists the catalog once per
  **kind** and maps once per template, so a list-and-map-in-one call would refetch the whole
  catalog for every template). Compose `listCatalogDocs` + `catalogDocRoutes` instead.

- New `eldra.templates` and `eldra.templateRoles` options, forwarded to
  `@eldrajs/vite-plugin-theme`: the default page templates a site is seeded with on its first
  deploy, and the block data behind the `header`/`footer` roles those seeds place. See that
  package's changelog for the seed shape and its validation.

- Feat: catalog-backed route templates render. A route template whose `schemaApiId` is
  `catalog:product` or `catalog:collection` now resolves its object **by slug** through the public
  catalog instead of a CMS entry, and `useEldraPage()` returns a new `catalog`
  (`{ kind: 'product' | 'collection'; slug }`, `null` for every other route) beside `page`,
  `template` and `entry`. The bound `entry` is `{ id, data }` where `data` holds the documented
  binding paths — product: `slug`, `title`, `description`, `status`, `categoryId`, `tags`,
  `variants[]` (`sku`, `price`, `compareAtPrice`, `optionValues[]`), `images[]` (`url`, `alt`);
  collection: `slug`, `title`, `description`, `productCount`, `image` (`url`, `alt`) — every key
  always present, whatever the response omitted. A slug the catalog does not know renders the
  theme's not-found shell, not its error branch.
- Feat: generation prerenders one route per active catalog object, paging the public list endpoints
  at 100 per page (products filtered to `status:eq:ACTIVE` server-side, and any inactive record the
  gateway still reports dropped client-side). A slug that cannot become a route, or one that
  collides with a route already generated, is skipped with an `[eldra] skipped …` warning naming it
  and the build continues — merchant catalog data must not be able to fail a whole deploy.
- First release under the `@eldrajs` scope, moved from the private `@eldra/theme-nuxt` package.
