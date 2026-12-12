# @eldrajs/sdk

The client for the Eldra Web Studio public storefront API: CMS, catalog, cart, checkout handoff,
orders, inventory. Framework-free — plain `fetch`, runs in a browser, in Node, in SSR, at the edge.

```bash
pnpm add @eldrajs/sdk
```

```ts
import { createEldraClient } from '@eldrajs/sdk';

const eldra = createEldraClient({ orgId: 'your-organisation-id' });
const { data } = await eldra.catalog.listProducts();
```

## Types come from your gateway

The package ships no response types. Add the Vite plugin and they are generated into your project
on every dev start and build, from the gateway you point at:

```ts
import { eldra } from '@eldrajs/sdk/vite';

export default defineConfig({
  plugins: [eldra({ orgId: process.env.ELDRA_ORG_ID })],
});
```

That writes `.eldra/web-studio/` — your CMS schemas as types, the gateway's API contract as types,
and a typed client wrapper — and from then on `eldra.cart.get(id)` returns the cart your gateway
actually returns. Commit the folder; it is what your CI type-checks against, and the diff is how
you see the API change. Without the plugin, responses are `unknown` and you name the type at the
call site.

### Product extensions

A CMS schema flagged "extends products" attaches its fields to every product. The generated
`cms-types.ts` types them by schema apiId, so for a `clothing` schema:

```ts
const product = await eldra.catalog.getProduct(id);
product.extensions?.clothing?.material; // string | undefined
```

The Vite plugin (and `eldra-theme types`) request the `declare module '@eldrajs/sdk'` block with
`sdkAugmentation=true`; the endpoint omits it otherwise, so a project that does not use the SDK is never
handed a module it cannot resolve. `eldra-theme types --no-sdk-augmentation` leaves it out.

`extensions` is absent when a product has none. Without generated types it is `{}`: nothing to read.

The full walkthrough is [docs/getting-started.md](../../docs/getting-started.md).

## Preview mode

