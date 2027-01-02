import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';

/** The id Core gives a node inside an expanded reusable placement: lowercase
 *  `r` plus SHA-256 of the placement id, a NUL, and the component-internal node
 *  id (`docs/theme-reusable-components.md`). */
const expandedNodeId = (placementId: string, nodeId: string): string =>
  `r${createHash('sha256').update(`${placementId}\0${nodeId}`).digest('hex')}`;

const HOME = {
  id: 'p-home',
  data: {
    slug: 'home',
    title: 'Home',
    layout: {
      version: 1,
      root: {
        id: 'page-grid',
        type: 'grid',
        layout: {
          columns: { normal: 2, tablet: 2, mobile: 1 },
          columnGap: { normal: '32px', tablet: '24px', mobile: '12px' },
          rowGap: { normal: '24px', tablet: '16px', mobile: '8px' },
          alignItems: { normal: 'stretch', mobile: 'start' },
        },
        style: {
          container: { normal: 'content', mobile: 'full' },
          padding: {
            normal: { top: '32px', right: '32px', bottom: '32px', left: '32px' },
            tablet: { top: '24px', right: '24px', bottom: '24px', left: '24px' },
            mobile: { top: '16px', right: '16px', bottom: '16px', left: '16px' },
          },
        },
        children: [
          {
            id: 'primary-hero',
            type: 'block',
            entryId: '11111111-1111-4111-8111-111111111111',
            style: { width: { normal: '100%', tablet: '75%', mobile: '100%' } },
          },
          {
            id: 'shared-footer',
            type: 'flex',
            layout: { direction: { normal: 'column' }, gap: { normal: '8px' } },
            children: [
              {
                id: 'rdcb157147ad5c4b71b017eaf32801eef2696eed042516381381305e6a8bc0b09',
                type: 'block',
                entryId: '33333333-3333-4333-8333-333333333333',
              },
            ],
          },
          {
            id: 'nested-flex',
            type: 'flex',
            layout: {
              direction: { normal: 'row', tablet: 'row', mobile: 'column' },
              wrap: { normal: 'nowrap', tablet: 'wrap' },
              gap: { normal: '16px', tablet: '12px', mobile: '8px' },
              justify: { normal: 'space-between', mobile: 'start' },
              align: { normal: 'stretch', tablet: 'center', mobile: 'start' },
            },
            children: [
              {
                id: 'secondary-hero',
                type: 'block',
                entryId: '22222222-2222-4222-8222-222222222222',
                style: { visible: { normal: true, tablet: false, mobile: true } },
              },
            ],
          },
        ],
      },
    },
    blocks: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        schemaApiId: 'hero',
        data: { heading: 'Generated heading', subheading: 'From mock gateway' },
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        schemaApiId: 'hero',
        data: {
          heading: { en: 'Shared footer', is: 'Sameiginlegur fótur' },
          subheading: { en: 'Published reusable revision 4', is: 'Útgefin endurnýtanleg útgáfa 4' },
        },
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        schemaApiId: 'hero',
        data: { heading: 'Nested heading', subheading: 'Nested responsive flex' },
      },
    ],
  },
};
const ABOUT = {
  id: 'p-about',
  updatedAt: '2026-02-03T04:05:06Z',
  data: {
    slug: 'about',
    title: 'About',
    // The page's own share image: wins over the site's default (generate.spec).
    seo: { imageUrl: 'https://media.example.test/public/org-1/assets/entry-og/og' },
    layout: {
      version: 1,
      root: {
        id: 'about-root',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: 'shared-footer-about',
            type: 'flex',
            layout: { direction: { normal: 'column' }, gap: { normal: '8px' } },
            children: [
              {
                id: 'r0aacbc1a699a0bad444ff10e3d7496b8acba80f9cbdc9ecb0c2f4acd38d33ce5',
                type: 'block',
                entryId: '33333333-3333-4333-8333-333333333333',
              },
            ],
          },
        ],
      },
    },
    blocks: [HOME.data.blocks[1]],
  },
};

