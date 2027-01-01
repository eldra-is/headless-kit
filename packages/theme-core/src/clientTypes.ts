/**
 * How hard the client tries again when the gateway says "not now" — a `429`
 * from its rate limit, a `503` while it restarts, or a dropped connection.
 * Only idempotent requests are ever repeated; see `retry.ts` for the rules.
 */
export interface EldraRetryOptions {
  /**
   * Total attempts per request, the first included. Default 5. `0` or `1`
   * disables retrying: one request, no waiting.
   */
  attempts?: number;
  /** First backoff window, doubling per attempt. Default 250 ms. */
  baseDelayMs?: number;
  /**
   * Ceiling on the computed backoff. Default 5000 ms. A `Retry-After` the
   * gateway sends is honoured beyond it (up to a minute).
   */
  maxDelayMs?: number;
}

export interface EldraClientOptions {
  gatewayUrl: string; // web-gateway origin, no path suffix
  /**
   * Where reads go while a preview token is enabled (`enablePreview`), when that differs from
   * `gatewayUrl`. A site whose browser reads go through its own `/_eldra/api` sets it to the
   * gateway itself: the router there never forwards `X-Preview-Token`, so a draft read through it
   * would come back published or refused. Omitted, every read uses `gatewayUrl`.
   */
  previewGatewayUrl?: string;
  orgId: string; // sent as X-Org-Id on every request
  /**
   * The website the reads are for (a UUID; a theme build gets it as `ELDRA_SITE_ID`). Sent as the
   * `siteId` query parameter on the reads whose answer is one site's — `getEntries`, `getEntry`,
   * `getEntryByUniqueField` and `getSiteSetting` — and on no other. An organisation with several
   * sites refuses those reads without one (`400 CMS_SITE_REQUIRED` / `SITE_REQUIRED`). Omitted or
   * blank sends nothing: the gateway picks the site as before, and an organisation with one site
   * answers as it always has.
   */
  siteId?: string;
  stega?: boolean; // default false; encoding also requires enablePreview()
  fetch?: typeof globalThis.fetch; // injectable for tests/SSR
  retry?: EldraRetryOptions; // see EldraRetryOptions; defaults documented there
  /**
   * The organisation's read-only build token (`eldra_bld_…`, Studio → Settings → Developers →
   * Build tokens), sent as `X-Eldra-Build-Token` on every request so the gateway counts a
   * theme build's reads against the build's own rate-limit budget. Server and build only: never
   * pass it from browser code or a public config. Omitted or empty sends no header.
   */
  buildToken?: string;
  /**
   * The organisation's default content locale (e.g. `"en-US"`). A `link`
   * field's value is a per-locale record, and this drives a per-field
   * fallback inside it: when the active locale's node leaves a field
   * untranslated (missing, empty, or whitespace-only — see
   * `isTranslatedValue`), that field's value is taken from the default
   * locale's node instead, recursively. `null` or omitted (the default)
   * disables the fallback entirely — today's behaviour, picking one node
   * whole (exact locale, then language, then the first key).
   */
  defaultLocale?: string | null;
}

export class EldraClientError extends Error {
  readonly status: number;
  readonly path: string;
  /**
   * The refusal's `errorId`, when the answer named one. Read from a draft preview session's
   * reads (`enableSessionPreview`), where the preview router answers `application/problem+json` and
   * the id says which notice to show (`SITE_PREVIEW_SESSION_EXPIRED`, `_REVOKED`, …), and from an
   * ordinary read's 403, whose id says what refused it (`FEATURE_DISABLED`). `null` everywhere else.
   */
  readonly errorId: string | null;
  /** Whether the failed request was a draft preview session read through the same-origin proxy. */
  readonly sessionPreview: boolean;

  constructor(
    status: number,
    statusText: string,
    path: string,
    details?: { errorId?: string | null; sessionPreview?: boolean }
  ) {
    super(`[eldra] gateway request failed: ${status} ${statusText} for ${path}`);
    this.name = 'EldraClientError';
    this.status = status;
    this.path = path;
    this.errorId = details?.errorId ?? null;
    this.sessionPreview = details?.sessionPreview === true;
  }
}