Both `createEldraClient` and the Vite plugin accept `previewToken` as a string or callback and send
it as `X-Preview-Token`. Configure each separately; the generator never embeds the token in its
output. See [preview mode](../../docs/sdk-reference.md#preview-mode) for examples and header
precedence.

## Images

A media URL from the API serves an 800 px copy. Build a `srcset` over the sizes the media host
serves (400 to 2560 px, then the original when it is wider) so the browser picks one that is sharp
on the screen in front of it:

```ts
import { responsiveImage } from '@eldrajs/sdk';

const image = responsiveImage(product.thumbnail, {
  sizes: '(min-width: 1024px) 25vw, 50vw', // how wide the image is drawn
  aspectRatio: 4 / 5, // reserves the space: width="800" height="1000"
});
// spread onto <img>: { src, srcset, sizes, width, height }
```

`imageSrcset`, `imageUrl(source, 'xl')` and `imageVariantFor(width, density)` are there for the
parts on their own. Anything that is not an Eldra media asset comes back unchanged. The variants,
choosing `sizes`, and avoiding layout shift are in [docs/images.md](../../docs/images.md).

## Icelandic formatting

Chrome, Edge and Cloudflare Workers ship without Icelandic locale data, and `Intl` then prints
English without an error (`ISK 1,234,567` for `1.234.567 kr.`), which also breaks hydration. The
`./format` entries print Icelandic and English the same on every runtime:

```ts
import { comparator, formatPrice, numberFormat } from '@eldrajs/sdk/format';
import { dateTimeFormat } from '@eldrajs/sdk/format/date';

formatPrice(12900, 'ISK', 'is-IS'); // "12.900 kr."
formatPrice(12900, 'ISK', 'en-US'); // "ISK 12,900"
dateTimeFormat('is-IS', { dateStyle: 'long' }).format(date); // "12. október 2026"
towns.sort(comparator('is-IS')); // Akureyri, Ísafjörður, Þórshöfn, Ölfus
```

Each takes the options of the `Intl` constructor it is named after and returns an object with the
same methods. `./format/list`, `./format/relative-time` and `./format/display-names` cover the rest.
Import only the entries you use; each carries its own data. The rules and what it costs are in
[docs/icelandic-formatting.md](../../docs/icelandic-formatting.md).

### Code that calls `Intl` itself

A date picker, vue-i18n's `n()`/`d()` or a chart library formats with `Intl` directly. Opt in to
Icelandic there with one call, before anything formats:

```ts
import { installIcelandicIntl } from '@eldrajs/sdk/format/intl';

installIcelandicIntl();
```

Where the runtime has no Icelandic, it patches `Intl.NumberFormat`, `Intl.DateTimeFormat`,
`Number.prototype.toLocaleString` and `Date.prototype.toLocale{,Date,Time}String` so a request for
Icelandic is formatted from this package's data. Every other locale goes to the runtime untouched,
so a browser on `en-GB` keeps `12/10/2026`. Where the runtime has Icelandic (Node, Safari, Firefox)
it does nothing, unless `{ force: true }`; a server render installs it with `force` on both sides so
the two match. The call that installs it returns a function that restores the runtime's `Intl`; a
later call while it is installed returns one that does nothing. Dates in a zone other than UTC, the
runtime's default included, stay with the runtime and can print in English; pass `timeZone: 'UTC'`.
Lists, relative times, names and sorting are not patched; use the functions above.

## Live value markers

A prerendered storefront page keeps its prices and stock baked in, and marks each one so a router
can swap in current values when it serves the page (Cloudflare `HTMLRewriter`). The baked text is
always the fallback: a router that cannot read a value leaves the element as it is. `./live` is the
grammar, framework-free and DOM-free, for the components that write markers, the build that
collects them and the Worker that rewrites them.

The marker goes on **the element whose text is the value** (or whose state it is), never on a
container of other text:

| Attribute             | On          | Value                                                                      |
| --------------------- | ----------- | -------------------------------------------------------------------------- |
| `data-eldra-live`     | every value | `<kind>:<id>:<field>`                                                      |
| `data-eldra-minor`    | money       | the baked amount, an integer in minor units                                |
| `data-eldra-currency` | money       | ISO 4217; absent when the store published none (a plain decimal)           |
| `data-eldra-locale`   | money       | the BCP 47 tag the text was written in                                     |
| `data-eldra-narrow`   | money       | present when the narrow sign was used (`kr 4,800` rather than `ISK 4,800`) |
| `data-eldra-state`    | state       | `available`: `true` or `false`; `stock`: `in`, `low`, `out`, `preorder`    |
| `data-eldra-quantity` | `stock`     | the baked unit count, when the page showed one                             |

- `kind` is `product` or `variant`; `id` is the catalogue record's id, `[A-Za-z0-9._-]` only (an id
  outside that gets no marker at all).
- `field` is a money field — `price` (what the product or variant sells at; for a product, its first
  available variant's, as the product read answers), `compareAt`, `minPrice` (a "from" price),
  `maxPrice` — or a state field, `available` or `stock`.
- One marker per element. Where one element shows two values (an Add to cart button that is the
  availability and has the price in its label), the price is its own marked span inside it.

```html
<span
  data-eldra-live="product:3fa8…:price"
  data-eldra-minor="4800"
  data-eldra-locale="is-IS"
  data-eldra-currency="ISK"
  >4.800 kr.</span
>
<button data-eldra-live="product:3fa8…:available" data-eldra-state="true">…</button>
```

### A page served in another currency than it was built in

A store may build each page once, in its default currency, and leave it to the site's router to write
the page in each visitor's currency (`@eldrajs/theme-nuxt`'s `currencyPages: 'router'`). Prices are
money markers as above, swapped in the visitor's currency. What else depends on the currency is marked
too:

| Attribute / element                                              | On                                          | Value                                                         |
| ---------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| `data-eldra-live="<kind>:<id>:saving"`                           | a "Save …" amount                           | money: the compare-at less the price, written only on a sale  |
| `data-eldra-sale`                                                | each part shown only on a sale              | `<kind>:<id>:<price\|minPrice>`, the price it is measured by  |
| `data-eldra-on-sale`                                             | beside `data-eldra-sale`                    | `true` or `false`; the router rewrites it, styles key off it  |
| `data-eldra-by-currency`                                         | an element whose whole text is per currency | JSON, a text per currency code; a currency with none hides it |
| `data-eldra-percent-off`                                         | an element whose whole text is `−N%`        | `<kind>:<id>:<price\|minPrice>`, the price it is measured by  |
| `data-eldra-sold`                                                | a part shown only if sold, or only if not   | `<kind>:<id>:<true\|false>`; the router sets `hidden`         |
| `<script type="application/json" data-eldra-currency-sentences>` | the page's `<head>`                         | `{"version":1,"sentences":[{"text","by":{"EUR":…}}]}`         |