// Layout v3 slotted page: the hero host declares an `actions` slot (allowlisted
// to `cta` in the fixture manifest) with one cta child. The cta entry must be
// served alongside the host so the layout validator can resolve its apiId.
const SLOTTED_HOST = {
  id: '55555555-5555-4555-8555-555555555555',
  schemaApiId: 'hero',
  data: { heading: 'Slotted hero heading', subheading: 'With a CTA in actions' },
};
const SLOTTED_CTA = {
  id: '66666666-6666-4666-8666-666666666666',
  schemaApiId: 'cta',
  data: { label: 'Shop now' },
};
// Also the fixture's protected page (WS-1946): only signed-in business customers may see it.
const SLOTTED = {
  id: 'p-slotted',
  data: {
    slug: 'slotted',
    title: 'Slotted',
    audience: { audience: 'SIGNED_IN', customerType: 'COMPANY' },
    layout: {
      version: 3,
      root: {
        id: 'slotted-grid',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: 'slotted-hero',
            type: 'block',
            entryId: SLOTTED_HOST.id,
            slots: {
              actions: [{ id: 'slotted-cta', type: 'block', entryId: SLOTTED_CTA.id }],
            },
          },
        ],
      },
    },
    blocks: [SLOTTED_HOST, SLOTTED_CTA],
  },
};

// Control page: the same hero host with an explicitly empty `actions` slot, so
// the block's own fallback markup must render instead of a slot wrapper.
const CONTROL = {
  id: 'p-control',
  data: {
    slug: 'control',
    title: 'Control',
    seo: { noindex: true },
    layout: {
      version: 3,
      root: {
        id: 'control-grid',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: 'control-hero',
            type: 'block',
            entryId: SLOTTED_HOST.id,
            slots: { actions: [] },
          },
        ],
      },
    },
    blocks: [SLOTTED_HOST],
  },
};

// Failure-case page: the slot id is not declared by the hero manifest entry, so
// the document must fail closed into the invalid-layout div at render time.
const BAD = {
  id: 'p-bad',
  data: {
    slug: 'bad',
    title: 'Bad',
    layout: {
      version: 3,
      root: {
        id: 'bad-grid',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: 'bad-hero',
            type: 'block',
            entryId: SLOTTED_HOST.id,
            slots: {
              notdeclared: [{ id: 'bad-child', type: 'block', entryId: SLOTTED_CTA.id }],
            },
          },
        ],
      },
    },
    blocks: [SLOTTED_HOST, SLOTTED_CTA],
  },
};

const PAGES: Record<string, { id: string; data: { slug: string } }> = {
  [HOME.id]: HOME,
  [ABOUT.id]: ABOUT,
  [SLOTTED.id]: SLOTTED,
  [CONTROL.id]: CONTROL,
  [BAD.id]: BAD,
};

/**
 * What Core's draft perspective answers instead of `PAGES`, to a request carrying `X-Preview-Token`
 * or a draft preview session's `X-Preview-Session` (`startMockGateway({ drafts: true })`): the home
 * page with an unpublished hero heading, and a page that has never been published. A published
 * build must contain neither.
 */
export const DRAFT_MARKER = 'Unpublished draft heading';
const DRAFT_ONLY_PAGE = {
  id: 'p-draft-only',
  data: { slug: 'draft-only', title: `${DRAFT_MARKER} page`, blocks: [] },
};
const DRAFT_PAGES: Record<string, { id: string; data: { slug: string } }> = {
  ...PAGES,
  [HOME.id]: {
    ...HOME,
    data: {
      ...HOME.data,
      blocks: HOME.data.blocks.map((block) =>
        block.id === '11111111-1111-4111-8111-111111111111'
          ? { ...block, data: { ...block.data, heading: DRAFT_MARKER } }
          : block
      ),
    },
  },
  [DRAFT_ONLY_PAGE.id]: DRAFT_ONLY_PAGE,
};

