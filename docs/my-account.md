# My account

A shop's customers sign in on the shop's own site and see their orders, addresses, saved cards and
details.
Consumers can do this on a shop with customer accounts, and business customers on a shop with
business sales. **The platform holds the session**, so a storefront holds no secret, no token and
no session store, and a static site can sign people in as well as a server-rendered one can.

This page covers sites served by Eldra's site router: anything deployed with `eldra-theme deploy`,
and every site Eldra builds. A site you host yourself gets the same routes once its server mounts
the proxy in `@eldrajs/sdk/server` with a storefront server key; see
[Business login](business-login.md#if-you-host-the-site-yourself).

## How it works

Everything runs through the site's own host, so the browser treats it as the site's own traffic:

| Path                 | What answers it                                                                     |
| -------------------- | ----------------------------------------------------------------------------------- |
| `/_eldra/account/*`  | The platform's sign-in routes: sign in, sign out, the session.                      |
| `/_eldra/api/<rest>` | The web gateway's `/api/<rest>`: every API read and write, with the session cookie. |

Signing in sets one cookie on the site's host, `__Host-eldra_session`. It is `HttpOnly`, so page
scripts cannot read it, and the router passes it on only on the two paths above. A second cookie,
`__Host-eldra_pc`, lets the router show a signed-in customer their own prices in the pages it serves.

A preview build (Studio's preview host) passes `/_eldra/api` but not `/_eldra/account`: nobody signs
in on a preview, and the starter's account pages say so there.

### The sign-in routes

| Route                                                        | Does                                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `GET /_eldra/account/login?returnTo=/x&email=…&locale=is-IS` | Sends the browser to the shop's sign-in, then back to `/x` (a path on this site).        |
| `GET /_eldra/account/session`                                | `{ signedIn, user, activeCustomer, customers }`, or `{ signedIn: false }`. Never cached. |
| `POST /_eldra/account/logout`                                | Ends the session and clears both cookies.                                                |
| `POST /_eldra/account/active-customer`                       | `{ customerId }`: switches which company a login that buys for several acts for.         |
| `POST /_eldra/account/handoff`                               | `{ cartId }`: a single-use code for the checkout link (below).                           |

Every write must come from the site's own page (the platform checks `Sec-Fetch-Site`, else
`Origin`).

### Signing in, and making an account

The shop's sign-in page is the platform's, not the storefront's. It asks for the email address
first; `email` on the login route fills it in and `locale` picks the page's language (and the
language of the code mail). Then:

- **A personal login** (a consumer) gets a six-digit code by email and has no password.
- **A business login** (a company's buyer, invited by the shop) signs in with its password, with
  Forgot password on the same page.

There is no registration form and no register route. Where the shop lets anyone make an account
(a setting in Studio), the first sign-in with a code creates the personal account. A shop that only
invites its customers sends no code to an address it does not know, and the page looks the same
either way, so it never says whether an address has an account. A storefront cannot tell which of
the two a shop does, which is why the starter's note about it is off by default (below).

## The SDK

`@eldrajs/sdk` has the session helpers and the account API. Both are framework-free.

```ts
import { createEldraAccountSession, createEldraClient } from '@eldrajs/sdk';

const session = createEldraAccountSession(); // the page's own origin
const client = createEldraClient({ apiBaseUrl: '/_eldra/api', orgId });

const who = await session.session(); // null: this shop signs nobody in
if (who && !who.signedIn) location.assign(session.loginUrl('/account', { locale: 'is-IS' }));

const me = await client.account.me();
const { data: orders } = await client.account.orders({ kind: 'ORDER', page: 1, pageSize: 10 });
```

`createEldraAccountSession({ origin?, fetch?, cartAccessTokens? })` answers
`loginUrl(returnTo, { email?, locale? })`, `session()`, `logout()`, `setActiveCustomer(customerId)`
and `checkoutHandoff(cartId)` (below). `loginUrl` adds `email` and `locale`
only when given and not blank. Every request is same-origin with
`credentials: 'include'` and `cache: 'no-store'`, and a refusal is an `EldraHttpError`. `session()`
answers `null` where the host signs nobody in: the route answers 404 (no router in front of the site,
or a shop without customer accounts) or answers something that is not the router's JSON. `loginUrl` replaces a `returnTo` that is not a path on this site with `/`
(`safeReturnTo`). The session's shape is not in the gateway's OpenAPI document, so the SDK declares
it (`EldraAccountSession`) and checks the answer: anything but a signed-in user reads as signed out.

A relative `apiBaseUrl` such as `/_eldra/api` is resolved against the page's origin, so it works in
a browser only. Give an absolute URL anywhere else.

`client.account` (web contract 6.43.0; saved cards 6.45.0) is the signed-in customer's own data.
Its types come from the generated contract, like every other response.

| Method                                     | Route                                      |
| ------------------------------------------ | ------------------------------------------ |
| `me()`                                     | `GET /account/v1/me`                       |
| `updateMe({ firstName, lastName, phone })` | `PATCH /account/v1/me`                     |
| `deleteMe()`                               | `DELETE /account/v1/me`                    |
| `addresses()`                              | `GET /account/v1/addresses`                |
| `createAddress(input)`                     | `POST /account/v1/addresses`               |
| `updateAddress(id, input)`                 | `PATCH /account/v1/addresses/{addressId}`  |
| `deleteAddress(id)`                        | `DELETE /account/v1/addresses/{addressId}` |
| `cards()`                                  | `GET /account/v1/cards`                    |
| `deleteCard(id)`                           | `DELETE /account/v1/cards/{cardId}`        |
| `orders({ kind, page, pageSize })`         | `GET /account/v1/orders`                   |
| `order(id)`                                | `GET /account/v1/orders/{orderId}`         |
| `requestPasswordMail()`                    | `POST /account/v1/password`                |
| `signOutEverywhere()`                      | `POST /account/v1/sign-out-everywhere`     |

`me()` says how the login signs in, `signInMethod: 'CODE' | 'PASSWORD'`, once the platform's
contract carries it. Only a `PASSWORD` login (a business login) has a password, so only it is
offered `requestPasswordMail()`; for a `CODE` login the route refuses with
`ACCOUNT_SIGNS_IN_WITH_CODE`. An older platform sends no `signInMethod`: treat that as a password.

`cards()` lists the cards the person saved on the payment provider's page when they paid signed in,
with a provider that keeps saved cards (Straumur), as `{ data }`, newest first, `[]` for none. A
guest checkout never saves one. Each card is
`{ id, brand, last4, expiryMonth, expiryYear, createdAt }` and never a card number or a token: `brand` is the provider's code (`VI` for Visa, `MC` for
Mastercard) and `last4` the last four digits, each empty when unknown, and `expiryMonth` and
`expiryYear` are 0 when unknown. `deleteCard(id)` tells the provider first, so the card is no longer
offered at checkout. Cards are the person's own, not a customer's, so they take no `X-Customer-Id`.

`kind: 'ORDER'` (the default) is web orders and purchases in the shop; `kind: 'SALES_ORDER'` is a
business customer's orders on account, read one at a time with `salesOrders.get(id)`. A login that
buys for several companies names the one it acts for with an `X-Customer-Id` header. Every answer is
`Cache-Control: private, no-store`.

Refusals are `EldraHttpError`s; branch on `errorId`:

| Status | `errorId`                                                                                   | Meaning                                                            |
| ------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 401    | `SHOP_TOKEN_INVALID`                                                                        | Not signed in (any more): send them to sign in.                    |
| 400    | `ACCOUNT_PROFILE_INVALID`, `ACCOUNT_ADDRESS_INVALID`                                        | A field is wrong; `errors.field` names it for a profile.           |
| 403    | `ACCOUNT_ADMIN_REQUIRED`                                                                    | A company's buyer may read its addresses, not change them.         |
| 404    | `ACCOUNT_ORDER_NOT_FOUND`, `ACCOUNT_ADDRESS_NOT_FOUND`                                      | Not this customer's, or it does not exist.                         |
| 404    | `PAYMENT_SAVED_CARD_NOT_FOUND`                                                              | Not the person's card, or removed already: read the list again.    |
| 409    | `ACCOUNT_FIELD_NOT_EDITABLE`                                                                | A business login's phone, or one the shop's books keep.            |
| 409    | `ACCOUNT_ADDRESS_LIMIT`, `LOCATION_MANAGED_BY_SOURCE`                                       | Too many addresses; an address the shop's books keep.              |
| 409    | `ACCOUNT_DELETE_BUSINESS_LOGIN`, `ACCOUNT_DELETE_SHARED_CUSTOMER`, `ACCOUNT_DELETE_BLOCKED` | The account cannot be deleted here; the shop can. Nothing changed. |
| 409    | `ACCOUNT_SIGNS_IN_WITH_CODE`                                                                | A password mail for a login that signs in with a code by email.    |
| 429    | `ACCOUNT_MAIL_TOO_SOON`                                                                     | A password mail went a few minutes ago.                            |
| 503    | `PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE`                                                   | The provider did not remove the card, so it stays: try again.      |