- A sale part is **always rendered** with a sale marker and hidden by `data-eldra-on-sale="false"`,
  so the markup is the same whichever currency the page is written in (`liveSaleAttributes`; a
  record is on sale with a compare-at above its price, `liveOnSale`, `liveSaving`).
- `data-eldra-by-currency` holds the text for every currency (`currencyTextAttributes`): the code a
  currency picker shows, its name. The router replaces the element's text with the visitor's
  currency's, or adds `hidden` when it has none.
- `data-eldra-percent-off` is on the element whose whole text is a sale's rounded percentage, a
  card's "−20%" badge (`livePercentOffAttributes`). On a sale the router writes `−N%`, N being
  `Math.round(saving / compareAt * 100)` (`livePercentOff`, `percentOffText`); otherwise it keeps
  the baked text. The badge also carries the sale marker, so it is hidden off a sale.
- `data-eldra-sold` is on a part shown only when the record **is** (`true`) or **is not**
  (`false`) sold in the page's currency: a price and an Add to cart button, a "Not available in
  EUR" line (`liveSoldAttributes`). Both are rendered, the one that does not apply with `hidden`
  (`liveSoldHidden`), and the router sets or removes `hidden` from the live values (a record not
  sold in a currency is answered in the store's own). An element may carry it beside
  `data-eldra-by-currency`; then the texts set only the text, and the sold marker alone decides
  `hidden`.
- A merchant's sentence holding a price token is plain text with no element of its own, so the page
  lists each in its `<head>` as written in the page's currency and in every other
  (`currencySentencesJson`), and the router replaces one with the other in the page's text and in
  its `alt`, `title`, `aria-label` and `placeholder` attributes. A rich-text `price` node has an
  element, so it is a `data-eldra-by-currency` span instead.
- The router says which currency it wrote the page in with `window.__ELDRA_CURRENCY__`
  (`SERVED_CURRENCY_GLOBAL`), so the app hydrates in that currency rather than the one it was built in.

`formatMinorAmount(minor, { currency, locale, narrowSymbol })` (in `./format`) is the exact text
`@eldrajs/ui`'s `Price` renders for an amount, and `formatLiveMoney(getAttribute, minor)` (in
`./live`) writes a fresh amount from a marked element's own attributes with it (in the values' own
currency when given as a third argument). Also in `./live`:
`liveMarker`, `parseLiveMarker`, `liveMoneyAttributes`, `liveStateAttributes` (what a component
binds) and `collectLiveIds(html)`, every product and variant id a rendered page marks.
`@eldrajs/theme-nuxt` writes those per prerendered route into `.eldra/live-ids.json`.

## Customer accounts on your own server

A site Eldra serves signs its customers in through `/_eldra/account` and calls the API through
`/_eldra/api` on its own host, because Eldra's site router answers both. A site you host yourself
answers them with `@eldrajs/sdk/server`, signed with the shop's storefront server key from Studio:

```ts
import { createEldraGatewayProxy } from '@eldrajs/sdk/server';

const proxy = createEldraGatewayProxy({
  gatewayOrigin: 'https://origin-web.eldra.app',
  orgId: env.ELDRA_ORG_ID,
  key: env.ELDRA_STOREFRONT_SERVER_KEY, // a server secret
});
const response = (await proxy(request)) ?? renderSite(request); // null for every other path
```

