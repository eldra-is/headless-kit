/**
 * **Arriving at a prerendered listing with a query** — the framework-free half (WS-2020).
 *
 * A category or collection page is prerendered once, unfiltered, and every query string gets that
 * same HTML: `/categories/knitwear?sort=price-asc&price=-14090` paints the default list first, and
 * the app only reads the query and asks for the filtered list once it has loaded. To keep the
 * shopper from seeing a list that is about to be replaced, the page is **marked** before its first
 * paint, and a listing that sees the mark draws skeletons in place of its prerendered results until
 * its first read answers.
 *
 * The contract, the same for every framework:
 *
 * - **The mark** is `data-eldra-listing-query` on `<html>`, its value the query keys that asked for
 *   a fresh read, each `encodeURIComponent`-ed and joined by a space. It is set by whichever of two
 *   writers comes first, both of which run before the body paints and both of which use the same
 *   rule ({@link listingQueryMarkValue}): {@link listingQueryHeadScript}, an inline script a framework
 *   integration writes into the head (`@eldrajs/theme-nuxt` does it for every page), and Eldra's
 *   site router, which sets the attribute on the HTML it serves.
 * - **A listing's prerendered results** carry `data-eldra-listing-results`, and the skeleton shown
 *   over them while the page is marked carries `data-eldra-listing-arrival`. How the two are drawn
 *   is the theme's own CSS; the starter's is in its `app/assets/main.css`. That CSS also reveals the
 *   results again after a few seconds whatever happens, so a page whose app never loads is never
 *   left without its list.
 * - **The listing takes the mark** once it is mounted ({@link takeListingQueryMark}), from then on
 *   shows its own loading state, and the mark is removed.
 *
 * A page without a query that needs a read is never marked and paints exactly the prerendered HTML.
 */

/** The attribute on `<html>` that marks a page as arriving with a listing query. */
export const LISTING_QUERY_ATTRIBUTE = 'data-eldra-listing-query';

/** The attribute on a listing's prerendered results (the cards, their count, the paging). */
export const LISTING_RESULTS_ATTRIBUTE = 'data-eldra-listing-results';

/** The attribute on the skeleton a listing draws over its results while the page is marked. */
export const LISTING_ARRIVAL_ATTRIBUTE = 'data-eldra-listing-arrival';

/**
 * The query keys in `search` that ask a listing for a fresh read, sorted, each once.
 *
 * **A denylist, not an allowlist**: a listing's filter keys are open-ended (a store's own variant
 * option keys, `?fabric=linen`), so there is no closed list to match against before any read has
 * answered. What is left out is everything known *not* to change a listing:
 *
 * - campaign and click tracking (`utm_*`, `gclid`, `fbclid`, `ref` and the like), which arrive on
 *   most shared links and would otherwise put a skeleton on every one of them;
 * - the kit's own keys that are not a listing's: `q` (the search page, which reads on the client
 *   anyway), `token`, `columns` (a layout choice, no read), `locale`, `lang`, `currency`,
 *   `returnTo`, `reauth`, and the Studio preview's `draft`, `render` and `siteId`;
 * - an empty value, and `page=1`, which is the prerendered page itself.
 *
 * A key a page has no listing for (a product page's own query, say) still marks it. That costs
 * nothing where there is no listing to react, and a listing whose read turns out to change nothing
 * drops its skeleton as soon as it knows.
 *
 * **Self-contained on purpose**: {@link listingQueryHeadScript} inlines this function's own source
 * into the page head, so it may reference nothing outside its own body and is written in plain
 * ES5 (no spread, no arrow functions, no `includes`).
 */
export function listingQueryKeys(search: string): string[] {
  var ignored = [
    'q',
    'token',
    'columns',
    'locale',
    'lang',
    'currency',
    'returnTo',
    'reauth',
    'draft',
    'render',
    'siteId',
    'ref',
    'gclid',
    'gbraid',
    'wbraid',
    'dclid',
    'fbclid',
    'msclkid',
    'ttclid',
    'twclid',
    'yclid',
    'igshid',
    'li_fat_id',
    'mc_cid',
    'mc_eid',
    'srsltid',
    'epik',
    '_ga',
    '_gl',
  ];
  var keys: string[] = [];
  new URLSearchParams(search).forEach(function (value, key) {
    if (value === '' || key.indexOf('utm_') === 0 || ignored.indexOf(key) !== -1) return;
    if (key === 'page' && value === '1') return;
    if (keys.indexOf(key) === -1) keys.push(key);
  });
  keys.sort();
  return keys;
}

/**
 * The value {@link LISTING_QUERY_ATTRIBUTE} takes for `search`, or `null` when the page is not to be
 * marked. The one rule both writers use: the head script inlines it, the site router imports it.
 *
 * Self-contained for the same reason as {@link listingQueryKeys}, which it receives as an argument
 * rather than calling by name, so the inlined copy calls the inlined copy.
 */
export function listingQueryMarkValue(
  search: string,
  keysOf: (search: string) => string[] = listingQueryKeys
): string | null {
  var keys = keysOf(search);
  if (keys.length === 0) return null;
  var encoded: string[] = [];
  for (var i = 0; i < keys.length; i++) encoded.push(encodeURIComponent(keys[i]!));
  return encoded.join(' ');
}

/**
 * The inline script that marks the page, for a framework integration to write into `<head>` ahead
 * of anything that paints. It reads `location.search`, applies {@link listingQueryMarkValue} and
 * sets the attribute; it does nothing else, and any error leaves the page unmarked, which is
 * today's behaviour. No `<script>` tags: the integration adds its own.
 */
export function listingQueryHeadScript(): string {
  return (
    '(function(){try{' +
    'var v=(' +
    listingQueryMarkValue.toString() +
    ')(location.search,' +
    listingQueryKeys.toString() +
    ');' +
    'if(v!==null)document.documentElement.setAttribute(' +
    JSON.stringify(LISTING_QUERY_ATTRIBUTE) +
    ',v);' +
    '}catch(e){}})();'
  );
}

/** The decoded keys a mark value carries. */
function keysOfMark(value: string): string[] {
  const keys: string[] = [];
  for (const part of value.split(' ')) {
    if (part === '') continue;
    try {
      keys.push(decodeURIComponent(part));
    } catch {
      // A malformed part (hand-edited HTML) is skipped; the mark itself still counts.
    }
  }
  return keys;
}

/**
 * The keys the page was marked with, or `null` when it was not marked — and the mark is removed.
 *
 * For a listing to call once it is mounted, at which point it shows its own loading state instead.
 * The removal waits a microtask, so every listing mounted in the same pass reads the mark before
 * it goes (a framework mounts a page's components in one synchronous pass), and still happens
 * before the browser paints again. Without a document (a server render, a test) it returns `null`.
 */
export function takeListingQueryMark(
  doc: Document | undefined = globalThis.document
): string[] | null {
  const root = doc?.documentElement;
  if (!root) return null;
  const value = root.getAttribute(LISTING_QUERY_ATTRIBUTE);
  if (value === null) return null;
  queueMicrotask(() => root.removeAttribute(LISTING_QUERY_ATTRIBUTE));
  return keysOfMark(value);
}
