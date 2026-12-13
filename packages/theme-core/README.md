# @eldrajs/theme-core

Framework-free core of the Eldra theme SDK: the client that talks to the Studio gateway, stega
encoding/decoding for the visual editor, the overlay runtime that drives in-place editing, layout
CSS, rich-text position mapping, design tokens and image framing. It imports no framework — no
Vue, no Nuxt, no DOM library — so any framework binding (`@eldrajs/theme-vue`, a future React
binding, …) can be built on top of it. The Studio &lt;-&gt; theme postMessage protocol lives at
the `./bridge` subpath, alongside `./stega`, `./overlay`, `./preview-router`, `./layout`,
`./dynamic-route`, `./template-layout`, `./reusable`, `./design-tokens` and `./image-framing`.

```bash
pnpm add @eldrajs/theme-core
```

## Usage

```ts
import { createEldraClient, stripStega } from '@eldrajs/theme-core';

const client = createEldraClient({ gatewayUrl: 'https://api.example.com', orgId: 'org_123' });
const page = await client.getEntry('page', 'home');
const title = stripStega(page.data.title);
```

## Locale fallback inside a `link` field

A `link` field's value is a per-locale record, projected client-side to the active locale's node
(exact locale, then language, then the first key). Pass `defaultLocale` — the organisation's
default content locale — to fill, per field, anything the chosen node leaves untranslated (missing,
empty, or whitespace-only) from the default locale's node instead, recursively:

```ts
const client = createEldraClient({
  gatewayUrl: 'https://api.example.com',
  orgId: 'org_123',
  defaultLocale: 'en-US',
});
```

`null` or omitted disables the fallback: the chosen node is used whole, as before.

## Retrying what the gateway refused for now

The gateway rate-limits a client by requests per minute, so a static build of a real site — a
`nuxi generate` is thousands of reads from one address in a few minutes — meets that limit
routinely. A `429` is not an answer, and neither is a `503` while the gateway restarts or a
connection the network drops, so the client asks again: **idempotent requests only**
(`GET`/`HEAD`/`OPTIONS` — a `POST` that timed out may well have been applied), at most five attempts
including the first, honouring `Retry-After` (seconds or HTTP-date, up to a minute) and otherwise
waiting 250 ms doubled per attempt, capped at 5 s, with jitter. Every other status — a `404`, a
`401` — is reported on the first answer, as before, so the preview's own token recovery is
unaffected. A dropped connection is told apart from a **malformed** request — an
unparseable URL, an invalid header name, a `GET` with a body — which fails on the first attempt,
because repeating it can only fail the same way.

```ts
const client = createEldraClient({
  gatewayUrl: 'https://api.example.com',
  orgId: 'org_123',
  retry: { attempts: 5, baseDelayMs: 250, maxDelayMs: 5000 }, // the defaults
});

// One request, no waiting:
createEldraClient({ gatewayUrl: '…', orgId: '…', retry: { attempts: 0 } });
```

A Nuxt theme sets this once, as `eldra.retry` in `nuxt.config.ts` — see
[@eldrajs/theme-nuxt](../theme-nuxt/README.md).

## Arriving at a listing with a query

A category or collection page is prerendered once, unfiltered, so a visitor opening
`/categories/knitwear?sort=price-asc&price=-14090` would see the default list paint before the app
reads the query and asks for the filtered one. `@eldrajs/theme-core/listing-query` is the
framework-free contract that keeps that list from being seen:

1. **Mark the page before it paints.** Write `listingQueryHeadScript()` into `<head>` as an inline
   script (`@eldrajs/theme-nuxt` does it for every page). It sets `data-eldra-listing-query` on
   `<html>` when the URL holds a key a listing reads; tracking keys, `columns`, empty values and
   `page=1` never mark a page. Eldra's site router sets the same attribute with the same rule, so a
   site Eldra hosts is marked whatever its framework.
2. **Prerender a skeleton beside the results.** Put `data-eldra-listing-results` on the listing's
   cards, count and paging, and render a skeleton with `data-eldra-listing-arrival` next to them.
   The theme's CSS hides the results and shows the skeleton only on a marked page, and shows the
   results again after a few seconds whatever happens (the starter's rules are in its
   `app/assets/main.css`).
3. **Take the mark once mounted.** `takeListingQueryMark()` returns the keys and removes the mark;
   from there the listing shows its own loading state until the read the URL asked for has
   answered. `@eldrajs/theme-vue`'s `useEldraListingArrival()` wraps this for Vue.

```ts
import { listingQueryHeadScript, takeListingQueryMark } from '@eldrajs/theme-core/listing-query';

// At build, in the page head:  <script>${listingQueryHeadScript()}</script>
// In the listing, once mounted:
const keys = takeListingQueryMark(); // null when the page was not marked
```

See [docs/theme-reference.md](../../docs/theme-reference.md) for the full theme integration guide.
