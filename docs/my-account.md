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
A third, `__Host-eldra_aud`, is the **audience cookie**. It says that the visitor is signed in, whether they buy as a person or a business, and on which
price lists, and nothing about who they are. It lasts five minutes and the router renews it, so a
page only signed-in visitors may see is checked at the edge with no platform call
([Pages only some visitors may see](theme-reference.md#pages-only-some-visitors-may-see)). A
signed-out visitor who opens such a page is sent to `/_eldra/account/login?returnTo=<the page>`
and comes back to it after signing in. Scripts may read it, but its contents are only signed for
the router: never decide what to show from it alone.

A preview build (Studio's preview host) passes `/_eldra/api` but not `/_eldra/account`: nobody signs
in on a preview, and the starter's account pages say so there.

### The sign-in routes

| Route                                                        | Does                                                                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /_eldra/account/login?returnTo=/x&email=…&locale=is-IS` | Sends the browser to the shop's sign-in, then back to `/x` (a path on this site). `reauth=1` asks for a fresh sign-in although signed in. |
| `GET /_eldra/account/session`                                | `{ signedIn, user, activeCustomer, customers }`, or `{ signedIn: false }`. Never cached.                                                  |
| `POST /_eldra/account/logout`                                | Ends the session and clears the cookies.                                                                                                  |
| `POST /_eldra/account/active-customer`                       | `{ customerId }`: switches which company a login that buys for several acts for.                                                          |
| `POST /_eldra/account/handoff`                               | `{ cartId }`: a single-use code for the checkout link (below).                                                                            |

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

### A fresh sign-in for deleting

A personal login stays signed in for 30 days unused and 90 days at most; a business login's
password sign-in for 30 minutes unused and 10 hours at most (web contract 6.50.0). So deleting the
account (`deleteMe()`) and removing a saved card (`deleteCard(id)`) need a sign-in from the last 15
minutes. An older one is refused with 403 `SHOP_REAUTH_REQUIRED` and `errors.maxAgeSeconds` (900),
and nothing changes.

The person is still signed in: never treat it as signed out, which would forget their cart and
favourites. `isReauthRequired(error)` tells it apart from the 403s that signing in again does not
cure (`SHOP_SESSION_CHECKOUT_ONLY`, a customer the login does not buy for). Send them to
`loginUrl(returnTo, { reauth: true, email, locale })`, which is
`/_eldra/account/login?returnTo=…&reauth=1`: the sign-in page asks for a fresh code or password
although the person is signed in, then brings them back to `returnTo`. Offer the action again
there; do not repeat it unasked.

```ts
try {
  await client.account.deleteMe();
} catch (error) {
  if (isReauthRequired(error)) {
    location.assign(session.loginUrl('/account', { reauth: true, locale: 'is-IS' }));
  }
}
```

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
`loginUrl(returnTo, { email?, locale?, reauth? })`, `session()`, `logout()`, `setActiveCustomer(customerId)`
and `checkoutHandoff(cartId)` (below). `loginUrl` adds `email` and `locale`
only when given and not blank, and `reauth=1` only for `reauth: true`. Every request is same-origin with
`credentials: 'include'` and `cache: 'no-store'`, and a refusal is an `EldraHttpError`. `session()`
answers `null` where the host signs nobody in: the route answers 404 (no router in front of the site,
or a shop without customer accounts) or answers something that is not the router's JSON. `loginUrl` replaces a `returnTo` that is not a path on this site with `/`
(`safeReturnTo`). The session's shape is not in the gateway's OpenAPI document, so the SDK declares
it (`EldraAccountSession`) and checks the answer: anything but a signed-in user reads as signed out.

A relative `apiBaseUrl` such as `/_eldra/api` is resolved against the page's origin, so it works in
a browser only. Give an absolute URL anywhere else.

`client.account` (web contract 6.43.0; saved cards 6.45.0; favourites and the cart at sign-in
6.46.0; saved data 6.54.0) is the signed-in customer's own data.
Its types come from the generated contract, like every other response.

| Method                                        | Route                                       |
| --------------------------------------------- | ------------------------------------------- |
| `me()`                                        | `GET /account/v1/me`                        |
| `updateMe({ firstName, lastName, phone })`    | `PATCH /account/v1/me`                      |
| `deleteMe()`                                  | `DELETE /account/v1/me`                     |
| `addresses()`                                 | `GET /account/v1/addresses`                 |
| `createAddress(input)`                        | `POST /account/v1/addresses`                |
| `updateAddress(id, input)`                    | `PATCH /account/v1/addresses/{addressId}`   |
| `deleteAddress(id)`                           | `DELETE /account/v1/addresses/{addressId}`  |
| `cards()`                                     | `GET /account/v1/cards`                     |
| `deleteCard(id)`                              | `DELETE /account/v1/cards/{cardId}`         |
| `orders({ kind, page, pageSize, site })`      | `GET /account/v1/orders`                    |
| `order(id)`                                   | `GET /account/v1/orders/{orderId}`          |
| `requestPasswordMail()`                       | `POST /account/v1/password`                 |
| `signOutEverywhere()`                         | `POST /account/v1/sign-out-everywhere`      |
| `favourites()`                                | `GET /account/v1/favourites`                |
| `addFavourite(productId, { variantId? })`     | `PUT /account/v1/favourites/{productId}`    |
| `deleteFavourite(productId)`                  | `DELETE /account/v1/favourites/{productId}` |
| `mergeCart({ cartId?, cartToken?, locale? })` | `POST /account/v1/cart/merge`               |
| `dataEntries()`                               | `GET /account/v1/data`                      |
| `createDataEntry(input)`                      | `POST /account/v1/data`                     |
| `updateDataEntry(entryId, input)`             | `PATCH /account/v1/data/{entryId}`          |
| `removeDataEntry(entryId)`                    | `DELETE /account/v1/data/{entryId}`         |
| `dataConsentNotice({ locale? })`              | `GET /account/v1/data/consent-notice`       |

`me()` says how the login signs in, `signInMethod: 'CODE' | 'PASSWORD'`, once the platform's
contract carries it. Only a `PASSWORD` login (a business login) has a password, so only it is
offered `requestPasswordMail()`; for a `CODE` login the route refuses with
`ACCOUNT_SIGNS_IN_WITH_CODE`. An older platform sends no `signInMethod`: treat that as a password.

`cards()` lists the cards the person saved on the payment provider's page when they paid signed in,
with a provider that keeps saved cards (Straumur), as `{ data }`, newest first, `[]` for none. A
guest checkout never saves one. Each card is
`{ id, brand, last4, expiryMonth, expiryYear, createdAt }` and never a card number or a token.
`brand` is one set for every payment provider (contract 6.46.0): `VISA`, `MASTERCARD`,
`AMERICAN_EXPRESS`, `MAESTRO`, `DISCOVER`, `DINERS_CLUB`, `JCB` or `UNIONPAY`, and `''` when
unknown; show a value you do not know as an unknown brand, as the platform may add one. `last4` is
the last four digits, empty when unknown, and `expiryMonth` and `expiryYear` are 0 when unknown. `deleteCard(id)` tells the provider first, so the card is no longer
offered at checkout. Cards are the person's own, not a customer's, so they take no `X-Customer-Id`.

`kind: 'ORDER'` (the default) is web orders and purchases in the shop; `kind: 'SALES_ORDER'` is a
business customer's orders on account, read one at a time with `salesOrders.get(id)`. A login that
buys for several companies names the one it acts for with an `X-Customer-Id` header. Every answer is
`Cache-Control: private, no-store`.

An organisation with several websites shares one sign-in, so a customer's orders from every website
are theirs. `site: 'CURRENT'` lists only the orders bought on the website the request is on (the
platform knows it from the host the site router serves, never from anything the page sends) and the
orders that record no website: purchases in the shop, orders from before orders recorded their
website, and orders placed outside a website. `site: 'ALL'` (the default) lists every order. On a
host that is no website, `CURRENT` lists every order too. The starter's `account-orders` block asks
for `CURRENT`.

Refusals are `EldraHttpError`s; branch on `errorId`:

| Status | `errorId`                                                                                   | Meaning                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 401    | `SHOP_TOKEN_INVALID`                                                                        | Not signed in (any more): send them to sign in.                                                                  |
| 400    | `ACCOUNT_PROFILE_INVALID`, `ACCOUNT_ADDRESS_INVALID`                                        | A field is wrong; `errors.field` names it for a profile.                                                         |
| 403    | `ACCOUNT_ADMIN_REQUIRED`                                                                    | A company's buyer may read its addresses, not change them.                                                       |
| 403    | `SHOP_REAUTH_REQUIRED`                                                                      | Deleting the account or a card needs a sign-in from the last 15 minutes: sign in again (above). Still signed in. |
| 404    | `ACCOUNT_ORDER_NOT_FOUND`, `ACCOUNT_ADDRESS_NOT_FOUND`                                      | Not this customer's, or it does not exist.                                                                       |
| 404    | `PAYMENT_SAVED_CARD_NOT_FOUND`                                                              | Not the person's card, or removed already: read the list again.                                                  |
| 409    | `ACCOUNT_FIELD_NOT_EDITABLE`                                                                | A business login's phone, or one the shop's books keep.                                                          |
| 409    | `ACCOUNT_ADDRESS_LIMIT`, `LOCATION_MANAGED_BY_SOURCE`                                       | Too many addresses; an address the shop's books keep.                                                            |
| 409    | `ACCOUNT_DELETE_BUSINESS_LOGIN`, `ACCOUNT_DELETE_SHARED_CUSTOMER`, `ACCOUNT_DELETE_BLOCKED` | The account cannot be deleted here; the shop can. Nothing changed.                                               |
| 409    | `ACCOUNT_SIGNS_IN_WITH_CODE`                                                                | A password mail for a login that signs in with a code by email.                                                  |
| 409    | `ACCOUNT_FAVOURITE_LIMIT`                                                                   | A new favourite on a full list; `errors.limit` is the limit (500).                                               |
| 429    | `ACCOUNT_MAIL_TOO_SOON`                                                                     | A password mail went a few minutes ago.                                                                          |
| 503    | `PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE`                                                   | The provider did not remove the card, so it stays: try again.                                                    |

The cart step's own refusals are in [Favourites and the cart at sign-in](#favourites-and-the-cart-at-sign-in).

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

The starter's Check out is a real `<a href>` to the plain link. A plain left click by a shopper who
may be signed in is taken over: it asks for a code and goes to the link with it, or to the plain link
when there is no code, the call fails or it takes more than five seconds. One code is asked for at a
time, so a double click goes once. Every other click is the link's own. Blocks call
`useStorefront().cart.goToCheckout(event)` (`app/storefront/checkout.ts`). The storefront reads the
session once per page load where the site signs anyone in (below); a click before that read has
answered, or after it failed, waits for a read within the same five seconds rather than going as a
guest, because a guest is refused a cart that is the account's. Only a shopper the page knows is
signed out, or a site that signs nobody in, follows the plain link at once.

### Favourites and the cart at sign-in

A shopper builds a cart and a list of favourites before signing in, on whatever device is at hand.
Signing in moves both onto the account, so they follow the person to the next device, and signing
out leaves them there.

**Favourites** are the person's own, whichever customer they act for (a company's shared login shares
one list), so they take no `X-Customer-Id`. `favourites()` answers `{ data: [{ productId, variantId?,
addedAt }] }`, newest first, and leaves out every product the shop no longer sells online; one the
shop sells again comes back. `addFavourite` is idempotent: a product already on the list keeps its
place and its `addedAt`, `variantId` replaces the variant kept, and leaving it out keeps it.
`deleteFavourite` succeeds when the product was not on the list. A list holds at most 500, and a new
product on a full one is 409 `ACCOUNT_FAVOURITE_LIMIT` with `errors.limit`. The list names product
ids only: read the products with the product list's `filter=id:in:<ids>`.

A storefront that keeps a favourites list of its own for a signed-out visitor adds it to the account
at sign-in, then reads and writes the account while the person is signed in:

```ts
const { data: kept } = await client.account.favourites();
const onAccount = new Set(kept.map((favourite) => favourite.productId));
for (const productId of browserList.filter((id) => !onAccount.has(id)).reverse()) {
  try {
    await client.account.addFavourite(productId);
  } catch (error) {
    if (isEldraError(error, 'ACCOUNT_FAVOURITE_LIMIT')) break; // say once that the list is full
    throw error;
  }
}
```

Add the oldest first, so the product saved last is the newest on the account as well.

**The cart** step is `mergeCart`: call it once the shopper has signed in, and again after they switch
the customer they act for. It acts for the active customer, so a login that buys for several sends
`X-Customer-Id`. The account's cart is that customer's open cart that changed last.

- **With the cart on screen** (`cartId`; its token goes as `X-Cart-Token`, which the client sends
  from the tokens it kept when `cartToken` is left out), the account's cart is merged into it and
  closed: a variant on both adds up, and the cart keeps its id, currency and codes and becomes the
  customer's. Keep using the same id.
- **With no cart on screen**, as on a new device, `cart` is the account's own cart with a new
  `accessToken`, which the client keeps as it keeps a new cart's. Keep its id the way you keep a new
  cart's. Another device's token for that cart stops working; signed in, that device needs none.
  `cart` is absent when the account has no cart.

```ts
const merge = await client.account.mergeCart({ cartId: keptCartId ?? undefined, locale: 'is-IS' });
if (!merge.paymentPending && merge.cart) rememberCartId(merge.cart.id);
if (merge.leftOut.length > 0) tellTheShopper(merge.leftOut); // once
```

The answer is `{ cart?, merged, paymentPending, leftOut }`. `leftOut` lists the account's lines that
could not be added, each `{ productId, variantId, quantity, title, reason }`, the title in `locale`;
tell the shopper once. `reason` is `NOT_SOLD_IN_CURRENCY` (the cart's currency), `UNAVAILABLE` (the
shop no longer sells it) or `INSUFFICIENT_STOCK`. While either cart has an order waiting for payment
nothing is merged: `paymentPending` is true, the cart sent was only made the customer's, and there is
nothing new to take up or to tell the shopper. Calling it again is harmless.

| Status | `errorId`                                               | What to do                                                                                   |
| ------ | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 404    | `CART_NOT_FOUND`                                        | The cart on screen is gone (or its token is wrong): drop it and call again without `cartId`. |
| 403    | `CART_ACCESS_DENIED`                                    | The cart on screen is another customer's: drop it and call again without `cartId`.           |
| 409    | `CART_CUSTOMER_UNAVAILABLE`, `CART_CUSTOMER_PRICES_OFF` | The cart cannot be this customer's, as a cart write would answer. Keep the cart as it is.    |
| 503    | `CART_MERGE_UNAVAILABLE`, `CART_PRICES_UNAVAILABLE`     | Nothing changed: keep the cart and try again later.                                          |

**Signing out leaves the cart with the account.** Forget the cart id and its token, and start a new
guest cart at the next add: the old cart is the customer's now, and a guest write to it is refused.

#### What the starter does

The starter keeps both in step with the session (`app/storefront/accountSync.ts`). Where the site
signs anyone in, the storefront plugin reads the session once per page load after mount, so a
shopper who comes back from signing in to any page is caught; nothing is read where nobody can sign
in.

- **The wishlist.** Signed out, it is the browser's list, as before. At sign-in the browser's list is
  added to the account, oldest first; a product the shop no longer sells is dropped rather than
  sent. At the account's limit it stops and says once that the list is full and some products saved
  on this device were not added. What it added, what was on the account already and what did not fit
  leaves the browser; a product it could not send for another reason (a failed call) stays and is
  added on the next page. Signed in, the header's count, the hearts and `/wishlist` show the account's
  favourites, and a save or removal changes the list on screen at once and the account a moment
  later; one the account refuses is undone and said (the list is full, or "could not be changed").
  The account keeps product ids and the wishlist shows handles, so the storefront turns one into the
  other with one catalogue read (`filter=id:in:` or `filter=slug:in:`, 50 at a time). Signed out
  again, the wishlist is the browser's list, which the sign-in emptied: the account's favourites are
  not copied into a browser someone else may use.
- **The cart.** At sign-in it runs the cart step once for the person and the customer they act for,
  with the cart the browser keeps or without one, and keeps the cart the answer names, token and
  all. A cart on screen the platform refuses as gone or as another customer's is let go and the
  account's own cart asked for instead. Lines left out are named once in a toast, grouped by why,
  with View cart. On `paymentPending` nothing changes and nothing is said. A refusal that will not
  change (409) keeps the cart and is not asked again; a 503 or a failed call keeps the cart and is
  asked again on the next page. The browser notes that the step is done in `localStorage`
  (`eldra.storefront.accountCart`, a short hash of the email and the customer id, never the address
  itself). When the session answers signed out while that note is there (the shopper signed out
  here, everywhere, or their session ended), the browser forgets the cart id and its token at once,
  and the next add starts a new guest cart.

## Saved data

A shop can keep details beside the account that are not an address or a name: an optician's
prescription, a pet, the car a parts shop fits. The merchant defines each as a data type in Studio
(Settings, Data types), or a theme seeds it ([Data types](theme-reference.md#data-types)); this is
the part of the account where the shopper keeps their own. Only a type marked as used on accounts
appears here.

**What the shopper sees.** `/account-data` (the `account-data` block) lists each type with the
entries saved under it, an Add button, and Edit and Remove on every entry. A type that allows one
entry (`entries: 'ONE'`, the default) has one card and no Add once it exists; a type that allows
many (`'MANY'`) lists its entries oldest first, each with a label ("Anna's glasses"), up to the
platform's limit, after which Add goes (`DATA_ENTRY_LIMIT_REACHED` carries it as `errors.limit`).
A refused save says why: the limit is reached, or the details changed since the page loaded.
The account pages' row of links (`AccountNav`) shows "Saved details" only when the shop keeps a
data type on accounts, found by one public read per visit, so a shop with none shows no link, and
the page itself says the shop keeps no details. The `types` list on the block narrows the page to
some type keys.

**One form for every field type.** The form is built from the type's definition, a control for
each of the eight field types: TEXT (one line), LONG_TEXT (a text area), NUMBER and DECIMAL (a
text field that takes the shopper's decimal comma), SINGLE_CHOICE (radio buttons up to six
options, a select above), MULTIPLE_CHOICE (checkboxes, with the type's minimum and maximum count),
DATE (the kit's `FieldDatePicker`, written `YYYY-MM-DD`) and YES_NO (a checkbox: unticked is an
answer, `false`, not a missing one). Each field's checks come from its definition (required, text
length, a pattern, a number's range, a count of choices) and run in the browser as the platform
runs them (`blocks/account-data/parts/dataRules.ts`), so the shopper is told while they can fix
it. The platform checks again, and a refusal (`DATA_TYPE_VALUES_INVALID`) names each field and why
in `errors.fields`; the form puts each reason under its field. A field the merchant retired keeps
its stored value, which the shopper cannot change.

**Private values.** A field marked `sensitive` (health details, say) is stored encrypted, and a
read answers `{ hidden: true }` in place of its value unless the sign-in is under 15 minutes old
(`revealed` on the list says which). The page shows "Hidden" with "Sign in again to see or change
private details."; its button is `account.reauthHref(…)`, the same fresh sign-in as
[deleting an account](#a-fresh-sign-in-for-deleting). The action waits in `sessionStorage`
(`edit-private-data`), so when the person is back the page says why they were asked to sign in and
shows the private values; the form does not open again by itself, and anything typed into it before
the sign-in is not kept, so they open it and enter it again. Setting a private value also
needs **consent**: the form shows the platform's own sentence (`dataConsentNotice()`, with its
version) beside an unticked box, and sends the version back as `consent.noticeVersion`. The
sentence is never local copy, because the version on record is the proof. A change to the wording
since the page loaded is refused (`DATA_ENTRY_CONSENT_CHANGED`) and the form shows the new
sentence. An entry saved with no private value asks nothing. Where a type has a required private field, Add
waits for a fresh sign-in ("Sign in again to add one."), because that field cannot be filled on an
old one.

**A buyer under a company** sees the company's details, as with addresses, but only its admins
change them: the page has no Add, Edit or Remove for a buyer (`ACCOUNT_ADMIN_REQUIRED` from the
platform if one is tried), and says the company's account admins keep these details. The entries
belong to the customer the request names (`X-Customer-Id`), not to the login.

`account.dataTypes()`, `dataEntries()`, `saveDataEntry()`, `removeDataEntry()` and
`dataConsentNotice()` in `app/storefront/account.ts` carry it, and never throw: a failure is a
`reason` (`invalid` with `fields`, `conflict` with the `errorId` and `limit`, `reauth`, `forbidden`,
`unavailable`, `not-found`). The in-memory demo account checks values the way the platform does, so
Storybook and the block specs exercise every refusal.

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

The starter seeds six pages, each a header, one account block (its node locked, so it cannot be
deleted) and a footer:

| Path                  | Block               | What it is                                                                                         |
| --------------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| `/sign-in`            | `account-sign-in`   | A sign-in button to the platform, and who is signed in once they are.                              |
| `/account`            | `account-profile`   | Details (edit names and a consumer's phone), saved cards, password mail, sign out, delete.         |
| `/account-orders`     | `account-orders`    | This site's orders newest first, ten to a page; a business login gets a tab for orders on account. |
| `/account-order?id=…` | `account-order`     | One order: items, totals, address and delivery. `&kind=SALES_ORDER` for a sales order.             |
| `/account-addresses`  | `account-addresses` | Add, edit, remove and choose the default; a company's buyer reads them only.                       |
| `/account-data`       | `account-data`      | The saved details the shop's data types keep on an account ([Saved data](#saved-data)).            |

`/sign-in` is for everyone. The five account pages are seeded for signed-in visitors
(`audience: { audience: 'SIGNED_IN' }` on their page seeds; see
[Pages only some visitors may see](theme-reference.md#pages-only-some-visitors-may-see)), so the
site's router sends a signed-out visitor straight to the platform's sign-in and back: the header's
Account button leads to `/account` and needs no sign-in page in between. Each page still renders
nothing private when it is built, because the account is read after the page loads, and where the
router does not check audiences (a preview, a site hosted elsewhere) a visitor who is not signed in
sees the sign-in button instead. A seed only creates a page the site does not have yet, so a site
seeded before keeps its account pages for everyone until the merchant sets their audience in the
builder's page settings. A page of the merchant's own that must only reach signed-in shoppers (a
members' price list, a trade catalogue) is marked the same way there.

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

`account-addresses` draws its address with `@eldrajs/ui`'s `AddressFields`, so typing an address
in Iceland works as at the hosted checkout: the street offers addresses from the register, a picked
address fills in its postcode and a postcode its town. The reads are the site router's
`/_eldra/postcodes` and `/_eldra/addresses` (`addressLookup` on the account, `null` where there is no
router); a site of your own reads the hosted checkout's host instead (`createAddressLookup` without
`baseUrl`, [Helpers](sdk/helpers.md#address-lookup)).

The phone on an address and on `account-profile` is `@eldrajs/ui/phone`'s `PhoneInput`, the field
the hosted checkout uses, starting at the shop's country (`useRegion()`, Iceland without one). It
saves the number in E.164 (`+3545812345`) and refuses one that is not whole; a saved number reads
spaced in the shop's country (`581 2345`) and with its dialling code otherwise (`+1 503 555 0142`).
The country names are `@eldrajs/sdk/format/display-names`', because Chrome has no Icelandic ones.
The starter depends on `libphonenumber-js`, the field's optional peer.

`account-profile` shows its password section ("Email me a link") only to a login whose
`signInMethod` is `PASSWORD`, a business login; a personal login, which signs in with a code, has no
password to set. When the platform does not say (`signInMethod` absent), the section stays.

`account-profile` lists the person's saved cards under their details: each by brand ("Visa", or
"Card" when the brand is unknown or one the theme does not name), "ending in 1234" when the last four are known, and its expiry
(MM/YYYY) when known, with Remove behind a confirmation. A removal the provider did not make
(`PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE`) keeps the card and says to try again in a moment; a card
already gone (`PAYMENT_SAVED_CARD_NOT_FOUND`) is taken off and the list read again. With none it
says so, and that the payment page offers to save a card when the person pays signed in. Where the
read answers that the shop lists none (`FEATURE_DISABLED`, a 503, or a platform before contract
6.45.0, whose route answers 404) the section is left out; any other failed read offers Try again.
The storefront's `account.cards()` and `account.deleteCard(id)` carry it, and `cardBrandName` and
`cardExpiry` in `app/storefront/account.ts` word a card.

When deleting the account or removing a card is refused for an old sign-in
([A fresh sign-in for deleting](#a-fresh-sign-in-for-deleting)), the storefront's account answers
`reason: 'reauth'` (never `signed-out`, so the session, the cart and the favourites stay) and
`account-profile` sends the person to `account.reauthHref(returnTo, email)`: the sign-in again, in
the page's language, with their email filled in. The action waits in the tab's `sessionStorage`
(`app/storefront/accountReauth.ts`; a card's id never goes into a URL) for 15 minutes, on that page
only. Back on `/account` the same confirmation opens again, for the same card, with the note "To keep
your account safe, we asked you to sign in again to confirm it's you."; the person still presses
the button, and Escape puts focus on the Remove or Delete account button it belongs to. A second
refusal right after coming back says it could not confirm it is them, and sends them nowhere, so a
sign-in that does not count cannot loop.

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

## Open

- 2026-12-14: reopening the saved data form with what the person had typed, after they sign in again
  to see or change private details, is not built; they open the form again and retype.
