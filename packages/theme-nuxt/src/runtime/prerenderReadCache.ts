/**
 * The build's read cache (WS-1935): during a prerender, an identical public gateway read is made
 * once and answered from memory for every later route that asks for it.
 *
 * `nuxi generate` renders every route with fresh clients, so a build of the Northwind demo (928
 * routes, 600 of them currency pages) sent about 4,800 gateway reads for fewer than 500 distinct
 * URLs: the route template, the navigation's product and collection lists, the stock read and the
 * product itself, once per route, per locale and per currency copy. At sixteen routes at a time that
 * is more than the edge's per-client limit (3,000 a minute), which answers `429` with a
 * `Retry-After` of up to 60 s; the readers wait it out, and every route in flight stalls for 45 s or
 * more. Reading each URL once keeps the build far below the limit.
 *
 * {@link memoizeForPrerender} shares a few named lists between routes; this shares every read, by
 * URL, whichever client makes it (the theme's, the SDK's, a storefront's own).
 *
 * What it will hold, deliberately narrow:
 *
 * - **Prerender only.** The module's Nitro plugin installs it ({@link installPrerenderReadCache}) only under
 *   `import.meta.prerender`; an SSR deployment, `nuxi dev` and the browser never see it.
 * - **Public reads of the gateway only**: a `GET` under the configured gateway URL, without a body
 *   (or a `POST` read on {@link READS_BY_POST}, keyed by its body too) and without
 *   `credentials: 'include'`, whose headers are all on {@link CACHEABLE_HEADERS}. A read
 *   that carries anything else (a preview, cart or order token, a cookie, `Authorization`) goes to
 *   the network untouched. The build token is allowed: it is the build's own, the same on every read,
 *   and it changes the rate bucket, not the answer. It is never part of the key.
 * - **Answers only**: a `2xx` or a `404`. A `429`, a `5xx` or a failed connection is not kept, so
 *   the next caller (and the reader's own retry) asks again.
 * - **One build.** The store lives on `globalThis` like the memo's (`./prerenderMemoState.ts`) and
 *   is emptied when a prerender starts.
 */

/** Request headers a cacheable read may carry; any other header makes the read pass through. */
export const CACHEABLE_HEADERS: ReadonlySet<string> = new Set([
  'accept',
  'accept-language',
  'content-type',
  'user-agent',
  'x-org-id',
  'x-site-id',
  'x-request-id',
  'x-eldra-build-token',
]);

/**
 * Gateway reads that are a `POST` because their question is a list (the stock of a page's variants):
 * cached like a `GET`, keyed by their JSON body too. Paths are relative to the gateway URL.
 */
export const READS_BY_POST: ReadonlySet<string> = new Set(['/inventory/v1/stock/availability']);

/** Headers that never decide an answer, left out of the key: the build's credential, a trace id. */
const UNKEYED_HEADERS: ReadonlySet<string> = new Set(['x-eldra-build-token', 'x-request-id']);

interface CachedAnswer {
  status: number;
  statusText: string;
  headers: [string, string][];
  body: ArrayBuffer;
}

export interface ReadCacheStore {
  answers: Map<string, Promise<CachedAnswer | null>>;
  counters: { fetched: number; hits: number; passed: number };
}

const KEY = Symbol.for('@eldrajs/theme-nuxt:prerender-read-cache');
const holder = globalThis as unknown as Record<symbol, ReadCacheStore | undefined>;
const store: ReadCacheStore = (holder[KEY] ??= {
  answers: new Map(),
  counters: { fetched: 0, hits: 0, passed: 0 },
});

/** Empty the cache and its counters (a prerender starting, a test). */
export function clearPrerenderReadCache(): void {
  store.answers.clear();
  store.counters.fetched = 0;
  store.counters.hits = 0;
  store.counters.passed = 0;
}

/** Reads made (`fetched`), answered from the cache (`hits`), and not cacheable (`passed`). */
export function prerenderReadCacheStats(): { fetched: number; hits: number; passed: number } {
  return { ...store.counters };
}

/**
 * The cache key of a read, or `null` when the read must go to the network: not a `GET`, not under
 * `gatewayUrl`, a body, `credentials: 'include'`, or a header outside {@link CACHEABLE_HEADERS}.
 */
