# Web Studio SDK changelog

`@eldrajs/sdk` is its own package from 0.1.0; entries before that are the versions of
`@eldra-is/vue-ui-components`, where it shipped as the `./sdk` and `./sdk/vite` entry points. This file is
hand-maintained: every change a consumer of the SDK can see gets a line under Unreleased in the same
change, naming the contract version when the contract moved. Release-please writes `RELEASE-NOTES.md`
from commit messages and does not describe the SDK. The contract's own history is `CONTRACT.md` in the
platform repository.

## Unreleased

- **A client with a `siteId` names its website on products and search (WS-2692; contracts 6.67.0 and 6.68.0).** A merchant can limit a product to some of their websites. `catalog.listProducts`, `getProduct`, `listCollectionProducts` and `listFilterFields`, `catalog.search`, `account.favourites` and `cms.resolveEntryList` now send the client's `siteId`, so they leave out what that website does not show; a product limited to other websites is a 404. Without a `siteId`, an organisation with several websites gets only the products every website shows. An older platform ignores it, and a client without a `siteId` sends what it always has.
- **Shops, filters and several lines at once (contract 6.65.0, WS-2671).** `cart.addItems({ cartId?, items })` adds 1 to 50 lines, all or none, and `cartItemRefusals(error)` names the lines a 409 `CART_ITEMS_NOT_ADDED` refused and why. `catalog.listFilterFields()` answers the custom fields products can be filtered by, with labels and bounds; a product list takes `extRange` for a number between two bounds and `stock: true` for `inStock` on each row. `features.getLocations()` answers the places the organisation shows with their opening hours, which `openingOn` and `openingNow` read, and `inventory.availability` takes `{ includeAllLocations: true }`. An older platform answers the new routes with 404 and ignores the new parameters.
- **Dates, help and first answers in forms (WS-2670; contract 6.65.0).** A form field may be a `date` (`YYYY-MM-DD`), carry `helpText` and `prefill`, and be limited by `min`, `max`, `earliest` and `onOrAfter`. `formPrefill(fields, { search, pageTitle })` answers what the marked fields start on, and `isIsoDate`, `formEarliestDate` and `formDateMin` the days a date field takes. `forms.get` asks with `fieldTypes=date`, without which the platform answers a date as `text`. A form from an older platform is unchanged.
- **Several brands in one product filter (WS-2665).** `brandId` on `catalog.listProducts` and `catalog.listCollectionProducts` is sent once for each value, as the gateway declares it. Two brands used to go out as one comma-joined id, which matched nothing.
- **Search finds what the call names (WS-2537; contract 6.63.0).** `catalog.search` takes `schemas`, the API ids of CMS schemas to narrow `CMS_ENTRY` results to. `types` alone decides the kinds found, and a search without `types` finds products only: the shop's search setting in Studio is gone. A storefront that shows categories, collections, brands or CMS entries names them in `types`. The option comes from the generated contract.
- **What a paid order left in the cart (WS-2395; contract 6.60.0).** The cart carries `keptAfterOrder`, `{ at }`, when an order was paid from it and the shopper had changed it while paying: the lines in it are not part of that order. It is on every answer that carries the cart (`cart.get`, the writes, `cart.applyCode`, `account.mergeCart`), absent otherwise, and gone with the shopper's next change. The type is `EldraCartKeptAfterOrder`; run the contract generation against a 6.60.0 gateway to have it. An older gateway never sends it.
- **A listing's price range from the site router (WS-2046).** `@eldrajs/sdk/live` gains `LIVE_LIST_ATTRIBUTE` (`data-eldra-live-list`), `liveListPath(path, query)` and `liveListAttributes(list)`: a page marks a listing with its own catalog read, spelled exactly as the client sends it less the page, the facets switch and the currency, and Eldra's site router writes that read's price facet in the visitor's currency into the page's live data (`lists`), so a price filter needs no read from the browser. `collectLiveIds` names a page's listings too (`LiveIds.list`, with `collectLiveLists`), which `@eldrajs/theme-nuxt` writes into `.eldra/live-ids.json` for the router.

## 0.5.19 — 2026-12-14

- **Saved data on the account (WS-1954; contract 6.54.0).** `client.account.dataEntries()` lists the customer's entries of the shop's data types kept on accounts (`GET /account/v1/data`, `{ items, revealed }`, oldest first; a sensitive value is `{ hidden: true }` unless the sign-in is under 15 minutes old, then offer `loginUrl(returnTo, { reauth: true })`), `createDataEntry({ typeKey, label?, values, consent? })` saves one (201), `updateDataEntry(entryId, { label?, values?, consent? })` changes one (a field left out keeps its value, a null clears it), `removeDataEntry(entryId)` deletes one, and `dataConsentNotice({ locale? })` reads the `{ version, text }` to show beside an unticked box and send back as `consent.noticeVersion`. `client.dataTypes({ usedOn?, locale? })` reads the definitions (`GET /customer/v1/data-types`, contract 6.53.0). Types `EldraAccountDataEntryList`, `EldraAccountDataEntry`, `EldraAccountDataEntryCreateInput`, `EldraAccountDataEntryUpdateInput`, `EldraAccountDataConsentNotice`, `EldraDataTypeList`, `EldraDataType` and `EldraDataTypeListOptions` come from the generated contract; the `DATA_*` refusals are in `EldraAccountErrorId`, with `errors.limit`, `errors.fields` and `errors.reason` typed.

## 0.5.18 — 2026-12-12

