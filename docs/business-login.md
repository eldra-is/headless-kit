# Business login

Business customers, and consumers on a shop with customer accounts, sign in to the shop's own
login. **The platform holds the session.** A site served by Eldra's site router (anything deployed
with `eldra-theme deploy`, and every site Eldra builds) sends the visitor to
`/_eldra/account/login?returnTo=…` on its own host; the platform signs them in, sets one HttpOnly
cookie on that host and brings them back. No storefront holds a client secret, a token or a session
store. That is the way to do it: [My account](my-account.md) has the routes, the SDK helpers and the
starter's pages.

```ts
import { createEldraAccountSession, createEldraClient } from '@eldrajs/sdk';

const session = createEldraAccountSession();
location.assign(session.loginUrl('/account')); // sign in, then back to /account

const me = await session.session(); // { signedIn, user, activeCustomer, customers }
// Account and sales order calls go through the site's own /_eldra/api with the cookie.
const client = createEldraClient({ apiBaseUrl: '/_eldra/api', orgId });
await client.account.orders({ kind: 'SALES_ORDER' });
```

A business login sees its company's sales orders in the same account pages (`kind=SALES_ORDER`),
and `salesOrders.*` take the session the same way.

## If you host the site yourself

A site you host yourself (a server of your own, or a Worker in front of your static files) is not
behind the site router, so nothing answers `/_eldra/*` on its host until your server does. It
stands in for the router with a **storefront server key**: a credential for one organisation that
lets your server sign requests to the platform the way the router signs them. Then the platform
holds the session exactly as on a site Eldra serves, and your server holds no token and no session
store.

1. **Create a storefront server key** in Studio, in the shop's customer accounts settings. It is
   shown once, as `eldra_ssk_…` (the shape of every Eldra token, so secret scanners find it); copy it
   then.
