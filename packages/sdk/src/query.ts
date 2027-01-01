/**
 * How the client spells a request's query (`buildUrl`), shared with `liveListPath` (`live.ts`) so a page marks a
 * catalog read exactly as the client sends it.
 */

/**
 * Query parameters the gateway declares as repeatable (`explode: true`): one
 * `key=` entry per value, never a comma-joined one. Every other array
 * parameter (`sort`, `fields`) is declared `explode: false` and stays
 * comma-separated.
 *
 * `filter` has to be in here — a filter token is `[groupIndex:]field:op:value`
 * whose value may itself contain commas (`slug:in:a,b`), so joining several
 * tokens into one parameter runs them together and every token after the first
 * is lost. The catalog product filters (`categoryId`, `collectionId`, `brandId`, `option`,
 * `ext` on `GET /catalog/v1/products/list` and
 * `GET /catalog/v1/collections/{slug}/products`) are declared the same way, and
 * each is an OR over its values: comma-joined, `categoryId=a,b` is one id the
 * catalogue has never heard of, so a shopper ticking two categories would see
 * nothing rather than both.
 */
const REPEATED_QUERY_KEYS: ReadonlySet<string> = new Set([
  'filter',
  'categoryId',
  'collectionId',
  'brandId',
  'option',
  'ext',
  'extRange',
]);

export function appendQueryValue(searchParams: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null || value === '') {
    return;
  }
  if (Array.isArray(value)) {
    if (REPEATED_QUERY_KEYS.has(key)) {
      for (const entry of value) {
        if (entry === undefined || entry === null || entry === '') continue;
        searchParams.append(key, String(entry));
      }
      return;
    }
    searchParams.set(key, value.map(String).join(','));
    return;
  }
  searchParams.set(key, String(value));
}