/** The site settings `getSiteSetting` reads. */
export type EldraSiteReadPath = '/site/v1/design-tokens' | '/site/v1/theme-messages';

/**
 * A draft preview session (`enableSessionPreview`): the page is served by Eldra's preview router on
 * a host of its own, and the router holds the session's credential in an HttpOnly cookie.
 */
export interface EldraSessionPreviewOptions {
  /**
   * Where the router's draft read proxy lives: an absolute URL **on the page's own origin** (the
   * router serves it at `/__eldra/gateway`), with no trailing path beyond it. A gateway path is
   * appended without its `/api` prefix, exactly as `gatewayUrl` takes it. Anything that is not the
   * page's own origin is refused, because the reads carry the session cookie.
   */
  proxyBase: string;
}

export interface PageMeta {
  hasNext: boolean;
  hasPrev: boolean;
  page: number;
  pageSize: number;
  rows: number;
  total: number;
  totalPages: number;
}

export interface EntryDoc {
  id: string;
  data: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EntryList {
  data: EntryDoc[];
  meta: PageMeta;
}

export interface EntryQuery {
  locale?: string;
  depth?: number;
  page?: number;
  pageSize?: number;
  sort?: string[];
  filter?: string[];
  fields?: string[];
}

/** The query the public catalog read endpoints accept. A subset of `EntryQuery`
 * on purpose: catalog reads have no `depth`, `sort` or `fields`. */
export interface CatalogQuery {
  locale?: string;
  page?: number;
  pageSize?: number;
  filter?: string[];
}

/**
 * A public catalog document — a product or a collection — exactly as the
 * gateway serves it. No response shape is declared here: the catalog is not
 * CMS content, its documents are never stega-encoded or locale-projected, and
 * a consumer reads one through a projection rather than field by field.
 */
export type CatalogDoc = Record<string, unknown>;

export interface CatalogList {
  data: CatalogDoc[];
  meta: PageMeta;
}

/** Read-only catalog access: the public endpoints a theme needs to render and
 * prerender catalog-backed routes, and to resolve the catalog objects its links
 * point at. Writes (cart, checkout, orders) are not part of the theme client.
 * Every method a reader has always had is required; one added since is not, so
 * an implementation written against an older version still satisfies this. */
export interface EldraCatalogReader {
  getProduct(productIdOrSlug: string, query?: CatalogQuery): Promise<CatalogDoc>;
  listProducts(query?: CatalogQuery): Promise<CatalogList>;
  getCollection(slug: string, query?: CatalogQuery): Promise<CatalogDoc>;
  listCollections(query?: CatalogQuery): Promise<CatalogList>;
  /**
   * The category tree. **Optional**: it arrived after this interface was
   * published, and a hand-written reader — a test double, a custom transport —
   * predates it. A caller that cannot find it has no category targets to
   * resolve, which is the same answer as a category that no route serves.
   */
  listCategories?(query?: CatalogQuery): Promise<CatalogList>;
}

export interface ResolveEntryListBody {
  schemas: string[];
  filters?: Array<{ schemaId: string; fieldId: string; operator: string; value: unknown }>;
  displayAs?: string;
  orderBy?: string;
  pageSize?: number;
}

export interface EldraClient {
  /** Public catalog reads, for catalog-backed route templates. */
  catalog: EldraCatalogReader;
  getEntries(schemaIdentifier: string, query?: EntryQuery): Promise<EntryList>;
  getEntry(schemaIdentifier: string, entryId: string, query?: EntryQuery): Promise<EntryDoc>;
  getEntryByUniqueField(
    schemaIdentifier: string,
    fieldId: string,
    value: string,
    query?: EntryQuery
  ): Promise<EntryDoc>;
  resolveEntryListField(
    entryId: string,
    fieldId: string,
    query?: EntryQuery
  ): Promise<Record<string, unknown>>;
  resolveEntryList(
    body: ResolveEntryListBody,
    query?: EntryQuery
  ): Promise<Record<string, unknown>>;
  getTypeScriptDefinitions(opts?: {
    schemas?: string[];
    maxDepth?: number;
    moduleName?: string;
    /** Ask for the `declare module '@eldrajs/sdk'` block that fills `EldraProductExtensions`; off by default. */
    sdkAugmentation?: boolean;
  }): Promise<string>;
  enablePreview(token: string): void; // switches to draft perspective (X-Preview-Token + no-store)
  disablePreview(): void;
  readonly previewEnabled: boolean;
  /**
   * Switch the CMS reads to a draft preview session's same-origin proxy, for good: every
   * `getEntries`/`getEntry`/`getEntryByUniqueField`/`resolveEntryListField`/`resolveEntryList` goes
   * to `proxyBase` + the gateway path, with `cache: 'no-store'`, `credentials: 'same-origin'` and
   * **no credential header** (no `X-Org-Id`, `X-Preview-Token` or build token; the router adds what
   * Core needs). A CMS answer without `Eldra-Preview: draft` is refused (`502`,
   * `PREVIEW_UPSTREAM_NOT_PREVIEW`) rather than shown, so a published answer never passes for a
   * draft. Catalog reads stay on `gatewayUrl`, published and unchanged. From then on no request
   * carries `X-Preview-Token`, whatever `enablePreview` is given.
   *
   * **Optional**, like `onRequestError`: a hand-written client predates it, and a caller that cannot
   * find it has no session preview to offer.
   */
  enableSessionPreview?(options: EldraSessionPreviewOptions): void;
  /** Whether `enableSessionPreview` has been called. Optional for the same reason. */
  readonly sessionPreviewEnabled?: boolean;
  /**
   * One of the site's own settings, as the gateway serves it (`EldraSiteReadPath`): the saved design
   * tokens (`{ revision, resolved }`) or the resolved theme texts (`{ defaultLocale, locales }`),
   * parsed JSON, unchecked. A build reads these once and bakes them in; a draft preview session reads
   * them again at runtime, so a saved change shows at once (WS-1394).
   *
   * Outside a session, an ordinary gateway read (`X-Org-Id`, the build token). In a session, through
   * the router's proxy like the CMS reads (`no-store`, `credentials: 'same-origin'`, no credential
   * header), but a site setting is not a draft: no `Eldra-Preview: draft` is asked for, the answer is
   * not reshaped, and a failure is thrown to the caller only, never reported to `onRequestError`'s
   * listeners — the CMS reads are what say whether the session holds, and a router that does not
   * forward a site read yet must not end the session.
   *
   * **Optional**, like `enableSessionPreview`: a hand-written client predates it.
   */
  getSiteSetting?(path: EldraSiteReadPath): Promise<unknown>;
  /**
   * Subscribe to failed gateway requests; returns an unsubscribe.
   *
   * **Optional**, like `EldraCatalogReader.listCategories`: it arrived after
   * this interface was published and a hand-written client — a test double, a
   * custom transport — predates it. A caller that cannot find it simply never
   * hears about a failure, which is what every caller did before.
   *
   * The one consumer is `startEldraPreview`, which turns a failure into the
   * `theme:request-failed` bridge message so the editor can recover a revoked
   * preview token. A listener is notified **only while the preview token the
   * failed request carried is still the one the client holds** — a 401 for a
   * token the editor has since replaced is its own retry in flight, and
   * reporting it would make a successful recovery look like a second failure.
   * Listener errors are contained: one throwing must not break the request's
   * own rejection, and must not stop the others from being notified.
   */
  onRequestError?(listener: (error: EldraClientError) => void): () => void;
  /** stega-encode all string leaves of an entry-shaped data doc (exported for draft re-stega in B6).
   * `apiId` (the entry's own schemaApiId, when known) skips encoding a registered
   * `select` field's resolved value, top-level or nested inside a `list`'s composite
   * item — see the doc comment on the implementation. */
  encodeEntryDataStega(
    entryId: string,
    data: Record<string, unknown>,
    locale: string | null,
    apiId?: string
  ): Record<string, unknown>;
}