const DYNAMIC_HERO = {
  id: '77777777-7777-4777-8777-777777777777',
  schemaApiId: 'hero',
  data: { heading: 'Static dynamic-page heading', subheading: 'Static dynamic-page subheading' },
};

// The site's shared header, reached by the template through a `reusable` role
// node. This fixture is the **public** read of that template — the one
// `resolveRoute` performs and every prerendered route sees — so the placement is
// already gone: Core replaced it with the component's own container, keyed by
// the placement id, its block keyed by the namespaced id, and stripped
// `componentId`/`siteId`/`reusableComponentProjection` from the payload
// entirely. Only the preview read keeps the placement and the projection.
const TEMPLATE_SHARED_HEADER = {
  id: '99999999-9999-4999-8999-999999999999',
  schemaApiId: 'hero',
  data: { heading: 'Shared template header', subheading: 'From the site header component' },
};
const TEMPLATE_HEADER_PLACEMENT = 'article-shared-header';
export const TEMPLATE_HEADER_NODE_ID = expandedNodeId(
  TEMPLATE_HEADER_PLACEMENT,
  'header-component-block'
);

const ROUTE_TEMPLATE = {
  id: 'rt-article',
  data: {
    title: 'Article template',
    routePattern: '/articles/:slug',
    schemaApiId: 'article',
    slugField: 'slug',
    layout: {
      version: 1,
      root: {
        id: 'article-root',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: TEMPLATE_HEADER_PLACEMENT,
            type: 'flex',
            layout: { direction: { normal: 'column' }, gap: { normal: '8px' } },
            children: [
              {
                id: TEMPLATE_HEADER_NODE_ID,
                type: 'block',
                entryId: TEMPLATE_SHARED_HEADER.id,
              },
            ],
          },
          {
            id: 'article-hero',
            type: 'template-block',
            apiId: 'hero',
            entryId: DYNAMIC_HERO.id,
            templates: { heading: 'Article: {{ title }}' },
          },
        ],
      },
    },
    blocks: [TEMPLATE_SHARED_HEADER, DYNAMIC_HERO],
  },
};

// Catalog-backed route template: `schemaApiId` names a catalog target rather
// than a CMS schema, so generation pages the public product list and resolution
// reads the product by slug — neither touches a CMS entry endpoint.
const PRODUCT_HERO = {
  id: '88888888-8888-4888-8888-888888888888',
  schemaApiId: 'hero',
  data: { heading: 'Catalog hero placeholder', subheading: 'Static catalog-page subheading' },
};

const CATALOG_ROUTE_TEMPLATE = {
  id: 'rt-product',
  data: {
    title: 'Product template',
    routePattern: '/products/:slug',
    schemaApiId: 'catalog:product',
    slugField: 'slug',
    layout: {
      version: 1,
      root: {
        id: 'product-root',
        type: 'flex',
        layout: { direction: { normal: 'column' } },
        children: [
          {
            id: 'product-hero',
            type: 'template-block',
            apiId: 'hero',
            entryId: PRODUCT_HERO.id,
            templates: { heading: 'Product: {{ title }}' },
          },
        ],
      },
    },
    blocks: [PRODUCT_HERO],
  },
};

const PRODUCTS = [
  {
    id: 'prod-merino',
    updatedAt: '2026-03-04T05:06:07Z',
    slug: 'merino-crew',
    title: 'Merino crew',
    status: 'ACTIVE',
    mediaLinks: [
      { assetId: 'a1', url: 'https://cdn.example.test/1.jpg', altText: 'Front', sortOrder: 1 },
    ],
    variants: [{ id: 'v1', sku: 'MC-S', price: 12900, status: 'ACTIVE' }],
  },
  // Archived: the list endpoint is asked for active products only, so this one
  // must never reach the prerender pass.
  { id: 'prod-retired', slug: 'retired-tee', title: 'Retired tee', status: 'ARCHIVED' },
];