- **Address autofill (WS-1933).** `createAddressLookup({ baseUrl?, fetch? })` answers `lookupPostcode(country, code)` (the town of a whole postcode, `EldraPostcodePlace`, or `null`) and `suggestAddresses(country, text)` (the addresses a typed street could be, `EldraAddressSuggestion[]`), from the register the hosted checkout uses. Each answer is kept for the life of the lookup; a failure is asked again and never throws. On a site Eldra's router serves pass `baseUrl: ELDRA_SAME_ORIGIN_LOOKUP_PATH` (`/_eldra`); anywhere else the default, `DEFAULT_ELDRA_LOOKUP_BASE_URL` (the hosted checkout's host, `https://checkout.eldra.app`), answers any origin. `postcodeLookupReady`, `addressSuggestionsOffered` and `addressSuggestionsReady` are the rules for when each is worth asking: a whole Icelandic postcode, and three letters of a street in Iceland, today.
- **Locales with an underscore reach the sign-in page in their language.** `buildAuthorizeUrl`'s `uiLocales` and `createEldraAccountSession().loginUrl`'s `locale` now send `is_IS` as `is-IS`. OIDC's `ui_locales` takes BCP 47 tags, and Keycloak skipped `is_IS`, so the page showed the realm's default language instead of Icelandic.
- **A fresh sign-in for deleting (WS-1958; contract 6.50.0).** `deleteMe()` and `deleteCard(cardId)` are refused with 403 `SHOP_REAUTH_REQUIRED` (`errors.maxAgeSeconds`, 900) when the sign-in is older than 15 minutes, now that a personal login stays signed in for weeks. The person is still signed in. `isReauthRequired(error)` tells that refusal from every other 403, and `loginUrl(returnTo, { reauth: true })` adds `reauth=1`, which asks the sign-in page for a fresh code or password although signed in. `SHOP_REAUTH_REQUIRED` is in `EldraShopErrorId`.
- **A page served in another currency than it was built in (WS-1943).** `./live` gains what a site router needs to write a page built once, in the default currency, in a visitor's: the derived money field `saving` (the compare-at less the price, `liveSaving`); sale markers on the parts of a price shown only on a sale (`liveSaleAttributes`, `data-eldra-sale` and `data-eldra-on-sale`, `liveOnSale`, `parseLiveSaleMarker`); per-currency text on an element (`currencyTextAttributes`, `data-eldra-by-currency`, `parseCurrencyTexts`); a page's price sentences per currency for its `<head>` (`currencySentencesJson`, `parseCurrencySentences`, `CurrencySentence`); and `SERVED_CURRENCY_GLOBAL` (`window.__ELDRA_CURRENCY__`), which the router sets to the currency it wrote the page in. `formatLiveMoney` takes the values' currency as an optional third argument. `collectLiveIds` also collects the ids sale markers name. A sale badge's percentage is marked with `data-eldra-percent-off` (`livePercentOffAttributes`; `livePercentOff` and `percentOffText` are the rule and the text a router writes), and a part shown only when a record is, or is not, sold in the page's currency with `data-eldra-sold` (`liveSoldAttributes`, `liveSoldHidden`, `parseLiveSoldMarker`); `collectLiveIds` reads both.
- **Favourites on the account (WS-1913; contract 6.46.0).** `client.account.favourites()` lists the signed-in person's favourites (`GET /account/v1/favourites`, `{ data }` newest first, each `{ productId, variantId?, addedAt }`; a product the shop no longer sells online is left out), `addFavourite(productId, { variantId }?)` keeps one (`PUT /account/v1/favourites/{productId}`, idempotent) and `deleteFavourite(productId)` takes one off (`DELETE`, also when it was not on the list). A new product on a full list (500) is 409 `ACCOUNT_FAVOURITE_LIMIT` with `errors.limit`, typed through `isEldraError`. Types `EldraAccountFavouriteList`, `EldraAccountFavourite` and `EldraAccountFavouriteInput` come from the generated contract.
- **The account's cart at sign-in (WS-1912; contract 6.46.0).** `client.account.mergeCart({ cartId?, cartToken?, locale? })` calls `POST /account/v1/cart/merge`, acting for the active customer (`X-Customer-Id` in `context.headers`). With `cartId` the account's other cart is merged into the cart on screen, and the client sends that cart's `X-Cart-Token` from the tokens it kept when `cartToken` is left out; without it the answer's `cart` is the account's own cart with a new `accessToken`, which the client keeps as it keeps a new cart's. The answer is `{ cart?, merged, paymentPending, leftOut }` (`EldraAccountCartMerge`, `EldraAccountCartLeftOutLine`; `EldraAccountCartMergeOptions` for the options). `ACCOUNT_FAVOURITE_LIMIT`, `CART_NOT_FOUND`, `CART_ACCESS_DENIED`, `CART_CUSTOMER_UNAVAILABLE`, `CART_CUSTOMER_PRICES_OFF`, `CART_MERGE_UNAVAILABLE` and `CART_PRICES_UNAVAILABLE` are in `EldraAccountErrorId`.
- **Saved cards in My account (WS-1906; contract 6.45.0).** `client.account.cards()` lists the cards the signed-in shopper saved on the payment provider's page when paying signed in (`GET /account/v1/cards`, `{ data }` newest first, `[]` for none; each `{ id, brand, last4, expiryMonth, expiryYear, createdAt }`, with `brand` one of `VISA`, `MASTERCARD`, `AMERICAN_EXPRESS`, `MAESTRO`, `DISCOVER`, `DINERS_CLUB`, `JCB` or `UNIONPAY` for every provider since contract 6.46.0, `''` when unknown, and a field empty or 0 when unknown), and `client.account.deleteCard(cardId)` removes one (`DELETE /account/v1/cards/{cardId}`). Types `EldraAccountCardList` and `EldraAccountCard` come from the generated contract. A removal the provider did not make is 503 `PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE` and the card stays; a card that is not the shopper's or is gone already is 404 `PAYMENT_SAVED_CARD_NOT_FOUND`. Both ids are in `EldraAccountErrorId`.
- **A storefront server key is an Eldra token (WS-1931).** `createEldraGatewayProxy` takes the key as Studio now shows it, `eldra_ssk_…`, the shape of every Eldra token, and checks its checksum, so a mistyped key fails when the proxy is made. The key id and the signing key are derived from it. The earlier `ssk_<hex>:<secret>` form is refused; no key of that form was ever issued.