Server only: the key never goes to a browser. The rules are in
[docs/business-login.md](../../docs/business-login.md#if-you-host-the-site-yourself).

## What is in the client

| Group       | Methods                                                                                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `catalog`   | `listProducts`, `getProduct`, `listCategories`, `listCollections`, `getCollection`, `listCollectionProducts`, `listBrands`, `getBrand`, `search`                                                                                                 |
| `cms`       | `list`, `get`, `getEntryByUniqueField`, `resolveEntryList`                                                                                                                                                                                       |
| `cart`      | `addItem`, `get`, `updateItem`, `removeItem`, `applyDiscount`, `removeDiscount`, `removeDiscountEntry`, `applyCode`, `applyGiftCard`, `removeGiftCard`, `removeGiftCardEntry`                                                                    |
| `checkout`  | `url`                                                                                                                                                                                                                                            |
| `orders`    | `get`, `recover`                                                                                                                                                                                                                                 |
| `inventory` | `availability`                                                                                                                                                                                                                                   |
| `features`  | `getOrganization`, `list`, `isEnabled`, `getCapabilities`, `getCommerce`                                                                                                                                                                         |
| `platform`  | `config`                                                                                                                                                                                                                                         |
| `forms`     | `get`, `submit`, `confirm`, `unsubscribe`                                                                                                                                                                                                        |
| `account`   | `me`, `updateMe`, `deleteMe`, `addresses`, `createAddress`, `updateAddress`, `deleteAddress`, `cards`, `deleteCard`, `orders`, `order`, `requestPasswordMail`, `signOutEverywhere`, `favourites`, `addFavourite`, `deleteFavourite`, `mergeCart` |

`forms` is the site-forms API: `get(key)` reads a form's definition (fields with a label per locale,
the honeypot field's name, the Turnstile site key, the success message), and `submit(key, { values,
locale, pagePath, turnstileToken?, hp? })` posts a submission. A `422` is an answer, not a failure:
`submit` resolves `{ status: 'invalid', errors, form }` with the field-keyed messages a form shows
inline (`errors` is the shape `@eldrajs/ui`'s `apiErrors` takes), and `{ status: 'ok', pending }` on
success, where `pending` means a double opt-in email is on its way. A `404` (unknown form), `413`
(oversize) and `429` (rate limited) reject with `EldraHttpError`. `confirm(token)` and
`unsubscribe(token)` finish the subscriber's emailed links; those links point at the web gateway's
own page, so an app needs no route of its own for them. Forms need the organisation's `FORMS`
feature (not `PAGE_BUILDER`) and work with no theme: the app's origin must be registered as a
storefront origin in Studio, and when the definition has a Turnstile site key the app renders the
widget itself and sends the token as `turnstileToken`. The form types are hand-written, like
`EldraPlatformConfig`: the SDK ships no response types.

**Proof of consent.** For a form that subscribes the visitor, the platform records what they agreed
to, and that wording is always real: the definition's `consentText` (a sentence per locale, with the
shop name already filled in; present only when `kinds` contains `subscribe`). Show it next to the
submit button as escaped plain text; submitting is the consent, so there is no extra checkbox and
nothing extra to send. The platform stores the sentence in the visitor's `locale`, followed by the
label of each `consent` field they ticked, taken from the form definition on the server, never from
the client. `pagePath` is stored as the page the submission came from, so send the real
`location.pathname`; it is client-supplied and informational. IP addresses and user agents are not
stored.

Subscribers and this record are owned by the platform's marketing service; `confirm` and
`unsubscribe` keep calling the same `/site/v1/forms/subscriptions/*` paths, so nothing changes in an app.

`checkout.url({ cartId, locale })` is where a storefront sends the shopper. The client first asks
the gateway where this organisation checks out (`GET /order/v1/checkout/address`, read once per
organisation and cached per client instance). A shop with a checkout domain of its own is sent
there, at `{checkoutUrl}/{cartId}`; every other to the platform's hosted checkout, at
`{checkoutUrl}/checkout/{orgId}/{cartId}`. In a browser the page's origin tells the gateway which of
the organisation's sites is asking; a client with a `siteId` names it. Against a gateway without
that read, or when it fails, the client falls back to `platform.config()` (a public read cached per
client instance, sent without the organisation header because the route takes none) and the
platform form. Treat the result as an opaque link: do not build or parse it yourself. It rejects — with a different message for each cause, and
the read failure as `cause` where there was one — when the platform published no checkout URL, when
the config could not be read, and when what was published is not an absolute `http(s)` URL. A
storefront should treat all three as "no Check out to show" rather than something to report to a
shopper.

`features.getCommerce()` answers what the store sells in — `{ currency, taxInclusivePricing,
defaultTaxRate, currencies?, defaultCurrency? }`, where `currency` is the store's own and
`defaultCurrency` (contract 6.22.0) what pages are built in, which differs once the store turns its
own off — or `null` when the organisation publishes no commerce settings, which is the
honest answer for a store that has not configured any: a storefront can then render a price as a
number rather than under a currency symbol nobody chose. It reads the same organisation document the
rest of the group reads, so a caller already holding an `EldraOrganizationDetails` should take
`commerce` off it instead of asking again.

`account` is the signed-in shopper's own data (contract 6.43.0). It needs the shopper's session, which
the platform holds in an HttpOnly cookie on the site's own origin, so a client for it is made with the
same-origin base, `createEldraClient({ apiBaseUrl: ELDRA_SAME_ORIGIN_API_PATH, orgId })` (`/_eldra/api`,
which the router proxies to the gateway). `createEldraAccountSession()` is the sign-in side:
`loginUrl(returnTo, { email?, locale? })`, `session()`, `logout()`, `setActiveCustomer(id)` and
`checkoutHandoff(cartId)`, a single-use code that `withCheckoutHandoff(checkoutUrl, code)` puts in the
checkout link's fragment so the hosted checkout opens signed in. There is
no registration call: a personal login signs in with a code sent to its email on the shop's hosted
sign-in page, and where the shop's registration is open the first sign-in creates the account.

`favourites()`, `addFavourite(productId, { variantId? })` and `deleteFavourite(productId)` keep the
person's favourites on the account (contract 6.46.0): at most 500, a new one on a full list is 409
`ACCOUNT_FAVOURITE_LIMIT` with `errors.limit`. `mergeCart({ cartId?, cartToken?, locale? })` is the
cart step of a sign-in: with the cart on screen (its token is sent from what the client kept when
`cartToken` is left out) the account's cart is merged into it, and without one the account's own cart
comes back with a new access token, which the client keeps as it keeps a new cart's. See
[My account](../../docs/my-account.md).

## Campaign attribution

A merchant's campaign mails link to the storefront with `utm_source`, `utm_medium`, `utm_campaign`
and `utm_id` (the campaign's id). Call `captureCampaignAttribution()` in the browser on the first
page and after every navigation. When the URL carries any of the four, the kit notes them with the
time. **It keeps them only once the visitor agrees.** Keeping them in the browser to credit a sale is
not something the shop needs in order to work, so in Iceland it needs consent (88. gr. 2. mgr. laga
70/2022 as Fjarskiptastofa reads it, ákvörðun 14/2024). Your consent tool answers with one call each:

```ts
import {
  captureCampaignAttribution,
  grantCampaignAttributionConsent,
  withdrawCampaignAttributionConsent,
} from '@eldrajs/sdk';

captureCampaignAttribution(); // reads location.href
router.afterEach((to, _from, failure) => {
  if (!failure) captureCampaignAttribution(to.fullPath);
});
consentTool.onChange((choice) =>
  choice.marketing ? grantCampaignAttributionConsent() : withdrawCampaignAttributionConsent()
);
```

- **Before consent** the landing is held in memory for this page load only, and `cart.addItem`
  sends nothing.
- **On consent** the landing of this page load is kept in `localStorage` (key
  `eldra.campaignAttribution`) for 30 days from when the visitor landed. Later landings are kept as
  they come, a later one replacing the earlier whole. From then on `cart.addItem` sends them as
  `attribution` with every add, and the platform credits the order made from that cart to the
  campaign.
- **Consent is not stored by the kit.** Call `grantCampaignAttributionConsent()` on every page load
  where it stands, as consent tools report a stored choice on load.
- **On withdrawal** the kept value is removed, and later carts carry none.
- A value kept before this version, without consent, is removed at the next capture and never sent.
- A site with no consent tool keeps nothing. Its orders are still credited by the platform's email
  match, "Orders from recipients" in Studio.

A Nuxt theme on `@eldrajs/theme-nuxt` captures by itself and takes the consent answer from the
window ([Campaign attribution](../../docs/theme-reference.md#campaign-attribution)).

**It stores no personal data.** It keeps those four campaign-level tags and nothing else: no click id
(`gclid`, `fbclid`), no referrer, no visitor id, nothing about the person. `utm_id` is kept as
`campaignId` only when it is a uuid, as Eldra's campaign ids are. A tag loses its control characters
and is cut to 100 characters, as the gateway does, and a tag holding an `@` is dropped, since it may be
an email address. Outside a browser nothing is held, kept or read: a server's `localStorage` (Node's,
when enabled) is shared by every visitor it serves, so the default there is no storage at all.

**Clearing it.** The kit clears it only on withdrawal. Checkout is the platform's, so a storefront
has no "order placed" moment of its own, and a second order inside the 30 days is still that
campaign's result. `clearCampaignAttribution()` forgets it, for a storefront that wants one order per
landing; `readCampaignAttribution()` returns what is kept, or `null` once it has expired or while
there is no consent.

**Options.** `captureCampaignAttribution(url, { storage, maxAgeMs })` takes any
`getItem`/`setItem`/`removeItem` storage (`null` keeps nothing) and a shorter or longer window in
milliseconds (one that is not finite keeps the 30 days). Give the consent calls and the client the
same storage, as `grantCampaignAttributionConsent({ storage })` and
`createEldraClient({ campaignAttribution: { storage } })`, or
`campaignAttribution: false` to send none. An `addItem` input that names `attribution` itself is sent
exactly as given.

**Gateway contract 5.4.0 or later.** `attribution` joins the add-items body in public contract 5.4.0;
an older gateway refuses a body that carries it (`422`), so a client against one passes
`campaignAttribution: false`. Your generated `EldraAddCartItemInput` names `attribution` once
`.eldra/web-studio/contract.ts` is regenerated against a 5.4.0 gateway; the SDK adds the field
itself, so no code changes before or after.

## Retrying what the gateway refused for now

The gateway rate-limits a client by requests per minute, so a static build of a real catalogue —
thousands of reads from one address in a few minutes — meets that limit routinely. A `429` is not an
answer, and neither is a `503` while the gateway restarts or a connection the network drops, so the
client asks again: **idempotent requests only** (`GET`/`HEAD`/`OPTIONS` — a `POST` that timed out may
well have been applied), at most five attempts including the first, honouring `Retry-After` (seconds
or HTTP-date, up to a minute) and otherwise waiting 250 ms doubled per attempt, capped at 5 s, with
jitter. Every other status — a `404`, a `422`, a `401` — is returned on the first answer, as before.
The caller's `AbortSignal` ends it immediately, during a wait as much as during a request. A dropped connection is told apart from a **malformed** request — an
unparseable URL, an invalid header name, a `GET` with a body — which fails on the first attempt,
because repeating it can only fail the same way.

```ts
const eldra = createEldraClient({
  orgId: 'your-organisation-id',
  retry: { attempts: 5, baseDelayMs: 250, maxDelayMs: 5000 }, // the defaults
});

// One request, no waiting:
createEldraClient({ orgId: 'your-organisation-id', retry: { attempts: 0 } });
```

A consumer-supplied `httpClient` replaces the transport, so the retry is that client's own.

Every failed request throws `EldraHttpError` with `status`, the problem's category `code` (such as
`NOT_FOUND`) and its specific `errorId` (such as `CART_NOT_FOUND`); branch on `errorId`. A refusal
that says more carries it in `errors`, the problem's `errors` object: a discount code refused with
`CART_DISCOUNT_NOT_COMBINABLE` names the code on the cart that blocks it in `errors.blockingCode`,
and `CART_DISCOUNT_CODES_LIMIT_REACHED` the limit (6) in `errors.limit`.
`createCartSession`, `createCurrencyPreference` and `createOrderAccessTokens` persist the cart id,
the visitor's chosen currency and order tokens without throwing where storage is unavailable.

A cart has an access token (gateway contract 6.36.0). The client handles it by itself: it keeps the
`accessToken` that `cart.addItem` answers when it creates a cart (and the `cartAccessToken` of
`orders.recover`) in `localStorage`, sends it as `X-Cart-Token` on every call that names the cart,
and puts it in the fragment of `checkout.url()` so the hosted checkout can open the cart. Create
carts and build the checkout address through the client and there is nothing to do. Pass
`cartAccessTokens` to keep the tokens somewhere else (`createCartAccessTokens({ storage })`), or
`false` to keep none. The gateway will come to refuse a call without the token for a cart that has
one, so a storefront that calls the cart routes with its own `fetch` must send the header itself.