const ARTICLES = {
  'article-dynamic': {
    id: 'article-dynamic',
    schemaApiId: 'article',
    data: {
      slug: 'hello-dynamic',
      title: 'Dynamic article heading',
      author: { data: { name: 'Ada Author' } },
    },
  },
  'article-code-owned': {
    id: 'article-code-owned',
    schemaApiId: 'article',
    data: {
      slug: 'code-owned',
      title: 'CMS content must not render',
      author: { data: { name: 'CMS Author' } },
    },
  },
};

const listResponse = (data: unknown[]) => ({
  data,
  meta: {
    hasNext: false,
    hasPrev: false,
    page: 1,
    pageSize: 100,
    rows: data.length,
    total: data.length,
    totalPages: 1,
  },
});

/**
 * Entry ids served in gateway responses. Block entries are inlined in page
 * documents by design (the depth pipeline resolves them server-side), so this
 * is the gateway-side record of "requested" entries: it proves a depth-3 page
 * resolution delivered the slot-descendant entry, which the layout-driven
 * draft projection (normalizeLayoutDocument().blockEntryIds) then keeps.
 */
/** Whether the 6.28.0 web contract declares the optional `siteId` query on this route. */
export function isSiteScopedRead(method: string, pathname: string): boolean {
  const verb = method.toUpperCase();
  if (verb === 'POST') return /^\/site\/v1\/forms\/[^/]+\/submissions$/.test(pathname);
  return (
    verb === 'GET' &&
    (/^\/cms\/v1\/schema\/[^/]+\/entry(?:\/[^/]+|\/unique\/[^/]+\/[^/]+)?$/.test(pathname) ||
      /^\/site\/v1\/(?:theme-messages|design-tokens|site-icons|seo|crawl|site-profile|redirects)$/.test(
        pathname
      ) ||
      /^\/site\/v1\/forms\/[^/]+$/.test(pathname))
  );
}

/** Whether the web contract (6.67.0, 6.68.0) takes `siteId` on this read to leave out what the site
 *  does not show. Naming no site is never refused here. */
export function isSiteFilteredRead(pathname: string): boolean {
  return (
    /^\/catalog\/v1\/(?:products\/[^/]+|collections\/[^/]+\/products|filter-fields)$/.test(
      pathname
    ) ||
    /^\/cms\/v1\/(?:entry\/[^/]+\/list\/[^/]+|entry-list\/resolve)$/.test(pathname) ||
    /^\/(?:search\/v1|account\/v1\/favourites)$/.test(pathname)
  );
}