Order, checkout and payment calls are not part of the SDK: they stay in the platform's hosted
checkout, which gets the session by the handoff below.

### The checkout handoff

The hosted checkout runs on its own host, so the session cookie on the shop's host never reaches it.
A signed-in shopper who clicks Check out would arrive there as a guest. The handoff carries the
session across: just before leaving, the storefront asks for a code and adds it to the checkout
link, and the checkout exchanges it for a session of its own. The shopper then checks out signed in:
their email is filled in and locked, and their saved addresses and cards are offered.

```ts
import { createEldraAccountSession, withCheckoutHandoff } from '@eldrajs/sdk';

const plain = await client.checkout.url({ cartId, locale: 'is-IS' }); // …/cart-1?lang=is-IS#t=…
const code = await session.checkoutHandoff(cartId).catch(() => null);
location.assign(code ? withCheckoutHandoff(plain, code) : plain); // …#t=…&h=…
```

- **The code works once, for 60 seconds**, and only with the session and the cart it was made for.
  Ask for it at the click, never ahead of time, and never store it.
- **It rides in the fragment** (`#t=<cart token>&h=<code>`), never in the query: a browser sends a
  fragment to no server and puts it in no Referer, and the checkout takes it out of its address bar
  as it reads it. `withCheckoutHandoff` keeps the link's cart token and replaces any earlier code.
- **`checkoutHandoff` answers `null`** when nobody is signed in (401) or the host signs nobody in
  (404); send the shopper to the plain link. Any other refusal rejects with an `EldraHttpError`, such
  as 409 `ACCOUNT_HANDOFF_CART_NOT_YOURS` for a cart bound to another customer; fall back to the
  plain link then too. It sends the cart's access token as `X-Cart-Token`, from the same browser
  store `createEldraClient` keeps it in (`cartAccessTokens`).
- **The plain link still works.** A guest, a visitor without JavaScript, and a middle or modified
  click (a new tab) go to the checkout exactly as before, as a guest.

The starter's Check out is a real `<a href>` to the plain link. A plain left click by a shopper the
page already knows is signed in is taken over: it asks for a code and goes to the link with it, or to
the plain link when there is no code, the call fails or it takes more than five seconds. One code is
asked for at a time, so a double click goes once. Every other click is the link's own. Blocks call
`useStorefront().cart.goToCheckout(event)` (`app/storefront/checkout.ts`); the storefront reads the
session once a cart has a checkout link, unless something on the page has read it already.

## Themes: the same-origin API

