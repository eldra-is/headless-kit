# @eldrajs/theme-core changelog

Hand-maintained: every change a consumer can see gets a line under Unreleased in the same change.
Release-please writes the generated notes from commit messages and does not replace this.

## Unreleased

- **Products and entry lists for the client's own website (WS-2692; contract 6.68.0).** `catalog.listProducts`, `catalog.getProduct`, `resolveEntryListField` and `resolveEntryList` send the client's `siteId`, so a product the merchant limited to other websites is left out. An older platform ignores it.
- **Looks (WS-2675).** `applyLookDesignTokens(theme, tokens)` and `normalizeLookDesignTokens` put a look's values over a theme's tokens, `ELDRA_LOOK_ATTRIBUTE` is the attribute on `<html>`, `createThemeBridge({ looks: true })` advertises the capability `looks`, and `editor:design-tokens` may carry `look`. Nothing changes for a theme that does not ask.
- **Captions, credits and the name under a quote (WS-2672)** in `buildRichTextTree`: an image's `caption` and `credit`, a quote's `attribution`. They are no text of the document, so the editor's positions pass them (`data-eldra-aside`), and the canvas does not let them be typed into.
- **Page lists that leave out, need a picture or follow the merchant (WS-2672).** A `PublishedPagesQuery` takes `whereNot`, `withPicture` and `orderBy`, a number field of the block, lowest first. A query without them lists as before.
- **`buildNewsArticleLd` (WS-2672)** writes an article as search engines read one (`NewsArticle`, or `BlogPosting` or `Article`): headline, summary, pictures, dates, authors, section and publisher. The node kind is `article`, which a theme can switch off or edit like the others.
- `selectPublishedPages(entries, query, context)` (WS-2665): the site's pages that hold a block, newest first by the block's own date, with that block's fields. Pages only some visitors may see are never in it. Types `PublishedPage`, `PublishedPagesAnswer` and `PublishedPagesQuery`.
- `EldraClientError.errorId` is set on an ordinary read's 403 too, so a caller can tell `FEATURE_DISABLED` from another refusal (WS-2665).
- A route template's page is no longer blank when its entry has an empty optional field (WS-2597). The public read leaves such a field out, and `createTemplateLayoutRenderModel` refused the whole layout for one binding or `{{ variable }}` it could not find. Now the block's field is left unset, and a variable with no value writes nothing. A select in a `{{ variable }}` writes its label, a number its digits.
- A `select` bound into a block's own `select` field arrives as the plain option, as the block's type says, rather than the public read's `{ value, label }` (WS-2597). New `selectValue(value)` reads the option of a select on an entry a theme reads itself.
- `TemplateLayoutContext.onInvalidBlock`: when given, a `template-block` that cannot be built is left out and reported, and the rest of the page is drawn (WS-2597).
- `@eldrajs/theme-core/listing-query` (WS-2020): what marks a prerendered page opened with a listing query (`?sort=…&price=…`) so a listing can show skeletons rather than the unfiltered list it is about to replace. `listingQueryKeys(search)` and `listingQueryMarkValue(search)` are the rule (campaign tracking, `columns`, the kit's own non-listing keys, empty values and `page=1` never mark a page), `listingQueryHeadScript()` the inline script a framework integration writes into `<head>`, `takeListingQueryMark()` what a mounted listing calls, and `LISTING_QUERY_ATTRIBUTE`, `LISTING_RESULTS_ATTRIBUTE` and `LISTING_ARRIVAL_ATTRIBUTE` the attributes a theme's CSS keys on. Eldra's site router imports the same rule.
- `buildRichTextTree`'s `resolvePrice` may answer `{ text, attrs }` (`RichTextPriceText`, WS-1943): the price's `<span>` gets the `data-*` attributes and `hidden` (others are dropped), so a theme marks it with its text in every currency (`data-eldra-by-currency`) for a site router writing the page in the visitor's. A price answered this way never hides its paragraph, even `hidden`: the router may show it, so the theme hides the sentence with CSS.
- `buildProductLd` takes `moreCurrencies`, the product's offers in every other currency it sells in: `offers` is then a list, one node per currency, the page's own first, so a page built once carries a price for every visitor's currency (WS-1943).
- New client option `previewGatewayUrl`: where reads go while a preview token is enabled, when that is not `gatewayUrl`. Omitted, nothing changes (WS-1931).
- A product card (`ResolvedCard`) carries its product's `slug` when the target has one, so a theme can read the product and price the card in the page's currency: `price` is always the store's own (WS-1719).
- A locale map nested below an entry's top-level fields (a list row's text, a `link` field's labels) resolves to `defaultLocale` when the read names no locale, as the gateway resolves the top-level fields. It took the first locale stored, so a site whose default is not that one (an Icelandic store with English beside it) showed English menus, list rows and link labels at its unprefixed paths (WS-1277).
- A price in a rich-text field edited on the canvas is a chip (`contenteditable=false`, styled like a plain-text field's) rather than editable page text. A click on it, once the field has focus, posts `theme:price-clicked` with the `price` node's `pos` and an empty `token` (WS-1474).
- `isBlockFieldLocalized` follows a data path into a `list` row (`items.0.answer`), as `isBlockFieldSelect` already did, so `EldraRichText` with `api-id` reports a list row's localized rich text with its locale. Before, it reported `locale: null`, Studio refused it, and typing on the canvas did nothing (WS-1474).
- **Priced text edited on the canvas (WS-1474).** New capability `price-tokens-inline`, new messages `theme:price-clicked` and `editor:insert-price`. A field whose stega carries `StegaMeta.parts` (its stored text, each price token with its label) is editable in place once both sides advertise it: focusing it shows each price as a non-editable chip (amber when missing), every edit is posted as stored text with its tokens intact, a chip click posts `theme:price-clicked` (the first click on a written-out price only focuses the field), and `editor:insert-price` inserts a price at the caret. The renderer's writes are held while the field is being edited; a price's new amounts update its chip in place. `OverlayRuntime` gains `setPriceTokensEnabled` and `insertPriceToken`; `StegaPricePart` is exported.
- The preview overlay no longer copies a draft's raw text over a field marked `inline: false` on `editor:content-update`: a field whose price tokens the theme wrote out showed the raw `⟦price#…⟧` in the builder after every edit (WS-1474).
- **Price tokens (WS-1474).** `buildRichTextTree` takes `resolvePrice`: a `price` node renders its written price as a leaf (one position, like a hard break), and a paragraph holding one that cannot be written stays in the tree, `hidden`, so the builder's positions still count it. `StegaMeta.inline: false` marks a field whose page text is not its stored text: the overlay keeps it selectable (`theme:field-clicked`) but never makes it editable in place.
- **`resolveLink` resolves cards (WS-1326).** A child or section link whose `display` is `card` (its
  own, else its section's) carries `card: { image, title, price? }`: the image is the link's own
  `imageUrl`, else the target's (`LinkTargetInfo.image`: a product's thumbnail, a collection's
  image), `price` a product's `LinkTargetInfo.price`. A card with no picture or title resolves as a
  plain link (`display: 'link'`, no `card`); heading, see-all and top-level links carry neither
  `display` nor `card`. `card.price` is in major units, no currency. New type `ResolvedCard`.

- **`resolveLink` resolves `sections` (WS-1321).** A link a theme that declares `tree.sections` is
  served carries `sections: ResolvedSection[]` (`heading`, `headingLink`, `links`, `seeAll`, `display`),
  each link resolved like a child (a section with only a heading link takes its label as the heading); `children` is `[]` then. `linkTargetKeys` walks a link's sections,
  their heading links and see-all links, so their targets are read with the rest. A card's `display`
  and `imageUrl` are carried through on `ResolvedLink`. New types `ResolvedSection` and
  `LinkSectionValue`.

- **`defaultCurrencyOf(commerce)` (WS-1399).** The currency pages are built in: `defaultCurrency` (contract 6.22.0), else the first of a `currencies` list without the store's own currency, else `currency`. `resolveVisitorCurrency` and `offeredCurrencies` take that default as `base`.
- **Currencies (WS-1391).** `SELLING_CURRENCIES`, `currencyForCountry(country)` (one table, country code to selling currency), `countryFromHeader(value)`, `VISITOR_COUNTRY_PATH`, `resolveVisitorCurrency({ base, offered, remembered, country })` (the remembered choice, then the visitor's country, then the store's own currency, each only when offered) and `offeredCurrencies(base, listed)`.
- **`expandReusableLayout(layout, projection, { routeTemplate? })` (WS-1358).** A layout with
  reusable placements in the shape Core's public read serves it: each placement replaced by its
  component, the root taking the placement id and every node inside it the `r` + SHA-256 render id,
  no projection left. Throws what the render would refuse. A draft preview session renders this.
- **`getSiteSetting(path)` reads one of the site's own settings (WS-1394)**:
  `/site/v1/design-tokens` or `/site/v1/theme-messages`, parsed JSON. Outside a session an ordinary
  gateway read; in a draft preview session (`enableSessionPreview`) through the router's proxy like
  the CMS reads, but a setting is not a draft: no `Eldra-Preview: draft` is asked for, the answer is
  not reshaped, and a failure is thrown to the caller only, never reported to `onRequestError`'s
  listeners. Optional on `EldraClient`, so a hand-written client still satisfies it.

- **A draft preview session's answers arrive in the public read's shape (WS-1358).** The
  session client (`enableSessionPreview`) reshapes every CMS answer with the new `asPublicRead`:
  wherever a `reusableComponentProjection` appears (the answer, a list item, a resolved reference
  at any depth), the placements are expanded the way Core's public read expands them, `blocks` put
  in layout order and a node naming a block that does not resolve dropped, and every entry's
  `status` (which the public read does not carry) is dropped. New exports:
  `asPublicRead(value)` and `expandReusableLayout(layout, projection, { routeTemplate? })` (the
  expansion alone, throwing what the render would refuse). A client outside a session is unchanged.

- **`enableSessionPreview({ proxyBase })` (WS-1303).** For a draft preview session on the preview
  router's host: the CMS reads go same-origin to `proxyBase` (the router's `/__eldra/gateway`) with
  `cache: 'no-store'`, `credentials: 'same-origin'` and no credential header, and a CMS answer without
  `Eldra-Preview: draft` is refused (502, `PREVIEW_UPSTREAM_NOT_PREVIEW`). Catalog reads are
  unchanged, and no request carries `X-Preview-Token` once it is on. `EldraClientError` gains
  `errorId` (read from a session read's refusal) and `sessionPreview`. A client that never calls it
  behaves exactly as before.

- **`getTypeScriptDefinitions({ sdkAugmentation })` (WS-434, contract 6.1.0).** `true` sends
  `sdkAugmentation=true`, asking the gateway to append the `declare module '@eldrajs/sdk'` block that
  fills `EldraProductExtensions`, so product extensions are typed. Off by default: without it the
  definitions are plain interfaces with no module declaration.

- **Company facts in `Organization`, alternate names in `WebSite`.** `buildOrganizationLd` takes
  optional `legalName`, `taxID` (the kennitala in Iceland) and `address` (written as a
  `PostalAddress`, left out when every part is empty); `buildWebSiteLd` takes an optional
  `alternateName` list, which Google weighs when it picks a site name.

- **`buildToken` client option (WS-403).** `createEldraClient({ buildToken })` sends
  `X-Eldra-Build-Token` on every read; pass a read-only build token (`eldra_bld_…`, Studio →
  Settings → Developers → Build tokens), never the deploy token. Server and build only.

- **`createAnalytics`, `normalizeAnalyticsProps`, `truncateUtf8`.** Framework-free custom-event layer
  over the Eldra tracker's `window.eldra('event', ...)`: props stringified and cut to the platform's
  limits, events queued (50) until the script loads, a no-op when disabled, `pageview` rejected.
  Behind `useEldraAnalytics` in `@eldrajs/theme-nuxt`.

- New framework-free schema.org JSON-LD builders: `buildProductLd` (`Offer`, or `AggregateOffer` for
  variants at different prices; price rounded to the currency's own fraction digits, list price from
  `compareAt`, GTIN only when valid), `buildBreadcrumbLd`, `buildItemListLd`, `buildOrganizationLd`,
  `buildWebSiteLd` (with a `SearchAction` when given a search path) and `serializeLd` (escapes `<`
  and the two line separators so a value cannot close the script tag), plus `validGtin`, `ldPrice`,
  `ldPlainText` and `applyStructuredDataPolicy` (the opt-out and extender `@eldrajs/theme-nuxt`
  applies). Empty values are omitted, never written. Documented in `docs/theme-seo.md`.
- New framework-free `buildSitemap` (a `urlset`, or a `sitemapindex` with children past the
  sitemaps.org limits; hreflang `xhtml:link` alternates and `x-default`; noindex pages excluded; a
  same-origin canonical as `loc`), `buildRobots` (preview: `Disallow: /`; production: `Allow: /`,
  merchant lines, `Sitemap:`), `buildAlternates` (the head's hreflang set) and their helpers
  (`siteOrigin`, `sitemapLastmod`, `escapeXml`). `@eldrajs/theme-nuxt` feeds them the prerendered
  routes. Documented in `docs/theme-seo.md`.

- New framework-free SEO resolver, `resolveSeo` (and `substituteSeoPattern`, `tidySeoTitle`,
  `renderSeoTitle`, `pickSeoLocale`, the `SeoSetting`/`SeoEntryValue`/`ResolvedSeo` types):
  title, description, share image, canonical, `noindex`, `og:type` and Twitter handle for one route
  from the entry's own `seo` value, the route template's pattern, the site's pattern and the page's
  own title, in that order. `{{dot.path}}` substitution is a single pass, an unknown or empty
  variable becomes empty (never literal braces), and a separator left dangling by an empty variable
  is dropped. Studio's previews run the same function; `src/__tests__/fixtures/seo-vectors.json`
  is the vector file shared with Core and Studio. Documented in `docs/theme-seo.md`.

- New `themeId` helpers, framework-free: `blockApiIdOf(schemaApiId, themeId)` (the wire spelling
  `<themeId>:<apiId>` to the bare block id, stripping only the given theme's own prefix, so
  `catalog:product` and another theme's `starter:hero` pass through) and
  `themeSchemaApiId(blockApiId, themeId)` (the reverse, idempotent), plus `THEME_ID_PATTERN`,
  `RESERVED_THEME_IDS`, `registerThemeId`/`getRegisteredThemeId`. **Breaking:** `registerBlockFields(fields,
themeId)` now requires the theme's own id and registers it, so `isBlockFieldLocalized`,
  `isBlockFieldSelect` (and the select unwrap and stega skip that use it) and a template block's
  entry/placement match resolve a block entry whose `schemaApiId` is `<themeId>:<apiId>`. Bare ids
  keep working. The bridge's `theme:ready` reports `manifestVersion: 2`.

- New subpath, `@eldrajs/theme-core/i18n`, framework-free: `flattenMessages`/`unflattenMessages`
  (nested vue-i18n JSON ↔ the manifest's own flat dotted keys), `mergeMessageCatalogues(themeDefaults,
platform)` (the platform's theme-message overrides win per key; a locale the theme never shipped
  is added whole), and `resolveMessageCatalogue(themeDefaults, platform, orgLocales,
orgDefaultLocale)`, implementing the contract's five-tier per-key fallback to the letter — tier 5
  (`theme(themeDefault)`) always reads the theme's own unmerged default-locale text, never an
  override of it, which is why `themeDefaults` and `platform` are taken separately rather than only
  a pre-merged catalogue — so a build with **no** gateway still produces a full key set for every
  organisation locale from the manifest alone. `isForbiddenLocaleTag`/`sanitizeLocaleMessages` guard
  an untrusted locale tag (`__proto__`/`prototype`/`constructor`) against corrupting an object's
  prototype, shared by every caller instead of each re-implementing the check. `ThemeMessages` and
  the fallback constant `EMPTY_THEME_MESSAGES` are exported types/values. `@eldrajs/theme-nuxt`'s
  module is the one caller today; the starter's `vue-i18n` wiring is next.

- `@eldrajs/theme-core/bridge`'s `BridgePayloads` gains `editor:theme-messages`
  (`{ revision, locales }`, `ResolvedThemeMessagesPayload`): a theme-message override save from
  Studio's "Theme texts" page, handled the same way `editor:design-tokens` is.

- **A `link` field's untranslated sub-fields fall back to the default locale's node, field by
  field.** A `link` field's value is a per-locale record (`{ "en-US": {kind,label,group,children…},
"is-IS": {…} }`), and `createEldraClient` used to take the active locale's node whole (exact
  locale, then language, then the first key) — a column heading set only on the English node
  rendered as no heading at all on every other locale. `createEldraClient` now takes
  `defaultLocale?: string | null` (the organisation's default content locale); when set and the
  default locale's node exists and differs from the chosen one, each field the chosen node leaves
  untranslated (missing, `null`, an empty or whitespace-only string, an empty array or object, or a
  rich-text document with no text) is filled from the default node's value for that field, applied
  recursively — a `children` array that is missing or empty takes the default's whole array, and two
  arrays of the same length merge position by position (the platform's link control mirrors the
  tree across locales, so position n is the same link in both); different lengths keep the active
  locale's own list. `undefined`/omitted (the default) disables the fallback entirely: today's
  behaviour, unchanged. Exported `isTranslatedValue` mirrors the gateway's own rule for a
  localization row, so a theme that needs the same "is this field translated" check has one
  definition to call rather than a second copy that can drift. **This is a minor**: the fallback is
  a repair, but `defaultLocale` is a new public option.

- **A gateway read that answered `429` or `503` is retried instead of failing.** The gateway
  rate-limits a client by requests per minute, which a static build of a real site meets routinely:
  `429 too many requests; slow down and try again` used to surface as a failed route resolution and,
  under `nitro.prerender.failOnError`, as a failed build. `createEldraClient` now repeats an
  **idempotent** request (`GET`/`HEAD`/`OPTIONS` — a `POST` that timed out may well have been
  applied) that answered `429` or `503`, and one whose connection dropped (`fetch failed`,
  `ECONNRESET` and the rest), honouring `Retry-After` in seconds or as an HTTP-date (up to a minute)
  and otherwise waiting `250 ms × 2^attempt` capped at 5 s with jitter, for at most five attempts
  including the first. Configurable as `retry: { attempts, baseDelayMs, maxDelayMs }` on
  `createEldraClient`; `{ attempts: 0 }` is one request and no waiting. Every other status is
  unchanged — a `404` is still a `404` on the first answer, and a preview `401` still reaches
  `onRequestError` immediately, so the editor's preview-token recovery is untouched. A caller's
  `AbortSignal` ends a retry during the wait as well as during the request, rejecting with the
  signal's own reason. A dropped connection is told apart from a **malformed** request by the shape
  `fetch` reports (a known network message, or a retryable `code` on the error or its `cause`): an
  unparseable URL, an invalid header name or a `GET` with a body fails on the first attempt, because
  repeating it can only fail the same way. **This is a minor**: the behaviour is a repair, but
  `retry` is a new public option and `EldraRetryOptions` a new exported type.

- **A route template's trailing parameter may be a catch-all: `/categories/:path*`.** It must be the
  last segment, it matches **one or more** segments, and the parameter's value is the remainder
  joined with `/` and no leading slash (`/categories/billinn/bilstolar` → `path:
"billinn/bilstolar"`). `parseDynamicRoutePattern` reports it as `catchAll: true` and keeps the star
  out of `paramName`, so a template's own `slugField` is still compared against `path`;
  `matchDynamicRoutePattern`/`resolveRoute` match it, and `buildDynamicRoutePath` encodes each
  segment of such a value while keeping the separators (and refuses an empty one — a leading,
  trailing or doubled slash is not a canonical path). Existing single-segment patterns are unchanged,
  and `*` stays forbidden everywhere else: in a static prefix, doubled, or anywhere but immediately
  after the final parameter's name.
- `catalogRouteTarget` recognises `catalog:category` as the `category` kind, beside `catalog:product`
  and `catalog:collection`.
- **`catalog.listCategories` answers the categories again.** `GET /catalog/v1/categories` serves the
  whole tree as a top-level **array** rather than a `{data, meta}` page — it takes no paging — and
  the list normaliser read that as "an object with no `data`", so every category read came back
  empty: a `link` field pointing at a category resolved to nothing, and a build generated no
  category routes, with no error anywhere to say so. A bare array is now read as the list itself,
  reported as one whole final page. The two paged endpoints are unchanged: they answer an object,
  and an object must still carry an array under `data` or the read throws.
- `LinkTargetInfo` gains an optional `path` — a target's canonical path **inside** the route
  template's prefix, without a leading slash. `resolveLink` reads it instead of `slug` when the
  serving template's pattern is a catch-all, because such a route is canonical-only: a leaf slug on
  its own would build a path the site answers with its not-found shell. A target under a catch-all
  pattern that carries no `path` therefore resolves to **no href**, which a theme renders as plain
  text rather than as a link that 404s.

- A page layout's `block` node may carry `locked: true` — the platform sets it on a node created
  from a theme's `pageSeeds[].blocks[].required`, and it is stored on the node. The layout validator
  used to fail the whole document on it as an unknown key, which rendered every page holding one as
  `data-eldra-invalid-layout`; it is now admitted (and type-checked as a boolean). Nothing renders
  differently for it: "the author may not delete this node" is an editing rule, so the normalized
  node is the same one an unlocked block produces.

- The browser's own undo and redo (⌘Z / ⇧⌘Z) now keep working in a field being edited on the canvas
  while the editor saves and echoes drafts back. A renderer re-states a field's whole text as
  `element.textContent = value`, the browser answers that by replacing the field's text node, and the
  undo stack of the contenteditable is bound to that node — so every `editor:content-update`, every
  autosave included, discarded everything the operator had typed from the undo history. In edit mode
  the overlay now filters that write on the fields it has marked: an echo that re-states the text
  already on screen (the renderer's string differs from the live text by the stega payload alone, so
  its own "has this changed?" check could never see that it had not) and an echo that is behind
  keystrokes the editor has not answered yet both write nothing at all, instead of landing and being
  undone a pass later. Anything that really does change the field's text still lands, and a preview
  that is not editing — like a published page — keeps the platform setter untouched.
- Inline canvas editing no longer depends on when the overlay's own `input` handler runs relative
  to the MutationObserver that sees the keystroke land, nor on how long the editor's round trip
  takes. `restoreEditingFocus` answers every characterData mutation in the document, so it can run
  _before_ `onInput` — a single `input` listener anywhere on the page registered ahead of the
  overlay's own puts a microtask checkpoint between the two, and a checkpoint is where queued
  observer records are delivered. It used to re-place the caret from the remembered offset on every
  such pass, which put the caret back in front of the character just typed and, because the next
  record was taken from that moved caret, made every further keystroke insert there too. A caret
  already sitting in the field's own text node is now left exactly where the browser put it, and a
  text difference across a node the record was taken against is read as the operator's newer typing
  rather than something to overwrite.
- An `editor:content-update` is no longer trusted to describe what the operator typed just because
  the field's `theme:text-edited` debounce has flushed: the round trip is bounded by nothing the
  theme controls, and an echo that lands after the next keystroke was posted still carries the older
  draft. A posted value is now held until the editor echoes it back, and only that acknowledgement
  hands the field over — held only while the operator is still editing it in a focused frame, so a
  write the editor refuses cannot own the field indefinitely.

- New bridge message `theme:request-failed` (`{status, path}`) and a new optional
  `EldraClient.onRequestError(listener)` behind it. A preview token is one hash per organization, so
  minting one anywhere else — another browser, another device, a test run — revokes the one a live
  preview is using and the gateway answers every draft read with 401. The editor cannot see that
  answer, so the client now reports a failed request and `startEldraPreview` forwards it; Studio
  mints a fresh token and re-sends `editor:init`, which is both the hand-off and the retry. A
  failure is reported only while the preview token that request carried is still the one the client
  holds, so the editor's own recovery — whose in-flight reads reject against the replaced token —
  does not read as a second failure. `onRequestError` is optional on the interface: a hand-written
  client predating it simply reports nothing, as every client did before.

- Inline text editing on the canvas no longer loses a keystroke or the caret to the editor's own
  echo. A `theme:text-edited` post is debounced, so an `editor:content-update` that arrives inside
  that window carries a draft one keystroke behind the DOM; the overlay used to drop its
  preservation on `acceptExternalUpdate`, let the renderer draw that stale value over the field
  (which replaces the text node the caret lives in, collapsing the caret to offset 0 of the field)
  and then write it a second time in `reconcileExternalDrafts`. A field whose own debounce is still
  armed is now owned by the overlay — the editor cannot have been told about those keystrokes yet —
  so the text and the caret are both put back, and `acceptExternalUpdate` retires the dirty flag
  instead of discarding the record the caret is restored from. An external draft still wins for
  text the editor has actually seen. `restoreEditingFocus` also no longer takes focus while the
  preview frame is not the focused one, the same rule `restoreRichTextSelection` already followed.

- `safeLinkHref` is the same allowlist the platform's write side applies, rule for rule, so a value
  a theme renders is a value an author can save and a value that is stored is a value that renders.
  The cap is 2048 **bytes** rather than UTF-16 units; the whole Cc category counts as control
  characters (C1, U+0080–U+009F, not only C0 and DEL); a `#`, `mailto:` or `tel:` needs something
  after it, since a bare `#` addresses nothing; and an absolute url is tested by its
  `http://`/`https://` prefix plus a host rather than by `new URL(href).protocol`, which accepts
  `https:example.com` and `http:/example.com`, neither of which addresses the host it appears to.

- `resolveLink` returns `label` and `group` exactly as they were authored, markers and all, because
  those are the strings a theme renders and in a Studio preview each carries the invisible payload
  that makes it inline-editable; only the strings a route is derived from (`kind`, the target's
  `_type`/`id`/`slug`, a `kind: "url"` href) are stega-stripped.

- `resolveLink` understands `kind: "none"`, a heading that groups the links under it: it resolves to
  a label and its children and never to an href, so a theme renders it as a heading rather than an
  anchor.

- New `@eldrajs/theme-core/links` entry: `resolveLink(value, context)` turns a `link` field's value
  into `{ href, label, newTab, group, children }` against the site's own pages and route templates —
  a product through the template serving `catalog:product`, a collection through
  `catalog:collection`, a category through `catalog:category`, an entry through the template serving
  its own schema, a page through the page tree, and a `kind: "url"` through the href allowlist. A
  target that is unknown, has no slug, or that no route template serves gives `href: null`, so a
  theme renders the label as plain text rather than a dead anchor; the label is the value's own when
  it has one, else the target's title, else null. `linkTargetKeys(value)` returns the
  `` `${_type}:${id}` `` keys a value names, children included and deduplicated, so a site can read
  its targets in one batch per type. `safeLinkHref(value)` is the kit's single href allowlist — a
  rooted path that is not protocol-relative, an in-page hash, or `https:`/`http:`/`mailto:`/`tel:`,
  stega-stripped, at most 2048 bytes, no backslash and no control characters.

- `EldraCatalogReader` gains an **optional** `listCategories?(query?)`
  (`GET /catalog/v1/categories`), the one read a category link target needs. It is optional so that
  an implementation written against an earlier version — a test double, a custom transport — still
  satisfies the interface; `createEldraClient` provides it, and a reader that does not resolves no
  category targets, which renders those links without a destination exactly as a category no route
  template serves already does.

- Feat: a new theme → editor bridge message, `theme:block-hovered`, reports the block the pointer
  is over — `{ entryId, rect, layoutNodeId?, reusablePlacementId? }`, or `null` once it leaves — so
  the editor can anchor an affordance (an "add block" control on the block's bottom edge) to the
  same geometry the theme already outlines. It is posted when the hovered _block_ changes, not on
  every pointer move inside it, and re-posted whenever the theme's geometry may have moved, so a
  re-post can repeat the rect it last sent. Edit mode only, and gated on the new `block-hover`
  capability: an editor that does not advertise it receives nothing. The theme's own hover outline
  is unchanged.
- Feat: a layout node the author hid at a breakpoint (`style.visible` false there) stays on the
  Studio canvas in edit mode instead of disappearing. The generated layout CSS no longer puts
  `display:none` in the node's own rule: inside that breakpoint's `@media` block it emits
  `.<node>:not([data-eldra-edit-mode]){display:none}` plus
  `.<node>[data-eldra-edit-mode]:not([data-eldra-edit-mode] *){opacity:0.35}`, and the overlay runtime
  sets `data-eldra-edit-mode` on the nodes a framework binding marked `data-eldra-hidden` whenever the
  bridge mode is `edit` (after mount, like every other overlay decoration, so server and client
  render the same DOM). Preview, static generation and the published site never carry the marker, so
  they hide the node exactly as before. The dimming rule's `:not([data-eldra-edit-mode] *)` applies
  the 35 % once per hidden subtree: the marker is on every element carrying the node's class — the
  `display:none` gate is per element, and a binding may put that class on more than one nested
  element — and `opacity`, unlike `display:none`, multiplies through nesting.
- Feat: `hiddenLayoutBreakpoints(style)` returns the breakpoints a layout style hides its node at,
  in `normal, tablet, mobile` order and through the grammar's own inheritance. It is the value of
  the `data-eldra-hidden` attribute a framework binding puts on the layout node, space separated.
  `activeLayoutBreakpoint(width, breakpoints?)` resolves a viewport width to the breakpoint whose
  `@media` block is in force, from the same ranges the CSS is generated with.
  `EDIT_MODE_HIDDEN_OPACITY` is the 35 % the canvas dims a hidden node to.
- Feat: `createOverlayRuntime` takes the theme's `breakpoints`, so it can say which breakpoint the
  viewport is in. Omitted, the kit defaults are used.
- Feat: `theme:block-clicked` and each entry of `theme:blocks-rendered` may now carry
  `hiddenAtBreakpoint: true` — the block's **own** layout node is hidden at the breakpoint the theme
  is rendering at. A block hidden only because an ancestor node is hidden does not carry it.
  Additive and present only when true, so an editor that does not know the field sees
  byte-identical messages.
- Feat: a route-template layout may now hold reusable component placements (`{ id, type: 'reusable', componentId }`) alongside its `template-block` leaves, and
  `createTemplateLayoutRenderModel` takes a `reusableComponentProjection` to expand them with.
  Expansion is the same implementation page layouts use, so a component renders identically
  wherever it is placed: its nodes keep their authored ids and carry `renderId`/`placementId`, and
  a missing, foreign or stale component fails closed with the code a page reports for it. An
  absent projection is an empty one, and a placement may not be the root.
- Fix: a route-template layout may contain `block` nodes. Core serves a template in two shapes —
  the preview read keeps the `reusable` node and the projection, while the **public** read (what
  `resolveRoute` and every prerender see) has already replaced each placement with the component's
  own container of blocks and stripped the projection, exactly as a public page read is expanded
  and redacted. `createTemplateLayoutRenderModel` used to refuse that shape outright, failing every
  public template route carrying a header or footer role closed. A block in a template is held to
  the page block-node rules (closed keys, a uuid `entryId` inside the allowlist, never the root)
  and rendered like a page block; no `template-block` placement is registered for one. Both shapes
  produce the same document, the same stylesheet and the same DOM identity — the preview shape
  additionally carries the `renderId`/`placementId` Studio addresses a placement by.
- Fix: `decodeStega` and `stripStega` now read a payload whose closing delimiter is missing at the
  end of the string. The delimiter is U+FEFF, which `String.prototype.trim()` counts as whitespace,
  so a theme that renders `value.trim()` used to hand the overlay a run that no longer decoded — the
  field stopped being editable in Studio's preview and the invisible characters stayed in the DOM.
  A U+FEFF anywhere else in a value is still only a delimiter when a second one closes the run, so
  text that contains one of its own is untouched. The encoder is unchanged.
- Feat: a route template's `template-block` binding source may now name a list element by index —
  `images.0.url`, `variants.0.price` — alongside the field names it already accepted, so a block
  field can be bound to one item of a list on the route's entry (a product's first image or first
  variant price, or a CMS entry's own list field). A segment is an index only when it is a
  canonical non-negative integer (`0`, `12`); `-1`, `01` and `1a` are field names, and an index
  against a non-array or past the end of a list is not found — the same failure as a binding to a
  key the entry does not have. The `{{ }}` text-template grammar is unchanged: its paths stay
  identifier-only.
- Feat: the gateway client gained `client.catalog` — `getProduct(idOrSlug)`, `listProducts()`,
  `getCollection(slug)` and `listCollections()` over the public catalog endpoints, so a theme can
  render and prerender a catalog-backed route template without a second HTTP client. Catalog
  documents are returned as the gateway serves them: never stega-encoded and never locale-projected
  (they are commerce records, not merchant-authored content, and the gateway resolves their
  translations from the `locale` query), and a list page reports `data: null` as an empty array.
- Feat: `catalogRouteTarget(schemaApiId)` recognises a route template's `catalog:product` or
  `catalog:collection` schema id (stega-stripped, exact match) and returns `'product'` /
  `'collection'` / `null`, so a theme's catalog route template can tell which storefront view to
  render without re-parsing the schema id itself.
- Fix: a resolved catalog reference — a product or a collection a `reference` field points at
  (`{ id, _type: 'collection', slug, … }`, or the depth-0 stub `{ id, _type }`) — is now an opaque
  leaf in both preview walks. `encodeEntryDataStega` no longer stega-encodes the strings inside it
  (a theme block hands that `slug` straight to the storefront, and the invisible characters sent
  the request after a collection nobody has), and `projectEntryDataLocale` no longer mistakes its
  locale-keyed `translations` map for one of the theme's own localized fields and flattens it to
  the active locale.
- Fix: a `block` layout node whose width is measured from its content — `fit-content`, or an
  unset/`auto` width as a flex-row item, or anything but a fixed length inside such a node — no
  longer collapses to 0px. A block's own `@container` root applies inline-size containment, under
  which it has no intrinsic inline size; the generated CSS now turns containment off on that
  block's root (`.<node>>*{container-type:normal}`) and makes every determinately sized container
  node, the document root included, a query container (`container-type:inline-size`), so the
  block measures its content and its container queries resolve against the width of the region
  it sits in. `fit-content`, `fill`, `100%` and fixed lengths all keep their literal meaning; a
  determinate block keeps its own root as the query container exactly as before.
- Fix: a route template's `template-block` node whose `bindings`/`templates` keys were written
  against a field's pre-migration name (before a block bumped its version and renamed that field)
  no longer fails closed with `INVALID_VALUE`. `createTemplateLayoutRenderModel` now resolves such
  a key through the block's declared `renames` — a new, optional `TemplateBlockDefinition.renames`
  map, and the exported `buildTemplateBlockRenames` helper that flattens a block's `migrations`
  array into it — before validating the node, so an un-migrated stored template keeps rendering.
  Core still rewrites the stored bindings on deploy; this is the theme's own tolerance for the
  window before that happens.
- **`buildRichTextTree` takes a `minHeadingLevel` render option**: a floor for every `heading`
  node's rendered tag (`h{max(minHeadingLevel, level)}`, still capped at 6; default `1`, i.e. the
  document's own levels). A page owns its heading outline and a rich-text field does not, so one
  stored document has to be able to render as an h2-and-down section in one block and an h3-and-down
  one in another. Applying it at render time leaves the document untouched — the position stamps and
  every other attribute are identical with and without it. `@eldrajs/theme-vue`'s `EldraRichText`
  exposes it as a prop.
- First release under the `@eldrajs` scope, moved from the private `@eldra/theme-core` package.
- `@eldra/bridge` is now the `@eldrajs/theme-core/bridge` subpath.
- Fix: a `select` field's value from the public/preview read path now arrives as its plain
  string (e.g. `"subtle"`), top-level and nested inside a `list`'s composite item. Previously
  the gateway's resolved `{ value, label }` object leaked into templates unwrapped, and was
  stega-encoded (breaking `===` comparisons) while live-editing. The unwrap only fires for a
  field the theme's manifest registers as `type: "select"` — an ordinary composite field with
  `value`/`label` sub-fields is left untouched. A theme that renders a select field's resolved
  value as visible text (a tone badge, a size label) loses overlay click-to-edit mapping for
  that text, because it is deliberately no longer stega-encoded.
- `EldraClient.encodeEntryDataStega` gained an optional fourth `apiId` parameter, used to skip
  stega-encoding a registered `select` field's resolved value — backwards compatible for any
  existing caller/implementer.