2. **Store it as a server secret** (`wrangler secret put`, your host's secret store), never in a
   file in the repository, never in public runtime config, never in anything sent to a browser.
   Anyone holding it can act as your site for its organisation. If it leaks, revoke it in Studio
   and create another.
3. **Mount the proxy on `/_eldra/*`**, ahead of your own routes. `createEldraGatewayProxy` from
   `@eldrajs/sdk/server` answers `/_eldra/account/*` and `/_eldra/api/*` and gives `null` for
   every other path, so your server falls through to its own pages:

   ```ts
   import { createEldraGatewayProxy } from '@eldrajs/sdk/server';

   const proxy = createEldraGatewayProxy({
     gatewayOrigin: 'https://origin-web.eldra.app',
     orgId: env.ELDRA_ORG_ID,
     key: env.ELDRA_STOREFRONT_SERVER_KEY,
   });

   export default {
     async fetch(request: Request): Promise<Response> {
       return (await proxy(request)) ?? renderSite(request);
     },
   };
   ```

   [examples/node-script/gateway-proxy.ts](../examples/node-script/gateway-proxy.ts) is the
   type-checked version. In Nuxt or another Nitro server, call it from a catch-all server route
   (`server/routes/_eldra/[...path].ts`) with `toWebRequest(event)` and return its `Response`.

4. **Point it at the gateway's own host.** `gatewayOrigin` is web-gateway's origin,
   `https://origin-web.eldra.app` in production, not the public API host `web.eldra.app`: that
   host may sit behind a proxy that passes no cookie and no signing headers, and the sign-in would
   then never stick.
5. **Use the session as a router-hosted site does.** `createEldraAccountSession()` in the page,
   `createEldraClient({ apiBaseUrl: '/_eldra/api', orgId })` for account and sales order calls
   ([My account](my-account.md) has the routes and the helpers). A Nuxt theme turns on
   `sameOriginApi`.

What the proxy does, which is what the router does:

- **The organisation comes from the key**, never from the request. The host it signs is the request
  URL's hostname (lowercased, no port), so behind a proxy of your own make sure the `Request` your
  server builds carries the public host.
- **Only two cookies travel**: `__Host-eldra_session` and `__Host-eldra_pc` go up, and only their
  `Set-Cookie` comes back. Your own cookies never reach the platform, and the platform sets no
  other cookie on your site.
- **A fixed set of request headers passes** (`Accept`, `Content-Type`, `Origin`, the
  `Sec-Fetch-*` headers, `X-Cart-Token` and a few more). `Authorization`, `X-Customer-Id`,
  `X-Org-Id`, `CF-Connecting-IP` and any `X-Eldra-Router-*` a visitor sends are dropped.
- **Writes still have to come from your page.** The platform checks the browser's own
  `Sec-Fetch-Site` (else `Origin`), which the proxy passes unchanged; the signature does not stand in
  for it.
- **Redirects reach the browser** (`/_eldra/account/login` sends it to the shop's sign-in page), the
  body is streamed both ways, and the proxy keeps and logs nothing.
- **The visitor's address** goes to the platform for its per-address limits. By default it is
  `CF-Connecting-IP`, which is right on Cloudflare (a Worker, or a site proxied through Cloudflare)
  and wrong anywhere else, where a visitor can send it themselves. Elsewhere pass `clientIp`, a
  function from the request to the address your platform saw (`X-Real-IP` from a proxy that
  overwrites it, the socket's address), or one that answers `undefined`. Anything that is not an IP
  address is sent as none.
- If the platform cannot be reached it answers `502` with `errorId` `ROUTER_GATEWAY_UNAVAILABLE`,
  as the router does.

A key's request is signed with the time; a server whose clock is more than a minute off is refused.

## Keeping the session yourself (deprecated)

> **Deprecated.** Move to a storefront server key (above). The platform will rotate the
> `storefront` client's secret once sites have moved, and this arrangement stops working then.

A storefront with a server of its own can still keep the session itself, against the
organization's shop realm in Keycloak, and call the API with the access token. The rest of this
page is its rules. `@eldrajs/sdk` ships the pieces: URL builders for the authorize and logout
endpoints, PKCE, the code exchange and the refresh. It owns no session and no routes; your server
does.

[examples/node-script/business-login.ts](../examples/node-script/business-login.ts) is a
type-checked sketch of these rules as Web-standard `Request` → `Response` handlers. A fuller one, in
Nuxt with refresh races between servers, Redis sessions and tests, is on the storefront starter's
[`feat/b2b-customers` branch](https://github.com/eldra-is/storefront-starter/tree/feat/b2b-customers)
(`server/routes/auth/`, `server/utils/shop-session.ts`); it is not on the starter's `main`.

> **Never call the token endpoint from the browser with a client secret.** `exchangeAuthorizationCode`
> and `refreshTokens` take the storefront client's `clientSecret`. Anything bundled into client code
> is public. Run both on your server, keep the secret in private runtime config, and keep tokens
> on the server, never in `localStorage` and never in a cookie (see below).

The issuer is `${keycloakBaseUrl}/realms/shop-${orgId}` (`shopIssuer({ keycloakBaseUrl, orgId })`),
and the client id is `storefront` (`ELDRA_SHOP_CLIENT_ID`). `pkceChallenge(verifier)` is the S256
challenge on its own, if you make verifiers yourself.

### The flow

1. `createPkcePair()` and a random `state`; keep `codeVerifier`, `state` and the `redirectUri` in a
   short-lived pending-login session.
2. Redirect to `buildAuthorizeUrl({ issuer, clientId, redirectUri, state, codeChallenge, uiLocales })`.
   `uiLocales` (optional, a tag or a list, most preferred first, such as `'is'`) is sent as the
   OIDC `ui_locales` parameter so the login, password and error pages speak the storefront's
   language rather than the browser's. A tag written with an underscore (`is_IS`) is sent as the
   BCP 47 tag `ui_locales` takes (`is-IS`); a language the shop does not offer falls back to its
   default.
3. On the callback, take and delete the pending login, check `state`, then
   `exchangeAuthorizationCode(...)` with the `code`, the stored `codeVerifier` and the same
   `redirectUri`. Store the tokens under a **new** session id.
4. Before an access token expires (`expiresAt` is epoch milliseconds), call `refreshTokens(...)`.
5. Read the user with `client.customer.me({ headers: bearer(accessToken) })`.
6. Sign out with a same-origin `POST`: delete the session, end the Keycloak session from the
   server (back-channel), then redirect to
   `buildLogoutUrl({ issuer, clientId, postLogoutRedirectUri, idTokenHint })`.

Token endpoint failures throw `EldraOidcError` (`status`, `error`, `errorDescription`), for example
`invalid_grant` for a used or expired code. `customer.me()` throws `EldraHttpError`; branch on
`errorId`:

| Status | `errorId`                | Meaning and what to do                                                  |
| ------ | ------------------------ | ----------------------------------------------------------------------- |
| 401    | `SHOP_TOKEN_INVALID`     | Token missing, expired or from another realm: refresh or sign in again. |
| 403    | `SHOP_NO_MEMBERSHIP`     | The login buys for no customer company in this organization.            |
| 403    | `FEATURE_DISABLED`       | The organization has business sales turned off.                         |
| 503    | `SHOP_LOGIN_UNAVAILABLE` | The login service is unreachable: try again shortly.                    |

Build the client for `customer.me()` with the organization's UUID as `orgId`: the gateway refuses
an alias in `X-Org-Id` on a shop token with `SHOP_TOKEN_INVALID`.

### Where tokens live

Keep tokens in a server-side session store, and put only an opaque random session id in the
cookie. Three Keycloak JWTs (access, refresh, id) routinely exceed the 4 kB a browser allows for
one cookie, so a cookie that carries them is silently dropped. The id is the only thing the
browser holds: at least 128 random bits, `HttpOnly`, `Secure` in production, `SameSite=Lax`. Store
the tokens under that id with a TTL equal to the refresh token's expiry (`refreshExpiresAt`), and
delete the entry on logout. Memory works for one server only; use Redis, KV or a database behind
more than one.

### Rules

- **`state`** must be unguessable (at least 128 random bits) and single-use: delete the pending
  login on the first callback, valid or not.
- **Rotate the session id at sign-in.** The callback stores the tokens under a fresh id and sets a
  new cookie. Reusing the id the browser arrived with lets someone who planted that id (session
  fixation) ride the signed-in session.
- **Logout is a `POST` from your own page,** never a `GET` a third-party image tag can trigger.
  Accept it only when `Sec-Fetch-Site` is `same-origin`, or, when a browser sends no fetch
  metadata, when `Origin` equals your site's origin. Then delete the session, revoke the refresh
  token with a back-channel `POST` to `${issuer}/protocol/openid-connect/logout`
  (`client_id`, `client_secret`, `refresh_token`; best effort), and answer `303` to
  `buildLogoutUrl(...)` so Keycloak clears its own cookies too.
- **`id_token_hint`** ends up in server logs and can leak through referrers. Send the logout
  redirect with `Referrer-Policy: no-referrer` and do not log the URL.
- **Your site's origin** builds `redirectUri` and `postLogoutRedirectUri`, and Keycloak checks both
  against the client's registration (`post_logout_redirect_uri` must be registered on the
  `storefront` client). Behind a proxy, read `X-Forwarded-Proto` and `X-Forwarded-Host` only when
  that proxy overwrites them on every request; otherwise any client can set them. Without such a
  proxy, use the request's own URL.
- **Time out token calls.** `exchangeAuthorizationCode` and `refreshTokens` take a `fetch` option;
  pass one that adds `signal: AbortSignal.timeout(...)` (the sketch's `timedFetch`) so a stalled
  identity provider cannot hold requests open.
- **On `invalid_grant` during a refresh** the session is over: delete it and answer 401. With more
  than one server, another one may have refreshed first and rotated the token; the starter
  re-reads the store before ending the session.
- **`refreshExpiresAt`** is `undefined` when the server sent no `refresh_expires_in`; pick a TTL
  yourself then.
- **Log the OAuth `error` code only,** never the request, the code or any token.

### The sketch

[examples/node-script/business-login.ts](../examples/node-script/business-login.ts) wires the rules
above into four handlers: `login`, `callback`, `me` and `logout`, over a `SessionStore` you supply.
It imports `EldraOidcTokens` for the stored shape and uses a `timedFetch` for every token call. In
Nuxt, mount them from Nitro routes with `toWebRequest(event)`; the access token goes to the gateway
only as `Authorization: Bearer`, and the SDK never stores it.