- **Customer accounts on a site you host yourself (WS-1931).** New entry `@eldrajs/sdk/server`: `createEldraGatewayProxy({ gatewayOrigin, orgId, key, clientIp?, fetch? })` is a Web-standard handler (`Request` in, `Response` or `null` out) that answers `/_eldra/account/*` and `/_eldra/api/*` on your own server the way Eldra's site router does, signed with the shop's storefront server key (issued in Studio), so `createEldraAccountSession()` and the same-origin `/_eldra/api` work on a self-hosted site. It passes the router's request headers and only the `__Host-eldra_session` and `__Host-eldra_pc` cookies, both ways, keeps redirects for the browser, streams bodies and answers `null` for every other path. `routerSigningString` is the string it signs. Runs on Cloudflare Workers, Node 20+, Deno and Bun. Keeping the session yourself with the OIDC helpers is deprecated.
- **The checkout handoff (WS-1903; contract 6.43.0).** `createEldraAccountSession().checkoutHandoff(cartId, { signal? })` asks `POST /_eldra/account/handoff` for a single-use, 60-second code that signs the hosted checkout in as the signed-in shopper for that cart, sending the cart's access token as `X-Cart-Token` (the session client takes `cartAccessTokens`, browser `localStorage` by default, like `createEldraClient`). It answers `null` when nobody is signed in (401), where the host signs nobody in (404) or when the answer carries no code, and rejects with an `EldraHttpError` on any other refusal (409 `ACCOUNT_HANDOFF_CART_NOT_YOURS`, now in `EldraAccountErrorId`). `withCheckoutHandoff(checkoutUrl, code)` puts the code in the fragment of a `checkout.url()` link, keeping its cart token: `#t=…&h=…`, or `#h=…` without one.
- **Customer accounts (WS-1903; contract 6.43.0).** `client.account` reads and changes the signed-in shopper's own data through the router's same-origin `/_eldra/api`: `me()`, `updateMe(patch)`, `deleteMe()`, `addresses()`, `createAddress`, `updateAddress`, `deleteAddress`, `orders({ page, pageSize, kind })` (`kind: 'SALES_ORDER'` lists a business login's sales orders), `order(id)`, `requestPasswordMail()` and `signOutEverywhere()`, with `EldraAccount*` types from the generated contract and the `ACCOUNT_*` refusals in `EldraErrorId`. `createEldraAccountSession()` is the platform-held session at `/_eldra/account/*`: `loginUrl(returnTo, { email?, locale? })` (WS-1910: the shop's hosted sign-in page gets the email prefilled and the page's language, each only when given), `session()` (`EldraAccountSession`, `{ signedIn: false }` for nobody, or `null` where the host signs nobody in: a 404 or an answer that is not the router's JSON), `logout()` and `setActiveCustomer(id)`; a `returnTo` that is not a same-site path is dropped. There is no registration call (WS-1910): a personal login signs in with a code sent to its email, and where the shop's registration is open the first sign-in creates the account; `requestPasswordMail()` for such a login is refused with 409 `ACCOUNT_SIGNS_IN_WITH_CODE`, in `EldraAccountErrorId`. `createEldraClient` takes a relative `apiBaseUrl` (`ELDRA_SAME_ORIGIN_API_PATH`, `/_eldra/api`), resolved against the page's origin, and throws a clear error where there is none.
- **Live value markers (WS-1525).** New entry `@eldrajs/sdk/live`: the `data-eldra-live="<kind>:<id>:<field>"` grammar a prerendered page marks its prices and stock with, so a router can swap in current values at serve time (`liveMarker`, `parseLiveMarker`, `liveMoneyAttributes`, `liveStateAttributes`, `formatLiveMoney`, `collectLiveIds`). `@eldrajs/sdk/format` adds `formatMinorAmount(minor, { currency, locale, narrowSymbol })`, the exact text `@eldrajs/ui`'s `Price` renders, and `currencyMinorDigits`.
- **Price tokens (WS-1474, WS-1473).** New entry `@eldrajs/sdk/tokens`: a price inside any text, `⟦price#a3f EUR=10000 ISK=1500000⟧` (minor units per currency, never converted) or a store setting, `⟦store freeShippingThreshold⟧`. `resolveTokens(text, { currency, locale, storeAmounts, format })` writes each in the shopper's currency and leaves out a sentence whose price has no amount in it, keeping the builder preview's payload; `resolvePriceNode` does the same for a rich-text `price` node. Also `parseTokens`, `serializeToken`, `toMajorUnits`/`toMinorUnits`, and `lengthText`, what a `maxLength` counts (each token as `TOKEN_TEXT_LENGTH`, 10). `features.getStoreAmounts()` reads the free-shipping threshold per currency, the lowest among the active delivery methods (`GET /delivery/v1/provider-account`), as `StoreAmounts`.
- **The organisation's regional format (WS-1277).** `features.getRegion()` answers `{ countryCode, formatLocale, timeZone }` (`EldraOrganizationRegion`, the organisation read's `region`) or `null`: the locale Studio says to format money, numbers and dates with, and the time zone to show them in, independent of the content locale. Validated: a malformed tag, an unknown time zone or a country that is not two letters answers `null`, never a value `Intl` would throw on. `formatLocale` is canonicalised and `countryCode` upper-cased. `EldraOrganizationDetails` carries `region`.
- **A store's default currency (WS-1399; contract 6.22.0).** `EldraOrganizationCommerce` carries `defaultCurrency`, what pages are built in and a visitor starts in. A store may turn its own currency off: `currency` stays ISK, and `currencies` then leaves it out.
- **Selling in more than one currency (WS-1391; contracts 6.19.0, 6.20.0, 6.21.0).** `createCurrencyPreference()` keeps the currency a visitor picked (`read`, `remember`, `forget`; `localStorage` `eldra.currency`); `cart.setCurrency(cartId, currency)` changes a cart's currency (`PUT /shopping-cart/v1/cart/{cartID}/currency`); `catalog.getProduct` takes `currency`; `EldraOrganizationCommerce` carries `currencies` (what the storefront may offer, the store currency first); `paymentProviders` on the organisation is typed as `EldraOrganizationPaymentProvider[]`, each with the `currencies` it takes (missing means ISK only).
- **A 3840 px image variant, `uhd`.** A full-width image on a high-density screen wants about 3840 px, and
  `full` stops at 2560. `imageSrcset` now lists `…/uhd 3840w` after `full`, `imageVariantFor` falls back to
  `uhd` instead of `full`, and the original is listed only when it is wider than 3840 px.
  `ELDRA_IMAGE_VARIANT_WIDTHS` and `EldraImageVariant` carry it. It needs the media host that serves `uhd`.