export function startMockGateway(
  options: {
    /** Act as an organisation with several sites, this one among them: a read the 6.28.0 contract
     *  takes `siteId` on (`isSiteScopedRead`) is refused `400 CMS_SITE_REQUIRED` / `SITE_REQUIRED`
     *  unless it names this site, as Core refuses one that names none. */
    siteId?: string;
    missingRouteTemplateSchema?: boolean;
    /** Answer the page schema's reads 404, as Core does for an organisation whose first deploy has
     *  not installed it yet (WS-1536). */
    missingPageSchema?: boolean;
    /** An organisation without a shop: `ECOMMERCE` is off and it publishes no commerce record. */
    sellsNothing?: boolean;
    /** Answer a request carrying `X-Preview-Token` or `X-Preview-Session` from `DRAFT_PAGES`, the
     *  way Core serves the draft perspective only to a preview credential; a session's CMS answers
     *  also carry `Eldra-Preview: draft`, as Core's do. Without it every request reads `PAGES`. */
    drafts?: boolean;
    /** Answer a browser's cross-origin reads (CORS, `*`), for a browser test whose page reads the
     *  gateway directly. Off by default: a build reads from Node. */
    cors?: boolean;
    /** The SEO setting `/site/v1/seo` answers with, in the public shape. Absent, the route 404s
     *  like a Core that predates the setting (the build's fail-soft default pattern). */
    seo?: Record<string, unknown>;
    /** The form definitions `/site/v1/forms/{key}` answers with, by key, in the public shape. A key
     *  not listed 404s like a form the platform does not have (or a Core that predates forms). */
    forms?: Record<string, Record<string, unknown>>;
    /** The crawl settings `/site/v1/crawl` answers with (`{ revision, siteUrl, robotsExtra }`).
     *  Absent, the route 404s like a Core that predates them. */
    crawl?: Record<string, unknown>;
    /** The redirect rules `/site/v1/redirects` answers with (`{ revision, rules }`). Absent, the
     *  route 404s like a Core that predates them. */
    redirects?: Record<string, unknown>;
    /** The resolved design-token catalog `/site/v1/design-tokens` answers with — the public
     *  contract shape's `resolved` field — or absent, which 404s the route exactly like a site
     *  with no published overrides, proving the build-time read's fail-soft fallback. */
    designTokens?: Record<string, unknown>;
    /** The look the merchant chose, beside `resolved`; absent when nobody chose. */
    look?: string;
    /** The profile `/site/v1/site-profile` answers with, in the public shape. Absent, the route
     *  404s like a Core that predates it (the build's fail-soft Organization). */
    siteProfile?: Record<string, unknown>;
    /** The setting `/site/v1/site-icons` answers with, in the public shape: `iconUrl` is a media
     *  asset URL, and `icons` the variants Core derives from it (`null` for "no icon set"). Nothing
     *  is served at those URLs — the build only links to them. Absent, the route 404s like a Core
     *  that predates the setting. */
    siteIcons?: {
      iconUrl: string | null;
      /** Answer `icons: null` although `iconUrl` is set: a malformed response. */
      malformed?: boolean;
      backgroundColor?: string;
      themeColor?: string | null;
      shortName?: string | null;
    };
  } = {}
): Promise<{
  server: Server;
  url: string;
  requests: string[];
  /** The `X-Eldra-Build-Token` header of every request, `null` where absent. */
  buildTokens: Array<string | null>;
  /** The `X-Preview-Token` header of every request, `null` where absent. */
  previewTokens: Array<string | null>;
  /** The `X-Preview-Session` header of every request, `null` where absent. */
  previewSessions: Array<string | null>;
  servedEntryIds: Set<string>;
}> {
  return new Promise((resolve) => {
    const requests: string[] = [];
    const buildTokens: Array<string | null> = [];
    const previewTokens: Array<string | null> = [];
    const previewSessions: Array<string | null> = [];
    const servedEntryIds = new Set<string>();

    function recordServedEntryIds(doc: unknown): void {
      if (typeof doc !== 'object' || doc === null) return;
      const entry = doc as { id?: unknown; data?: { blocks?: unknown } };
      if (typeof entry.id === 'string') servedEntryIds.add(entry.id);
      const blocks = entry.data?.blocks;
      if (!Array.isArray(blocks)) return;
      for (const block of blocks) {
        if (
          typeof block === 'object' &&
          block !== null &&
          typeof (block as { id?: unknown }).id === 'string'
        ) {
          servedEntryIds.add((block as { id: string }).id);
        }
      }
    }

    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      requests.push(url.pathname + url.search);
      buildTokens.push(req.headers['x-eldra-build-token']?.toString() ?? null);
      const previewToken = req.headers['x-preview-token']?.toString() ?? null;
      previewTokens.push(previewToken);
      const previewSession = req.headers['x-preview-session']?.toString() ?? null;
      previewSessions.push(previewSession);
      const draftRead =
        options.drafts === true && (previewToken !== null || previewSession !== null);
      const pages = draftRead ? DRAFT_PAGES : PAGES;
      res.setHeader('content-type', 'application/json');
      if (draftRead && previewSession !== null && url.pathname.startsWith('/cms/')) {
        res.setHeader('eldra-preview', 'draft');
        res.setHeader('cache-control', 'no-store');
      }
      if (options.cors === true) {
        res.setHeader('access-control-allow-origin', '*');
        res.setHeader('access-control-allow-headers', 'X-Org-Id, X-Preview-Token, Content-Type');
      }
      if (options.cors === true && req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
      } else if (req.headers['x-org-id'] !== '3fa85f64-5717-4562-b3fc-2c963f66afa6') {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'missing org id' }));
      } else if (
        options.siteId !== undefined &&
        isSiteScopedRead(req.method ?? 'GET', url.pathname) &&
        url.searchParams.get('siteId') !== options.siteId
      ) {
        res.statusCode = 400;
        res.setHeader('content-type', 'application/problem+json');
        res.end(
          JSON.stringify({
            errorId: url.pathname.startsWith('/cms/') ? 'CMS_SITE_REQUIRED' : 'SITE_REQUIRED',
          })
        );
      } else if (
        options.missingPageSchema === true &&
        url.pathname.startsWith('/cms/v1/schema/page/entry')
      ) {
        res.statusCode = 404;
        res.end(JSON.stringify({ detail: 'schema not found', errorId: 'NOT_FOUND' }));
      } else if (url.pathname === '/cms/v1/schema/page/entry') {
        for (const page of Object.values(pages)) recordServedEntryIds(page);
        res.end(JSON.stringify(listResponse(Object.values(pages))));
      } else if (url.pathname === '/cms/v1/schema/route-template/entry') {
        if (options.missingRouteTemplateSchema === true) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(listResponse([ROUTE_TEMPLATE, CATALOG_ROUTE_TEMPLATE])));
        }
      } else if (url.pathname === `/cms/v1/schema/route-template/entry/${ROUTE_TEMPLATE.id}`) {
        res.end(JSON.stringify(ROUTE_TEMPLATE));
      } else if (
        url.pathname === `/cms/v1/schema/route-template/entry/${CATALOG_ROUTE_TEMPLATE.id}`
      ) {
        res.end(JSON.stringify(CATALOG_ROUTE_TEMPLATE));
      } else if (url.pathname.startsWith('/organization/v1/')) {
        // What the store sells in — the read the module makes once per build
        // (`src/runtime/commerce.ts`) so a prerendered price has a currency — and which content
        // locales it serves (`src/runtime/locales.ts`), which is what decides how many paths the
        // prerender pass writes.
        //
        // `is` is the default here on purpose: the fixture also sets `eldra.locale: 'is'`, so this
        // is the ordinary shape — an override naming a locale the organisation supports keeps that
        // locale at `/` and prefixes the other one, and every unprefixed read still carries
        // `?locale=is` exactly as it did before locales existed.
        res.end(
          JSON.stringify({
            id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
            name: 'Mock store',
            features: [{ feature: 'ECOMMERCE', enabled: options.sellsNothing !== true }],
            // Two currencies, so the build also writes its currency pages (`/_c/EUR/...`).
            commerce:
              options.sellsNothing === true
                ? null
                : {
                    currency: 'ISK',
                    currencies: ['ISK', 'EUR'],
                    taxInclusivePricing: true,
                    defaultTaxRate: 0.24,
                  },
            locales: { default: 'is', supported: ['is', 'en-US'] },
            // The regional format (`src/runtime/region.ts`) — Icelandic, on both locales' pages.
            region: {
              countryCode: 'IS',
              formatLocale: 'is-IS',
              timeZone: 'Atlantic/Reykjavik',
            },
          })
        );
      } else if (url.pathname === '/site/v1/theme-messages') {
        // The public read `@eldrajs/theme-nuxt`'s module merges over the theme's own
        // `i18n/*.json` catalogue (`test/fixtures/basic/i18n/`) at build time. `en-US` overrides a
        // key the theme already ships; `is` (the organisation's default locale, a tag the theme
        // never shipped a file for — the theme's own locale is `is-IS`) is added whole, so the
        // generated output proves both halves of the merge in one build.
        res.end(
          JSON.stringify({
            defaultLocale: 'is',
            locales: {
              'en-US': { 'banner.welcome': 'Welcome (overridden)' },
              is: { 'banner.welcome': 'Pallborð velkomin (override)' },
            },
          })
        );
      } else if (url.pathname === '/public/openapi.json') {
        res.end(JSON.stringify({ openapi: '3.1.0', info: { version: '6.60.0' }, paths: {} }));
      } else if (url.pathname === '/site/v1/design-tokens') {
        // Absent `options.designTokens` 404s, exactly like a site with no published overrides —
        // the build's own fail-soft fallback to the theme's own `tokens.json` is what every other
        // test in this file exercises. Passing it answers the public contract shape
        // (`{ revision, resolved }`) so a dedicated test can prove the override reaches both the
        // generated CSS and `context.designTokens`.
        if (options.designTokens === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(
            JSON.stringify({ revision: 7, resolved: options.designTokens, look: options.look })
          );
        }
      } else if (url.pathname.startsWith('/site/v1/forms/')) {
        const form =
          options.forms?.[decodeURIComponent(url.pathname.slice('/site/v1/forms/'.length))];
        if (form === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(form));
        }
      } else if (url.pathname === '/site/v1/seo') {
        if (options.seo === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(options.seo));
        }
      } else if (url.pathname === '/site/v1/site-profile') {
        if (options.siteProfile === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(options.siteProfile));
        }
      } else if (url.pathname === '/site/v1/crawl') {
        if (options.crawl === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(options.crawl));
        }
      } else if (url.pathname === '/site/v1/redirects') {
        if (options.redirects === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(options.redirects));
        }
      } else if (url.pathname === '/site/v1/site-icons') {
        if (options.siteIcons === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          const { iconUrl } = options.siteIcons;
          const backgroundColor = options.siteIcons.backgroundColor ?? '#ffffff';
          const bg = backgroundColor.slice(1).toLowerCase();
          res.end(
            JSON.stringify({
              revision: 3,
              iconUrl,
              backgroundColor,
              themeColor: options.siteIcons.themeColor ?? null,
              shortName: options.siteIcons.shortName ?? null,
              icons:
                iconUrl === null || options.siteIcons.malformed
                  ? null
                  : {
                      favicon32: `${iconUrl}/icon-32`,
                      appleTouch180: `${iconUrl}/icon-180?bg=${bg}`,
                      icon192: `${iconUrl}/icon-192`,
                      icon512: `${iconUrl}/icon-512`,
                      maskable512: `${iconUrl}/icon-maskable-512?bg=${bg}`,
                    },
            })
          );
        }
      } else if (url.pathname === '/catalog/v1/products/list') {
        const active = url.searchParams.getAll('filter').includes('status:eq:ACTIVE');
        res.end(
          JSON.stringify(
            listResponse(active ? PRODUCTS.filter((p) => p.status === 'ACTIVE') : PRODUCTS)
          )
        );
      } else if (url.pathname.startsWith('/catalog/v1/products/')) {
        const slug = decodeURIComponent(url.pathname.split('/').pop() ?? '');
        const product = PRODUCTS.find((candidate) => candidate.slug === slug);
        if (product === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          res.end(JSON.stringify(product));
        }
      } else if (url.pathname === '/cms/v1/schema/article/entry') {
        res.end(JSON.stringify(listResponse(Object.values(ARTICLES))));
      } else if (url.pathname.startsWith('/cms/v1/schema/article/entry/unique/slug/')) {
        const slug = decodeURIComponent(url.pathname.split('/').pop() ?? '');
        const article = Object.values(ARTICLES).find((candidate) => candidate.data.slug === slug);
        if (article === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          recordServedEntryIds(article);
          res.end(JSON.stringify(article));
        }
      } else if (url.pathname.startsWith('/cms/v1/schema/page/entry/')) {
        const id = url.pathname.split('/').pop() ?? '';
        const page = pages[id];
        if (page === undefined) {
          res.statusCode = 404;
          res.end('{}');
        } else {
          recordServedEntryIds(page);
          res.end(JSON.stringify(page));
        }
      } else {
        res.statusCode = 404;
        res.end('{}');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (typeof address === 'object' && address !== null) {
        resolve({
          server,
          url: `http://127.0.0.1:${address.port}`,
          requests,
          buildTokens,
          previewTokens,
          previewSessions,
          servedEntryIds,
        });
      }
    });
  });
}