export function readCacheKey(
  gatewayUrl: string,
  input: RequestInfo | URL,
  init?: RequestInit
): string | null {
  const base = gatewayUrl.replace(/\/+$/, '');
  if (base === '') return null;
  // A `Request` object carries its own headers, body and signal: the gateway clients pass a URL, so
  // one is simply not cached rather than taken apart.
  if (typeof Request !== 'undefined' && input instanceof Request) return null;
  const url = input instanceof URL ? input.href : String(input);
  if (url !== base && !url.startsWith(`${base}/`) && !url.startsWith(`${base}?`)) return null;
  const method = (init?.method ?? 'GET').toUpperCase();
  const hasBody = init?.body !== undefined && init.body !== null;
  let bodyKey = '';
  if (method === 'POST') {
    const path = url.slice(base.length).replace(/\?.*$/, '');
    if (!READS_BY_POST.has(path) || typeof init?.body !== 'string') return null;
    bodyKey = `\n${init.body}`;
  } else if (method !== 'GET' || hasBody) {
    return null;
  }
  if (init?.credentials === 'include') return null;
  if (init?.cache === 'no-store') return null;
  const headers = new Headers(init?.headers);
  const keyed: string[] = [];
  let cacheable = true;
  headers.forEach((value, name) => {
    const lower = name.toLowerCase();
    if (!CACHEABLE_HEADERS.has(lower)) cacheable = false;
    else if (!UNKEYED_HEADERS.has(lower)) keyed.push(`${lower}:${value}`);
  });
  if (!cacheable) return null;
  keyed.sort();
  return `${method} ${url}\n${keyed.join('\n')}${bodyKey}`;
}

function isAnswer(status: number): boolean {
  return (status >= 200 && status < 300) || status === 404;
}

function toResponse(answer: CachedAnswer): Response {
  // `204`/`304` take no body; every other answer gets its own copy of the bytes.
  const body = answer.status === 204 || answer.status === 304 ? null : answer.body.slice(0);
  return new Response(body, {
    status: answer.status,
    statusText: answer.statusText,
    headers: answer.headers,
  });
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('This operation was aborted', 'AbortError');
}

/** Settles with `promise`, or rejects when `signal` aborts first; the shared read goes on. */
function withSignal<T>(promise: Promise<T>, signal: AbortSignal | null | undefined): Promise<T> {
  if (signal === null || signal === undefined) return promise;
  if (signal.aborted) return Promise.reject(abortReason(signal));
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(abortReason(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/**
 * `fetch` with the build's read cache in front: the first read of a key goes to `doFetch` (with no
 * signal, because other routes may come to share it) and every later one, in flight or after, is
 * answered from its bytes. A read that is not cacheable, and an answer that is not kept, go through
 * as `doFetch` answers them.
 */
export function createPrerenderReadCache(
  gatewayUrl: string,
  doFetch: typeof globalThis.fetch
): typeof globalThis.fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const key = readCacheKey(gatewayUrl, input, init);
    if (key === null) {
      store.counters.passed += 1;
      return doFetch(input, init);
    }
    const signal = init?.signal;
    const existing = store.answers.get(key);
    if (existing !== undefined) {
      const answer = await withSignal(existing, signal);
      if (answer !== null) {
        store.counters.hits += 1;
        return toResponse(answer);
      }
      // The read it joined was not an answer (a 429, a 5xx): ask again below.
    }
    store.counters.fetched += 1;
    const { signal: _own, ...shared } = init ?? {};
    let passOn: Response | null = null;
    const pending = (async (): Promise<CachedAnswer | null> => {
      const response = await doFetch(input, shared);
      if (!isAnswer(response.status)) {
        passOn = response;
        return null;
      }
      return {
        status: response.status,
        statusText: response.statusText,
        headers: [...response.headers],
        body: await response.arrayBuffer(),
      };
    })();
    store.answers.set(key, pending);
    // Only answers stay: a failure or a refusal drops the entry (if it is still ours).
    pending.then(
      (answer) => {
        if (answer === null && store.answers.get(key) === pending) store.answers.delete(key);
      },
      () => {
        if (store.answers.get(key) === pending) store.answers.delete(key);
      }
    );
    const answer = await withSignal(pending, signal);
    if (answer === null) return passOn as unknown as Response;
    return toResponse(answer);
  }) as typeof globalThis.fetch;
}

const INSTALLED = Symbol.for('@eldrajs/theme-nuxt:prerender-read-cache-installed');

/**
 * Puts the cache in front of `globalThis.fetch`, once per process, so every client the app makes
 * (the theme's, the SDK's, a storefront's own) reads through it. Called by the module's Nitro
 * plugin under `import.meta.prerender` only; never call it in a long-lived server or a browser.
 */
export function installPrerenderReadCache(gatewayUrl: string): void {
  if (gatewayUrl === '') return;
  const marks = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (marks[INSTALLED] === true) return;
  marks[INSTALLED] = true;
  globalThis.fetch = createPrerenderReadCache(gatewayUrl, globalThis.fetch.bind(globalThis));
}