- **Removed: the checkout summary types.** `EldraOrderPreview`, `EldraOrderPreviewGiftCard` and
  `EldraOrderPreviewDiscountCode` are no longer exported. They typed `POST /order/v1/preview`, which the SDK
  never had a method for: delivery choice, the order summary, order creation and payment belong to the hosted
  checkout, and the SDK stops at the cart and the handoff to it (`checkout.url`). A storefront reads a cart with
  its codes and cards applied from `cart.get` (`discountCodes`, `giftCards`, `totals`, `amountDue`). If you
  imported one of these types, declare the shape you read locally.
- **Several discount codes on one cart (contract 6.9.0).** `applyDiscount` and `applyCode` (as `DISCOUNT`) now add
  a code after the cart's codes instead of replacing it; each applies to what the codes before it left. Three new
  409 refusals leave the cart as it was: `CART_DISCOUNT_NOT_COMBINABLE` (the code and one on the cart cannot be
  combined; `errors.blockingCode` names the one on the cart), `CART_DISCOUNT_CODES_LIMIT_REACHED` (`errors.limit`, 6) and `CART_DISCOUNT_ALREADY_APPLIED`. `EldraHttpError` gains `errors`, the problem's `errors` object when the
  body carries one. The cart carries `discountCodes` (`{code, amount}` in the order added; the type is
  `EldraCartDiscountCodeEntry`); `cart.removeDiscountEntry(cartId, code, options?)` removes one code and
  `removeDiscount` now removes every code. `applyDiscount`'s `applied` reads `discountCodes` (falling back to
  `discountCode` from an older gateway), so a second code reports `true`. The order read
  carries `discountCodes` (`EldraOrderDiscountCode`). The cart's and the order's
  `discountCode` are deprecated in the contract: it answers them for one more version. The contract fixtures are
  regenerated from 6.9.0.
- **Several gift cards on one cart (contract 6.8.0).** A cart holds any number of gift cards beside its discount
  code: `applyGiftCard` and `applyCode` now add a card after the others instead of replacing one, and the same card
  again is 409 `CART_GIFT_CARD_ALREADY_APPLIED`. The cart carries `giftCards` (`{entryId, last4, balance, applied,
amountDue}` in the order applied; the type is `EldraCartGiftCardEntry`) and the cart-wide `amountDue`.
  `cart.removeGiftCardEntry(cartId, entryId, options?)` removes one card; `removeGiftCard` now removes every card.
  The cart's `giftCard` and `EldraCartGiftCard` are deprecated: the contract answers them for one more
  version. The contract fixtures are regenerated from 6.8.0.
- **One code field (contract 6.7.0).** `cart.applyCode(cartId, code, options?)` applies a gift card or a discount
  code from one input and answers the cart with `appliedAs` (`GIFT_CARD` or `DISCOUNT`); the type is
  `EldraCartAppliedCode`. A code that is neither is 404 `CART_CODE_INVALID`. `applyDiscount` and
  `applyGiftCard` stay.
- **The shared SEO value on catalog reads (contract 6.6.0).** A product's, category's, collection's and brand's
  `seo` now carries `canonicalUrl`, `ogTitle`, `ogDescription`, `imageAssetId`, `imageUrl` and `noindex` beside
  `title` and `description`: the shape a CMS entry's `seo` field has. Types only; the contract fixtures are
  regenerated from 6.6.0. A product card (the product list and a collection's products) carries `seo` with
  `canonicalUrl` and `noindex` only, which the theme's sitemap reads.
- **Brands and gift cards (contract 6.4.0).** `catalog.listBrands(options?)` reads the shop's active brands
  (`[]` for none) and `catalog.getBrand(slug, options?)` one of them (404 `CATALOG_BRAND_NOT_FOUND` otherwise);
  `cart.applyGiftCard(cartId, code, options?)` and `cart.removeGiftCard(cartId, options?)` put a gift card on the
  cart and take it off, answering the cart (its `giftCard {last4, balance, applied, amountDue}`). A refused card
  is an `EldraHttpError` with the contract's `errorId` (`CART_GIFT_CARD_INVALID`, `CART_GIFT_CARD_EXHAUSTED`,
  `CART_DISCOUNT_TOO_MANY_ATTEMPTS`, `CART_GIFT_CARD_UNAVAILABLE`). New types `EldraBrand` and `EldraCartGiftCard`.
  A product's `brand` and `seo`, a variant's `regularPrice`, `priorPrice` and `discount`, a card's `priorPrice`
  and `discountLabel`, a cart line's `salePrice` and the list filter `brandId` need nothing new: they come from
  the generated contract. Needs a gateway on contract 6.4.0 or later.