With `sameOriginApi` on, `@eldrajs/theme-nuxt` sends a browser's gateway requests to the site's own
`/_eldra/api`, so the session cookie goes with them and a signed-in customer's calls are signed in.
The build still reads the gateway directly (`ELDRA_GATEWAY_URL`), and so does a page on a loopback
host (`localhost`, `127.0.0.1`), so a local `nuxi generate` you serve yourself keeps working.
Reads made in Studio's page builder carry a preview token, and the router never forwards it, so
those go to the gateway directly as well (`previewGatewayUrl` on `@eldrajs/theme-core`'s client).

**It is off by default.** Turn it on once your platform serves `/_eldra/api`, that is once the site
router and Core sessions are live; a later release of the kit flips the default. Until then a site
reads the gateway as before, and the starter's account pages say accounts are not available on the
shop. Either the module option or the environment variable `ELDRA_SAME_ORIGIN_API=on` turns it on,
the option winning; the value reaches the browser as `runtimeConfig.public.eldra.sameOriginApi`:

```ts
export default defineNuxtConfig({
  modules: ['@eldrajs/theme-nuxt'],
  eldra: { sameOriginApi: true },
});
```

A site you host yourself rather than through `eldra-theme deploy` has no router answering
`/_eldra/api`, so it leaves this off until its own server mounts the proxy
([Business login](business-login.md#if-you-host-the-site-yourself)), and turns it on then. A site
prerendered with `nuxi generate` and served as static files needs something in front of them that
can run it, such as a Worker.

`useEldraApiBase()` (auto-imported) is the one answer for a client of your own:
`{ apiBase, sameOrigin, accounts }`. `apiBase` is where to send requests in this context, and
`accounts` says whether the sign-in routes exist here (same-origin, and not a preview build). The
module's own content client uses it, and so does the starter's commerce client
(`app/plugins/eldra-storefront.ts`).

## The starter's pages

The starter seeds five pages, each a header, one account block (its node locked, so it cannot be
deleted) and a footer:

| Path                  | Block               | What it is                                                                                 |
| --------------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| `/sign-in`            | `account-sign-in`   | A sign-in button to the platform, and who is signed in once they are.                      |
| `/account`            | `account-profile`   | Details (edit names and a consumer's phone), saved cards, password mail, sign out, delete. |
| `/account-orders`     | `account-orders`    | Orders newest first, ten to a page; a business login gets a tab for orders on account.     |
| `/account-order?id=…` | `account-order`     | One order: items, totals, address and delivery. `&kind=SALES_ORDER` for a sales order.     |
| `/account-addresses`  | `account-addresses` | Add, edit, remove and choose the default; a company's buyer reads them only.               |

Page slugs are one path segment, which is why the account's pages are `account-…` and an order is
read from the query: one prerendered file serves every order. The header's Account link (the
`navigation` block's `account` field; the starter seeds `/account`) says "Sign in" to a visitor who
is not signed in and names the person in its accessible name once they are. It hides once the
site's router answers that the shop signs nobody in (neither customer accounts nor business logins
are on), so a new site shows it only where it leads somewhere.

The sign-in button is also the way to make an account, so there is no register page. The
`account-sign-in` block's **Say that signing in creates an account** setting
(`showCreateAccountNote`, off by default) adds the line "No account yet? Sign in with your email and
we'll create one for you."; turn it on for a shop whose registration is open. The starter's sign-in
links pass the page's language as `locale`.

`account-profile` shows its password section ("Email me a link") only to a login whose
`signInMethod` is `PASSWORD`, a business login; a personal login, which signs in with a code, has no
password to set. When the platform does not say (`signInMethod` absent), the section stays.

`account-profile` lists the person's saved cards under their details: each by brand ("Visa", or
"Card" when the provider sent none), "ending in 1234" when the last four are known, and its expiry
(MM/YYYY) when known, with Remove behind a confirmation. A removal the provider did not make
(`PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE`) keeps the card and says to try again in a moment; a card
already gone (`PAYMENT_SAVED_CARD_NOT_FOUND`) is taken off and the list read again. With none it
says so, and that the payment page offers to save a card when the person pays signed in. Where the
read answers that the shop lists none (`FEATURE_DISABLED`, a 503, or a platform before contract
6.45.0, whose route answers 404) the section is left out; any other failed read offers Try again.
The storefront's `account.cards()` and `account.deleteCard(id)` carry it, and `cardBrandName` and
`cardExpiry` in `app/storefront/account.ts` word a card.

Nothing of a person is prerendered. Each block renders a loading line into the static file, reads
the session after the page opens, and draws the signed-in content or a sign-in prompt.

The pages are seeded on every site, also on a shop without customer accounts. Where nobody can sign
in, every account block says "Accounts are not available on this shop" (both locales) and that the
visitor can still shop without one: a calm note, never an error, a retry or a form. That is the case
when the same-origin API is off (the default for now), on a preview, under `nuxi dev`, in the page
builder, and when `/_eldra/account/session` answers 404, `FEATURE_DISABLED` or 503. A failed read of
any other kind (the network) offers Try again.

Commerce data reaches the blocks through `useStorefront().account` (`app/storefront/account.ts`):
the gateway implementation on a real page, an in-memory Northwind customer in Storybook and the
block specs (`createDemoStorefront({ account: 'consumer' | 'business' | 'signed-out' | 'unavailable' |
'no-accounts' })`; `no-accounts` is a shop whose session route answers 404).
