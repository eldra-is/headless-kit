// `.cjs`, not `.json`, so this budget can carry a real comment (final review I1/item 8):
// size-limit's own config schema rejects unknown JSON keys ("comment" included), so a plain JSON
// file has nowhere to record *why* a limit sits where it does.
module.exports = [
  // Raised from 2.5 kB / 3 kB when the transport grew its retry (`src/retry.ts`):
  // a `429` from the gateway's rate limit is waited out rather than failed, which
  // is what a static build of a real catalogue needs and is worth ~0.7 kB brotlied.
  {
    name: '@eldrajs/sdk — createEldraClient',
    path: 'packages/sdk/dist/index.js',
    import: '{ createEldraClient }',
    // 3.5 kB before `client.forms` (get/submit/confirm/unsubscribe, a 422 read as field messages):
    // about 0.2 kB brotlied, and the client is one object, so an unused method (forms, the campaign
    // landing in `cart.addItem`) is not shaken out. Main's budget: 4.5 kB, raised from 4.25 kB when
    // the cart took one field for a code, several gift cards and several discount codes
    // (`cart.applyCode`, `removeGiftCardEntry`, `removeDiscountEntry`) and the error took the
    // refusal's `errors`. With the business-customer calls on top (B2B: customer.me and locations,
    // the sales-order calls, the idempotency-key check, typed problem `errors`) it measures
    // 4.53 kB. `features.getRegion()` (the organisation's regional format, WS-1277) takes it to
    // 4.73 kB. `features.getStoreAmounts()` (the delivery read behind `⟦store …⟧` price tokens and
    // its threshold mapping, WS-1473) takes it to 5.01 kB; the mapping uses the runtime's own `Intl`
    // for a currency's decimals, so the client still carries no bundled formatter. `siteId` on the
    // site-scoped reads (the route match and its env lookup, WS-1576) takes it to 5.26 kB. The cart's
    // access token (kept on create and recover, sent on every cart call, put in the checkout
    // address; WS-996) takes it to 5.54 kB. `checkout.url()` asking the gateway where the shop
    // checks out (its own checkout domain, read once per organisation; WS-1854) takes it to 5.73 kB.
    // `client.account` (eleven calls on the signed-in shopper's own data) and a relative
    // `apiBaseUrl` resolved against the page's origin (`/_eldra/api`; WS-1903) take it to 6 kB.
    // The account's favourites and the cart merged at sign-in (`account.favourites`,
    // `addFavourite`, `deleteFavourite`, `mergeCart`; WS-1913, WS-1912) take it to 6.12 kB.
    // The account's saved data (`dataEntries`, `createDataEntry`, `updateDataEntry`, `removeDataEntry`,
    // `dataConsentNotice`, `dataTypes`; WS-1954) takes it to 6.23 kB.
    // Several lines at once, the filter fields and the shops (`cart.addItems`, `catalog.listFilterFields`,
    // `features.getLocations`; WS-2671) take it to 6.32 kB.
    limit: '6.4 kB',
  },
  {
    name: '@eldrajs/sdk — responsiveImage',
    path: 'packages/sdk/dist/index.js',
    import: '{ responsiveImage }',
    limit: '1 kB',
  },
  // The platform-held sign-in (`/_eldra/account/*`): login and register URLs, the session read
  // and its validation, sign-out and the company switch (WS-1903). 1.5 kB until the checkout
  // handoff (`checkoutHandoff`, which reads the cart's access token through
  // `createCartAccessTokens`) took it to 1.57 kB.
  {
    name: '@eldrajs/sdk — account session',
    path: 'packages/sdk/dist/index.js',
    import: '{ createEldraAccountSession }',
    limit: '1.65 kB',
  },
  // The postcode and address reads behind address autofill (WS-1933), with their readiness rules.
  {
    name: '@eldrajs/sdk — address lookup',
    path: 'packages/sdk/dist/index.js',
    import: '{ createAddressLookup }',
    limit: '1 kB',
  },
  {
    name: '@eldrajs/sdk — business login helpers',
    path: 'packages/sdk/dist/index.js',
    import:
      '{ createPkcePair, buildAuthorizeUrl, exchangeAuthorizationCode, refreshTokens, buildLogoutUrl, shopIssuer }',
    limit: '1.5 kB',
  },
  // Raised from 4 kB when `responsiveImage` and the media-variant helpers joined the
  // package (`src/image.ts`): ~0.2 kB brotlied on top of the retrying transport. Raised again
  // from 5.2 kB when the product list took the custom field filter `ext`, and from 5.25 kB with
  // the cart's code methods above.
  {
    name: '@eldrajs/sdk — everything',
    path: 'packages/sdk/dist/index.js',
    // 4.5 kB before the image helpers read the `width` and `height` the API gives an image (contract
    // 4.14.0): about 0.08 kB brotlied, and 4.46 kB was already used. Main's budget: 5.5 kB. With the
    // B2B work on top (business login: OIDC with PKCE, `customerHeaders`; the sales-order calls and
    // `isEldraError`) it measures 6.49 kB. `cart.setCurrency` (WS-1391) takes it to 6.56 kB,
    // and `features.getRegion()` (WS-1277) to 6.73 kB. `features.getStoreAmounts()` and
    // `storeAmountsFromDelivery` (price tokens, WS-1473) take it to 7 kB, and `siteId` (WS-1576)
    // to 7.24 kB. The cart's access token and `createCartAccessTokens` (WS-996) take it to 7.48 kB,
    // and the checkout address read behind `checkout.url()` (WS-1854) to 7.7 kB. `client.account`
    // and `createEldraAccountSession` (the platform-held sign-in, its `returnTo` check and session
    // validation; WS-1903) take it to 8.54 kB, and the checkout handoff (`checkoutHandoff`,
    // `withCheckoutHandoff`; WS-1903) to 8.76 kB. The account's favourites and cart merge
    // (WS-1913, WS-1912) take it to 8.88 kB, and sending `ui_locales` as a BCP 47 tag
    // (`toLanguageTag`; WS-1962) to 8.97 kB.
    // `createAddressLookup` and its readiness rules (WS-1933) take it to 9.43 kB.
    // The same saved-data calls (WS-1954) take it to 9.54 kB.
    // The same calls with `cartItemRefusals`, the opening hours (`openingOn`, `openingNow`; WS-2671) and
    // a form's dates and first answers (`formPrefill`, `formDateMin`; WS-2670) take it to 10.79 kB.
    limit: '10.9 kB',
  },
  {
    name: '@eldrajs/rich-text — toHtml',
    path: 'packages/rich-text/dist/index.js',
    import: '{ toHtml }',
    limit: '3 kB',
  },
  {
    name: '@eldrajs/rich-text — safeImageSrc',
    path: 'packages/rich-text/dist/index.js',
    import: '{ safeImageSrc }',
    limit: '200 B',
  },
  {
    name: '@eldrajs/rich-text — everything',
    path: 'packages/rich-text/dist/index.js',
    limit: '6 kB',
  },
  // Each entry is mostly CLDR data for `is` and `en`; the comparator alone must stay small.
  {
    name: '@eldrajs/sdk/format — formatPrice',
    path: 'packages/sdk/dist/format.js',
    import: '{ formatPrice }',
    limit: '38 kB',
  },
  // Price tokens (WS-1474) format through `formatPrice`, so the entry is its CLDR data plus the
  // grammar and resolver (about 1.5 kB of its own).
  {
    name: '@eldrajs/sdk/tokens — resolveTokens',
    path: 'packages/sdk/dist/tokens.js',
    import: '{ resolveTokens }',
    limit: '40 kB',
  },
  // Live value markers (WS-1525): the grammar and the HTML scan alone carry no CLDR data.
  {
    name: '@eldrajs/sdk/live — collectLiveIds',
    path: 'packages/sdk/dist/live.js',
    import: '{ collectLiveIds }',
    limit: '1 kB',
  },
  // The self-hosted site's account and API proxy (WS-1931): server only, no CLDR data, no client.
  // It measures 2.21 kB with the eldra_ token checksum and the key derivation.
  {
    name: '@eldrajs/sdk/server — createEldraGatewayProxy',
    path: 'packages/sdk/dist/server.js',
    import: '{ createEldraGatewayProxy }',
    limit: '2.3 kB',
  },
  {
    name: '@eldrajs/sdk/format — compareIcelandic',
    path: 'packages/sdk/dist/format.js',
    import: '{ compareIcelandic }',
    limit: '1 kB',
  },
  // Dates include the number formatter (shared with the root entry) for the decimal in fractional seconds.
  {
    name: '@eldrajs/sdk/format — date',
    path: 'packages/sdk/dist/format/date.js',
    limit: '70 kB',
  },
  {
    name: '@eldrajs/sdk/format — list',
    path: 'packages/sdk/dist/format/list.js',
    limit: '12 kB',
  },
  {
    name: '@eldrajs/sdk/format — relative-time',
    path: 'packages/sdk/dist/format/relative-time.js',
    limit: '43 kB',
  },
  {
    name: '@eldrajs/sdk/format — display-names',
    path: 'packages/sdk/dist/format/display-names.js',
    limit: '32 kB',
  },
  // The patch around the date and number entries: their data, plus a few hundred bytes of routing.
  {
    name: '@eldrajs/sdk/format/intl — installIcelandicIntl',
    path: 'packages/sdk/dist/format/intl.js',
    limit: '70 kB',
  },
  {
    name: '@eldrajs/vue — RichText, without vue',
    path: 'packages/vue/dist/index.js',
    import: '{ RichText }',
    ignore: ['vue'],
    limit: '6 kB',
  },
  {
    name: '@eldrajs/vue — EldraImage, without vue',
    path: 'packages/vue/dist/index.js',
    import: '{ EldraImage }',
    ignore: ['vue'],
    // 1 kB before `imageSrcset` listed an original wider than `full`: +0.05 kB on 0.95 kB used.
    limit: '1.1 kB',
  },
  {
    name: '@eldrajs/theme-core — everything',
    path: 'packages/theme-core/dist/index.js',
    // SEO, sitemap, structured data, forms and analytics (WS-382–WS-387); storefronts tree-shake what they skip.
    // 32 kB until selling currencies (WS-1391, WS-1399) and draft preview sessions (WS-1303,
    // `enableSessionPreview`, the public-read reshaping) met: 32.34 kB used. Editing priced text on
    // the canvas (WS-1474: the overlay's chip surface, `price-tokens-inline`) takes it to 33.71 kB;
    // opening a written-out price on the first click, to 34.06 kB;
    // the read behind lists of published pages (WS-2665), to 34.71 kB.
    // An article's structured data, and captions kept out of a text's positions (WS-2672), take it to 35.23 kB.
    // A look's token values and the preview's switch of look (WS-2675): 35.4 kB and 2 bytes.
    limit: '35.7 kB',
  },
  {
    name: '@eldrajs/theme-core — overlay runtime',
    path: 'packages/theme-core/dist/overlay.js',
    import: '{ createOverlayRuntime }',
    // 12 kB until priced text became editable on the canvas (WS-1474), which measures 12 kB flat.
    limit: '12.5 kB',
  },
  {
    name: '@eldrajs/theme-core — bridge',
    path: 'packages/theme-core/dist/bridge.js',
    limit: '2 kB',
  },
  // The link resolver, on the same scale as the bridge: a route-pattern parser,
  // a page-path walk and one URL allowlist. A theme imports it on every page
  // that renders navigation, so it has to stay small.
  {
    name: '@eldrajs/theme-core — links',
    path: 'packages/theme-core/dist/links.js',
    limit: '3 kB',
  },
  // The icon data must stay lazy: one static import on this path ships all 6,287 icons (275 kB brotlied).
  {
    name: '@eldrajs/ui — TablerIcon, without vue, tailwind-merge or its lazy chunks',
    path: 'packages/ui/dist/index.js',
    import: '{ TablerIcon }',
    ignore: ['vue', 'tailwind-merge', './tablerIconData-*'],
    // Includes mergeClass's group config, which grows with every utility of the kit's own.
    limit: '3.3 kB',
  },
  {
    name: "@eldrajs/ui — TablerIcon's lazy index, without the data files",
    path: 'packages/ui/dist/tablerIconData-*.js',
    ignore: ['./tabler-icons/*'],
    limit: '2 kB',
  },
  {
    name: '@eldrajs/ui — Button, without vue or tailwind-merge',
    path: 'packages/ui/dist/index.js',
    import: '{ Button }',
    ignore: ['vue', 'tailwind-merge'],
    limit: '6 kB',
  },
  // Raised 60 kB -> 80 kB (final review I1/item 8, plan 3): plan 3 shipped twelve overlay/
  // navigation components (Dialog, Drawer, Lightbox, SearchModal, Toast/Toaster, Tooltip, Popover,
  // Carousel, Tabs/Tab/TabPanel, Breadcrumb, Pagination, LoadMore) behind the one root entry this
  // budget measures. At bb95c35 the real, tree-shaken cost of "import everything" is 67.97 kB —
  // healthy per-component shaking (a `Button`-only import stays ~3 kB, see the row above) means
  // this number is the honest size of the overlay set, not a regression to chase back down.
  //
  // Raised 80 kB -> 88 kB for `FilterPanel`, and only after the per-component shaking check this
  // comment has always prescribed. Measured against the same `dist/` (2026-10-07):
  //
  //   { FilterPanel }               26.21 kB   composes Checkbox, Switch, Chip, Badge, Input,
  //                                            Button, CurrencyInput/UnitInput, RangeSlider, Link
  //   { RangeSlider }                7.25 kB
  //   { Checkbox }                   3.06 kB
  //   { swatchInk, toggleValue }     1.13 kB   the panel's pure modules, with no component at all
  //
  // A consumer importing one leaf still gets a leaf, and a consumer importing the panel pays for
  // the panel rather than for the library — so the 13 kB the "everything" total gained is the
  // honest size of a component that composes a third of the catalogue, not a shaking regression.
  // The same check is what the next jump close to this ceiling should start with, before any
  // further raise.
  // Raised from 88 kB for `@eldrajs/sdk/format`'s Icelandic and English data (~59 kB), which Chrome and Workers lack.
  // Raised from 150 kB for `NavMenu` (148.4 kB without it, 150.9 kB with it).
  // Raised from 152 kB for `NavMenu`'s variant, arrow keys and hover intent (152.16 kB with them).
  // Raised from 153 kB for `Image`'s `zoomOrigin` and `crops` (153.12 kB with them).
  // Raised from 154 kB for `TablerIcon` (its icon data stays lazy, so is ignored here) and `SiteForm` with its `form*` messages.
  // Raised 160 kB -> 172 kB for the wrapper options (Popover, Select/MultiSelect with inside tags and
  // fit-to-width summaries, Toaster's external queue, Pagination, Radio, Button's static tag and `to`,
  // the field chrome on standalone controls): measured at 167.87 kB.
  // Raised 172 kB -> 173 kB for `PhoneInput`'s eight messages and its two utilities' merge groups,
  // the only parts of `@eldrajs/ui/phone` the root entry carries: measured at 172.27 kB.
  // Raised 173 kB -> 175 kB for `Autocomplete`, which reuses `Input`, `useListbox`, `usePopover` and
  // the select panel's classes, so adds only its own SFC and one message: measured at 173.71 kB.
  // Raised 175 kB -> 176 kB for `Lightbox`'s `zoom` (its geometry module, the zoom button and two
  // messages): measured at 175.28 kB.
  // Raised 176 kB -> 178 kB for `NavMenu`'s sections and cards (WS-1321, WS-1362): its section
  // columns, card tiles and their messages: measured at 176.69 kB.
  // Raised 178 kB -> 179 kB for `NavMenu`'s inline drawer motion and safe-area foot, its one current
  // entry, `currentMark` and the described links' names (WS-1277, WS-1464, WS-1468): measured at
  // 177.93 kB, which a CI build had already put 40 B over.
  // Raised 178 kB -> 179 kB for the amount parser and editor `UnitInput` reads every edit with
  // (WS-1390), less the keydown handling it replaced: measured at 178.35 kB.
  // Raised 179 kB -> 180 kB when the two above met in one tree: measured at 179.71 kB.
  // Raised 180 kB -> 181 kB for a loading `Button` (and a pending `LoadMore`) that ignores presses,
  // and radio cards that carry their own focus ring: main measured at 179.996 kB, this at 180.26 kB.
  // Raised 181 kB -> 182 kB for `ProductCard`'s one markup in every currency (WS-1943: its sale
  // badge and sold-in-currency parts, and the sdk's percent-off and sold markers): 180.72 kB before,
  // 181.44 kB with them. `AddressFields` and `useAddressAutofill` (WS-1933) take it to 182.71 kB.
  // Raised 183 kB -> 198 kB for the `DatePicker` family (WS-1995: `DatePicker`, `DateCalendar`, the
  // segmented field, the month, year and time grids, `parseDateText`/`formatDateText` and their
  // messages), with no date library: 182.96 kB before, 195.08 kB with it. Button alone moved
  // 4.59 kB -> 4.71 kB, the English messages it carries; Badge alone stayed at 2.84 kB.
  // Raised 198 kB -> 199 kB for `DateCalendar`'s `week` mode, `weekStatus` column and marked dates
  // (WS-2302): 197.29 kB before, 198.7 kB with them.
  // Raised 199 kB -> 200 kB for `DatePicker` reading a whole date typed on any segment (WS-2498):
  // 198.7 kB before, 199.49 kB with it.
  // Raised 200 kB -> 202 kB for `Menu`, `SegmentedControl`, `ProgressBar`, `Expand`, `ChipGroup`'s one
  // choice and `Notice`'s close button (WS-2565): 199.49 kB before, 201.22 kB with them.
  {
    name: "@eldrajs/ui — everything, without vue or TablerIcon's lazy chunks",
    path: 'packages/ui/dist/index.js',
    ignore: ['vue', './tablerIconData-*'],
    // A form's dates and first answers (WS-2670) and facts on a card (WS-2671) take it to 202.38 kB;
    // a form that follows its address and says why it is refused (WS-2670) to 202.75 kB;
    // a form's texts on a coloured section (WS-2675) to 203.12 kB,
    // with room for the next few fixes.
    limit: '205 kB',
  },
  // A second, narrow budget alongside the "everything" one above: proves a consumer importing one
  // small, leaf component (no overlay stack, no floating-ui, no carousel/toast machinery) still
  // gets real tree-shaking, not just the overlay bundle staying under its own generous ceiling.
  {
    name: '@eldrajs/ui — Badge, without vue or tailwind-merge',
    path: 'packages/ui/dist/index.js',
    import: '{ Badge }',
    ignore: ['vue', 'tailwind-merge'],
    limit: '12 kB',
  },
  // The phone entry (`@eldrajs/ui/phone`). Three rows, because three different things can grow:
  // the component and the list it shares with `Select`; the phone library with its `min`
  // metadata, which is the app's own optional peer; and the flag artwork, which must stay a lazy
  // chunk. A static import of the flags anywhere on the entry's path fails the first two rows.
  // Measured at 29.69 kB (of which the list shared with `Select` is most), 61.27 kB and 38.52 kB.
  {
    name: '@eldrajs/ui/phone — PhoneInput, without vue, the sdk, libphonenumber-js or the flags',
    path: 'packages/ui/dist/phone.js',
    ignore: ['vue', '@eldrajs/sdk', 'libphonenumber-js', './phoneFlagData-*'],
    limit: '31 kB',
  },
  {
    name: '@eldrajs/ui/phone — PhoneInput with libphonenumber-js (min), without vue, the sdk or the flags',
    path: 'packages/ui/dist/phone.js',
    ignore: ['vue', '@eldrajs/sdk', './phoneFlagData-*'],
    limit: '63 kB',
  },
  {
    name: '@eldrajs/ui/phone — the lazy flag chunk',
    path: 'packages/ui/dist/phoneFlagData-*.js',
    limit: '40 kB',
  },
  // The flag entry (`@eldrajs/ui/flag`): the component and the loader only. The artwork is the
  // row above; a static import of it here fails this row.
  {
    name: '@eldrajs/ui/flag — CountryFlag, without vue or the flags',
    path: 'packages/ui/dist/flag.js',
    ignore: ['vue', './phoneFlagData-*'],
    limit: '2 kB',
  },
  // The vue-i18n adapter: one shape per message function, the conversion, and the list join.
  // Measured at 3.83 kB.
  {
    name: '@eldrajs/ui/vue-i18n — everything, without vue, vue-i18n or the sdk',
    path: 'packages/ui/dist/vue-i18n.js',
    ignore: ['vue', 'vue-i18n', '@eldrajs/sdk'],
    limit: '5 kB',
  },
  // Raised 13.5 kB -> 14.5 kB for `FilterPanel`, which is mostly new CSS: a disclosure, five facet
  // shapes, a swatch and its ring, a size tile in four states, a histogram bar and the
  // container-query switch to two colour columns. Measured at 13.63 kB with it, so this keeps a
  // little under a kilobyte of headroom rather than sitting on the number.
  // Raised 14.5 kB -> 16 kB for the same wrapper options' parts and states (inside tags, `Radio`,
  // the Popover and Toaster variants): measured at 15.04 kB (style.css) and 14.64 kB.
  {
    name: '@eldrajs/ui — style.css',
    path: 'packages/ui/dist/style.css',
    limit: '16 kB',
  },
  {
    name: '@eldrajs/ui — components.css',
    path: 'packages/ui/dist/components.css',
    limit: '16 kB',
  },
  {
    name: '@eldrajs/theme-vue — everything, without vue',
    path: 'packages/theme-vue/dist/index.js',
    ignore: ['vue', 'virtual:eldra/blocks', 'virtual:eldra/manifest', 'virtual:eldra/breakpoints'],
    // 32.5 kB until the overlay's price-chip surface (WS-1474) added 0.16 kB over it; 33 kB until
    // `useEldraListingArrival` (WS-2020), with theme-core's mark reader, added 0.04 kB over that; 33.25 kB until
    // a template block that cannot be built was left out instead of blanking the page (WS-2597): 33.38 kB;
    // lists of pages (`usePublishedPages`, WS-2665) take it to 33.91 kB.
    // Lists that leave out or follow the merchant, and captions (WS-2672), take it to 34.8 kB.
    limit: '35 kB',
  },
];