- **Typed product extensions (WS-439, contract 6.1.0).** `EldraProductDetails.extensions` is keyed by
  the apiId of each CMS schema that extends products, and its type is the new, initially empty
  `EldraProductExtensions` registry. The CMS types the Vite plugin writes now fill it in (`eldra-theme types` writes the
  same augmentation, for `@eldrajs/sdk`; both ask the gateway for it with `sdkAugmentation=true`, so any other
  consumer of `/cms/v1/typescript-definitions` gets plain interfaces with no `declare module`), so `product.extensions?.clothing?.material` type-checks; before generation it is
  `{}`, not `unknown`. If you set the plugin's `sdkImport`, the augmentation in `cms-types.ts` names that import;
  `eldra-theme types` has no such option and always targets `@eldrajs/sdk` (`--no-sdk-augmentation` leaves the block out).
  Needs a gateway on contract 6.1.0 or later to return `extensions`.

- **`installIcelandicIntl()` (new entry `@eldrajs/sdk/format/intl`)** — Icelandic for code that calls
  `Intl` itself (date pickers, vue-i18n, chart libraries). Where the runtime has no Icelandic data,
  it patches `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Number.prototype.toLocaleString` and
  `Date.prototype.toLocale{,Date,Time}String` so Icelandic requests use this package's data; every
  other locale stays with the runtime. Opt-in, nothing runs on import; `{ force: true }` patches
  runtimes that have Icelandic too (use it on both sides of a server render), and the function the
  installing call returns restores the runtime; a repeat call is a no-op. Only dates in a UTC zone
  are patched; a date in another zone, the runtime's default included, stays with the runtime.

- **Campaign attribution (WS-546, contract 5.4.0).** `captureCampaignAttribution(url?)` keeps a
  landing URL's `utm_source`, `utm_medium`, `utm_campaign` and `utm_id` (as `campaignId`, only when
  it is a uuid) in `localStorage` for 30 days, replacing an earlier landing whole; nothing else, and
  nothing outside a browser. Each tag loses control characters and is cut to 100 characters; a tag
  holding `@` is dropped, since it may be an email address. `cart.addItem` sends it as `attribution`
  with every add, which needs a gateway on contract 5.4.0 or later. New: `readCampaignAttribution()`,
  `clearCampaignAttribution()`, the `EldraCampaignAttribution` type and the client option
  `campaignAttribution` (`{ storage }`, or `false` to send none). Nothing clears it automatically.

Business customers (B2B), for the next release after 0.4.3. Every entry below needs a gateway
serving public contract 6.15.0 (core merged main's 6.14.0 first).

- Contract 6.15.0. Business login: `shopIssuer`, `ELDRA_SHOP_CLIENT_ID`, `createPkcePair`,
  `pkceChallenge`, `buildAuthorizeUrl`, `exchangeAuthorizationCode`, `refreshTokens` and
  `buildLogoutUrl` (OIDC authorization code with PKCE against the shop realm, `EldraOidcError` on
  failure), `bearer(accessToken)`, and `customer.me(context)` for the signed-in business customer
  and their company memberships (`GET /customer/v1/me`). The token is passed
  per call in `context.headers`. `EldraCustomerMe`, `EldraShopUser` and `EldraCustomerMembership`
  are derived from the generated contract like every other response type. `refreshExpiresAt` is
  `undefined` when the server sends no `refresh_expires_in`. See `docs/business-login.md`.
- `buildAuthorizeUrl` takes an optional `uiLocales` (a BCP 47 tag or a list, most preferred
  first), sent as the OIDC `ui_locales` parameter so the shop login pages use the storefront's
  language. No contract change.
- Customer prices (contract 6.15.0): catalog product, list and collection-product reads and cart
  writes accept a signed-in token and `X-Customer-Id` per call in `context.headers`. Priced
  variants carry `listPrice`, list items carry the customer's `minPrice` and `maxPrice`, and priced
  responses have no `compareAtPrice`. `customerHeaders(accessToken, customerId?)` builds the
  headers. Priced responses are `Cache-Control: private, no-store`. See `docs/customer-prices.md`.
- Customer carts (contract 6.15.0): cart and order error ids `CART_CUSTOMER_MISMATCH` (also on a
  signed-in read), `CART_SIGN_IN_REQUIRED` (a guest may still remove a line),
  `CART_CUSTOMER_PRICES_OFF`, `ORDER_CUSTOMER_PRICES_OFF`, `CART_DISCOUNT_NOT_FOR_CUSTOMER_PRICES`,
  `CART_PRICES_UNAVAILABLE`. Every cart answer is `private, no-store`; binding drops the discount
  code; list items carry `listPrice`. The docs explain tracking the binding and moving the cart.
- Customer carts (contract 6.15.0): an archived or unknown company answers 409
  `CART_CUSTOMER_UNAVAILABLE` on cart writes and 409 `ORDER_CUSTOMER_UNAVAILABLE` on order create and
  preview; treat them like `*_CUSTOMER_PRICES_OFF`. A bound
  cart shows the prices stored when lines were added, and the order re-prices, so show the order
  preview total before payment. No change to the generated contract.
- Sales orders and delivery locations (contract 6.15.0) for a signed-in business customer's active
  company: `customer.locations(context)` (`GET /customer/v1/locations`, answered as the `{ data }`
  envelope like every other list, the default first, `data` `[]` for none), `salesOrders.preview(input, context)`, `salesOrders.create(input, { idempotencyKey },
context)`, `salesOrders.list(options, context)` and `salesOrders.get(id, context)`. `create`
  requires the idempotency key (1 to 255 printable ASCII characters, no spaces) and rejects with
  `EldraIdempotencyKeyError` (a `TypeError`) without a usable one, sending nothing. Catch that class,
  not every `TypeError`: a lost connection is a `TypeError` too and is retried with the key. Keep the key across
  retries (a 502, a 503 or a timeout may follow a placed order, and the same key replays it) and
  mint a new one when the cart or the form changes. Types derived from the contract:
  `EldraCustomerLocationList`, `EldraCustomerLocation`, `EldraSalesOrderPreview`, `EldraSalesOrderPreviewLine`,
  `EldraSalesOrderCredit`, `EldraSalesOrder`, `EldraSalesOrderLine`, `EldraSalesOrderWarning`,
  `EldraSalesOrderDelivery`, `EldraSalesOrderStatus`, `EldraSalesOrderList`,
  `EldraSalesOrderListItem`, `EldraSalesOrderListOptions`, `EldraSalesOrderPreviewInput`,
  `EldraCreateSalesOrderInput`. `EldraSalesOrderCredit` carries `creditCurrency` when the company's
  credit is kept in another currency than the order's. Warnings on create:
  `SALES_ORDER_STOCK_NOT_SET_ASIDE`, `SALES_ORDER_PAYMENT_NOT_RECORDED` (the order stands). See
  `docs/sales-orders.md`.
- Error ids are typed: `EldraHttpError.errorId` is `EldraErrorId`, the known `EldraShopErrorId` and
  `EldraSalesOrderErrorId` values or any other string. New with sales orders: `CUSTOMER_BLOCKED`,
  `SALES_ORDER_CREDIT_LIMIT_EXCEEDED`, `SALES_ORDER_CREDIT_CURRENCY_MISMATCH` (the supplier blocks
  over-limit orders and keeps the credit in another currency; do not retry),
  `SALES_ORDER_CREDIT_CHECK_UNAVAILABLE`,
  `SALES_ORDER_CART_NOT_BOUND`, `SALES_ORDER_CART_EMPTY`, `SALES_ORDER_TOO_MANY_LINES`,
  `SALES_ORDER_LINE_INVALID`, `SALES_ORDER_CART_ALREADY_ORDERED`, `SALES_ORDER_LOCATION_UNKNOWN`,
  `SALES_ORDER_TERMS_UNAVAILABLE`, `SALES_ORDER_CART_UNAVAILABLE`,
  `SALES_ORDER_IDEMPOTENCY_KEY_REQUIRED`, `SALES_ORDER_NOT_FOUND`, `SALES_ORDER_UPSTREAM_REFUSED`
  (502: the supplier's order service refused the platform; never sign the person out over it), and
  the reused `ORDER_CUSTOMER_UNAVAILABLE`, `ORDER_CUSTOMER_PRICES_OFF`, `ORDER_PRODUCT_UNAVAILABLE`,
  `ORDER_PRICES_UNAVAILABLE`, `ORDER_IDEMPOTENCY_CONFLICT`. `EldraHttpError.errors` carries the
  problem's details, such as `salesOrderId` on `SALES_ORDER_CART_ALREADY_ORDERED` and `variantId`
  on `SALES_ORDER_LINE_INVALID`. `isEldraError(error, id)` narrows an unknown error to one refusal
  and types its `errors` from `EldraProblemErrors` (`SALES_ORDER_CART_ALREADY_ORDERED`,
  `SALES_ORDER_LINE_INVALID`, `ORDER_PRODUCT_UNAVAILABLE`, `SHIPPING_CART_NOT_EXPORTABLE`).
- New required interface members: `EldraClient.salesOrders` and `EldraCustomerClient.locations`. Code
  that only calls the client is unaffected; code that implements these interfaces itself (a mock or a
  wrapper) must add them.

## 0.3.2 — 2026-10-22

- **Images use the size the API gives them (contract 4.14.0).** `EldraImageSource` accepts the
  `width` and `height` an image object now carries (its pixels as displayed). `imageSrcset` stops at
  that width unless `originalWidth` is passed, and `responsiveImage` sets `width`/`height` to the
  `src` variant's own size (the original scaled to the variant, never enlarged) when neither
  `width`/`height` nor `aspectRatio` is given; both of those still win. An image without them
  behaves as before.

- **`imageSrcset` lists the original when it is wider than `full`.** When the original's width is
  known (the API's `width`, or `originalWidth`) and above 2560 px, the `srcset` ends with
  `…/original <width>w`, so a zoomed crop that needs more than 2560 px is sharp. The original is
  served as uploaded, so a browser picks it only when no variant is wide enough. Never for HEIC,
  which most browsers cannot show as uploaded. A narrower original still ends the list at its own
  width.

## 0.3.1 — 2026-10-19

- **`buildToken` client option (WS-403).** When set (a string or a function returning one), every
  request carries `X-Eldra-Build-Token`, a read-only build token (`eldra_bld_…`, created in Studio → Settings → Developers → Build tokens),
  so the gateway can give a theme build's reads their own rate-limit bucket. Server and build only;
  omitted or empty sends no header. Never pass the site deploy token. Pass it from server-side code
  only; an SSR server that sends it on every visitor request shares the organisation's build budget.

## 0.3.0 — 2026-10-18

- **`EldraFormDefinition.consentText` (WS-386, contract 4.13.0).** A form that subscribes the
  visitor now publishes the consent sentence per locale, with the shop name already filled in
  (`consentText?: EldraFormLocalized`, present only when `kinds` contains `subscribe`). Show it
  beside the submit button as escaped plain text; the platform records it as the proof of consent
  (followed by the labels of any ticked `consent` fields). No new submit field and no checkbox.

- **Forms are gated by the `FORMS` feature, and mailed links go to the web gateway (WS-386,
  contract 4.12.0).** `client.forms` no longer needs `PAGE_BUILDER`: the organisation's new `FORMS`
  feature switches on form reads and submissions, so a headless app with no theme or page builder
  can use them (its origin must be a registered storefront origin). The confirm and unsubscribe
  links in form mails now point at the web gateway's own page rather than the storefront's domain;
  nothing changes for `confirm(token)` and `unsubscribe(token)`. No SDK code change.

- **`EldraFormFieldType` gains `number` and `url` (WS-386, contract 4.11.0).** The two types Core
  accepts besides the earlier set from contract 4.11.0 on; both carry text the platform validates
  (a finite number, with a decimal comma stored as a point, and an absolute http(s) URL).

- **`client.forms.confirm(token)` and `unsubscribe(token)` POST (WS-386, contract 4.10.0).** The
  emailed confirm and unsubscribe links no longer act on a `GET`: Core answers a `GET` with a small
  HTML page whose button posts the token back, so a mail scanner that prefetches the link confirms
  and unsubscribes nobody. The two methods now `POST` the same paths with the token in the query and
  still resolve `{ status }`; confirming or unsubscribing twice is a success. Needs a gateway at
  contract 4.10.0 or later (the `GET` JSON answer of 4.7.0 to 4.9.0, never released, is gone).

- **`client.forms`: the site-forms API (WS-386).** `get(key)` reads a form definition,
  `submit(key, { values, locale, pagePath, turnstileToken?, hp? })` posts a submission and
  `confirm(token)` / `unsubscribe(token)` finish a subscriber's emailed links. A `422` resolves as
  `{ status: 'invalid', errors, form }` (field-keyed, ready for `apiErrors`) rather than throwing;
  `404`, `413` and `429` reject with `EldraHttpError`. New types `EldraFormDefinition`,
  `EldraFormField`, `EldraFormSubmitInput`, `EldraFormSubmitResult` and friends, hand-written like
  `EldraPlatformConfig`. Needs a gateway at contract 4.4.0 or later.

## 0.2.9 — 2026-10-12

- **Icelandic formatting that prints the same on every runtime: `@eldrajs/sdk/format`.**
  `numberFormat`, `formatPrice` and `comparator`/`compareIcelandic`, plus `./format/date`,
  `./format/list`, `./format/relative-time` and `./format/display-names`. Icelandic and English come
  from the package's own CLDR 48.2 data, so Chrome and Cloudflare Workers, which lack it, print what
  Node and Safari do; every other locale goes to the runtime's `Intl`. Dates are UTC. No new
  runtime dependency: the formatjs code is bundled.

## 0.2.8 — 2026-10-10

- **A request that answered `429` or `503` is retried instead of failing.** The gateway rate-limits a
  client by requests per minute, which a static build of a real catalogue meets routinely. The
  default `fetch` transport now repeats an **idempotent** request (`GET`/`HEAD`/`OPTIONS` — never a
  `POST`, which may already have been applied), and one whose connection dropped (`fetch failed`,
  `ECONNRESET` and the rest), honouring `Retry-After` in seconds or as an HTTP-date (up to a minute)
  and otherwise waiting `250 ms × 2^attempt` capped at 5 s with jitter, for at most five attempts
  including the first. Configurable as `retry: { attempts, baseDelayMs, maxDelayMs }` on
  `createEldraClient` (`EldraRetryOptions`); `{ attempts: 0 }` is one request and no waiting. Every
  other status is unchanged, and a consumer-supplied `httpClient` is left alone — the retry belongs
  to the transport, and a replaced transport is the consumer's own. A caller's `AbortSignal` ends a
  retry during the wait as well as during the request, rejecting with the signal's own reason. A
  dropped connection is told apart from a **malformed** request by the shape `fetch` reports (a known
  network message, or a retryable `code` on the error or its `cause`): an unparseable URL, an invalid
  header name or a `GET` with a body fails on the first attempt, because repeating it can only fail
  the same way. **This is a minor**: the behaviour is a repair, but `retry` is a new public option
  and `EldraRetryOptions` a new exported type.

## 0.2.7 — 2026-10-09

- `analyticsTrackerScript`'s documentation no longer says events always reach the gateway; with
  `eventOrigin` set they go to that first-party proxy.

## 0.2.6 — 2026-10-08

- Responsive images: `responsiveImage` returns `src`, `srcset`, `sizes`, `width` and `height` for
  an `<img>` from any media URL or object the API returns; `imageSrcset`, `imageUrl`,
  `imageVariantFor`, `isEldraImage` and `ELDRA_IMAGE_VARIANT_WIDTHS` are the parts. A bare media
  URL serves 800 px, so a storefront rendering it as-is was soft on wide screens. External URLs
  and formats the host does not resize come back unchanged. See `docs/images.md`.

## 0.2.5 — 2026-09-25

- `analyticsTrackerScript` builds the analytics tracker `<script>` attributes from the same
  configuration as the client, so the script comes from the gateway the site reads from. Events go
  there too, unless `eventOrigin` names a first-party proxy to send them through.

## 0.2.4 — 2026-09-23

- `checkout.handoffUrl` defaults to the hosted checkout at `https://checkout.eldra.app` (exported
  as `DEFAULT_ELDRA_CHECKOUT_URL`) when the client uses the default API base URL, so a production
  storefront no longer needs a checkout URL setting. `checkoutUrl` and the `ELDRA_CHECKOUT_URL` env
  keys still override it; a client on any other gateway must still name its checkout.

## 0.2.3 — 2026-09-23

- `EldraHttpError.errorId` carries the problem's specific reason, such as `CART_NOT_FOUND` or
  `CART_INSUFFICIENT_STOCK`. The docs told you to branch on `code` for these, but the gateway puts
  them in `errorId`; `code` is only the category (`NOT_FOUND`, `CONFLICT`) and is unchanged.

## 0.2.2 — 2026-09-20

- Restore `previewToken` on the SDK client and Vite generator after the move from
  `vue-ui-components`. Accepts a string or callback and sends `X-Preview-Token`; the generator
  forwards it to both type endpoints without embedding it in generated files.

## 0.2.1 — 2026-09-16

- The Vite plugin writes `.eldra/web-studio/` beside the nearest `package.json` instead of Vite's
  root; on Nuxt 4 the root is `app/`, and the folder landed there. A relative `outDir` is resolved
  the same way.
- A fetch the plugin skips — gateway down, unknown organisation id, wrong URL — is now a build
  warning naming what was skipped and why; it was silent. `generateEldraFiles` returns what it
  wrote and what it skipped.

## 0.2.0 — 2026-09-16

- **Breaking.** The SDK no longer ships response types. The Vite plugin — now `eldra()`, was
  `eldraCms()` — generates `contract.ts` from your gateway's `/api/public/openapi.json` next to the
  CMS types, and it augments the SDK's `EldraContract` so every method is typed against the gateway
  you build against. Without it, responses are `unknown` and request bodies and queries are plain
  objects; name the type at the call site. `ELDRA_CONTRACT_VERSION` moved into the generated file.
  `openapi-typescript` is a dependency of the `./vite` entry.

## 0.1.0 — 2026-09-15

- Contract snapshot 2.4.0. `inventory.availability` items no longer need a `locationId`: `EldraStockAvailabilityInput.locationId` is optional, and an omitted one is answered by the organisation's default inventory location, the same resolution the cart's reservation uses; the response still names the location that answered. A storefront needs no location id in its configuration any more.
- Contract snapshot 2.3.0. `PUT /shopping-cart/v1/cart/{cartID}/discount` refuses a code whose redemption limit is reached with 409 `CART_DISCOUNT_EXHAUSTED`, distinguishable from the 404 every other refusal keeps; a code that runs out while on a cart stops reducing it on the next read. No path or field changed, so no type changed; `ELDRA_CONTRACT_VERSION` is the only visible difference.
- Contract snapshot 2.2.0. The gateway renamed the thirty schemas whose names began with `._`: `._WebCart` is now `shoppingcartweb_WebCart`, `._CreateOrderResponse` is `orderweb_CreateOrderResponse`, `._OrderResponse` is `orderweb_OrderResponse`, `._PayOrderInBody` is `PayOrderInBody`, and the duplicated `._CollectionItem` and `._WebGuestBooking` folded into `dto_CollectionItem` and `handler_WebGuestBooking`. Nothing on the wire changed. The SDK's exported types (`EldraCart`, `EldraOrder`, `EldraContractPaths`, …) are derived from paths and resolve to the same shapes; only code that imports `contract/v1.ts` directly and names a schema sees the new names.

## 1.67.0 — 2026-09-10

- Contract snapshot 2.1.0 (6bae4dc). `orders.recover` now also answers `cartId`, absent when nothing could be added, and `unavailable`, the lines the shop no longer sells; orders carry `recoveredFromOrderId`; the organisation's settings carry `checkoutRecoveryUrl`.

## 1.66.1 — 2026-09-09

- Contract snapshot 2.0.0 (ddfbe5c). `POST /payment/v1/pay-order/{orderId}` requires the `X-Order-Token` header, the only type change; the SDK does not call that route, the hosted checkout does. The contract's behavioural changes in 2.0.0 (request limits on order creation, `ORDER_IDEMPOTENCY_CONFLICT`, `CART_NOT_FOUND` for an unknown `cartId`, `CART_DISCOUNT_TOO_MANY_ATTEMPTS`, rate limits) are in `CONTRACT.md`, not in the types.
- Contract snapshot 1.2.0 (7ed087e). Products, product list items and the cart carry `requiresShipping`, the only type change; order creation refuses `ORDER_SHIPPING_REQUIRED` for a cart that needs delivery and has none.
- Both snapshots landed as `chore(sdk)` commits, so release-please's notes for 1.66.1 do not mention them.

## 1.66.0 — 2026-09-09

- Contract snapshot 1.1.0 (e4185ed). Public delivery provider accounts carry `shippingPrice`, `freeShippingThreshold` and `currency`; organisation details carry `commerce` with `currency`, `taxInclusivePricing` and `defaultTaxRate`; orders carry `shippingAmount`.

## 1.65.0 — 2026-09-09

- Types come from the public storefront contract (snapshot 1.0.0, c4be48e): `contract/web-gateway.v1.json`, the generated `contract/v1.ts`, `ELDRA_CONTRACT_VERSION`, and the `EldraContractResponse`, `EldraContractBody`, `EldraContractQuery` and `EldraContractPaths` helpers. Catalog methods default their response type to the contract type and keep the generic override.
- New: `client.cart` (`addItem`, `get`, `updateItem`, `removeItem`, `applyDiscount`, `removeDiscount`), `client.orders` (`get` with the one-time access token, `recover` from a link token), `client.checkout.handoffUrl`, `client.inventory.availability`, and on `client.catalog`: `listCategories`, `listCollections`, `getCollection`, `listCollectionProducts`, `search`.
- `EldraHttpError.code` carries the gateway's problem code, such as `INSUFFICIENT_STOCK`.
- `createCartSession` and `createOrderAccessTokens` persist the cart id and the order tokens without throwing when storage is unavailable.
- `pnpm sdk:contract`, `sdk:contract:check` and `sdk:typecheck`; the pr-check workflow runs lint, the contract check, the type check and the tests on every pull request.

## 1.49.0 — 2026-06-14

- Vite plugin: a failed fetch of the CMS TypeScript definitions no longer fails the build; generation is skipped (366e720).

## 1.45.0 — 2026-06-13

- `client.cms.resolveEntryList` and the entry-list types `EldraCmsEntryList`, `EldraCmsResolveEntryListOptions`, `EldraCmsResolveEntryListResponse`, `EldraCmsResolvedEntryList`, `EldraPaginated` and `EldraPageMeta` (d6cd911).

## 1.42.1 — 2026-06-06

- The default API base URL ends in `/api`: `https://web.eldra.app/api` (b1feed0).

## 1.42.0 — 2026-06-06

- First release of the SDK (4649539): `createEldraClient`, `initEldraClient`, `getEldraClient`, `EldraHttpError`, `client.cms` (`list`, `get`, `getEntryByUniqueField`), `client.catalog` (`listProducts`, `getProduct`), `client.features` (`list`, `isEnabled`, `getCapabilities`), and the `eldraCms` Vite plugin that generates the typed CMS client files.
