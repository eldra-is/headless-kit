import { chromium, type Browser, type Page } from '@playwright/test';
import { execa } from 'execa';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import enUS from '../i18n/en-US.json';
import isIS from '../i18n/is-IS.json';
import { formatMoney } from '../app/storefront/money';
import {
  COLLECTION_HANDLE,
  DEFAULT_LOCALE,
  HOME_PAGE_PATH,
  MOCK_REGION,
  PREFIXED_LOCALE,
  PRODUCT_HANDLE,
  SEEDED_CART_ID,
  SEEDED_CART_QUANTITY,
  SEEDED_PAGE_PATHS,
  startMockGateway,
  type MockGateway,
} from './support/mockGateway';
import { LINKED_HEADER_LABELS } from './support/mockSite';
import { startStaticServer, type StaticServer } from './support/staticServer';

/**
 * The generate-level proof of the prerender/refresh contract, in a real browser.
 *
 * Every other spec for this feature mounts blocks, or server-renders and hydrates them by hand.
 * Neither can see what this one is about: a `nuxi generate` build, served as static files, driving
 * **Nuxt's own** hydration, payload and lazily-imported block components. Four defects lived
 * happily under the mounted suites and were only visible here:
 *
 *  1. A storefront result whose source is not final at setup time re-keys in the browser and
 *     refetches data the page already has — `product-carousel` created a `byHandles` read over
 *     `localStorage` history on every product page, prerendered as `[[]]` and re-run as
 *     `[["<the product being viewed>"]]` the moment `product-detail` recorded the view.
 *  2. Blocks are lazily imported, so the ones whose chunk lands after the app has mounted created
 *     their results after a one-shot volatile refresh had already flushed: the carousel's cards
 *     never refreshed and never drew the refresh treatment, and the page's batched read for them
 *     never happened.
 *  3. And once every burst refreshed, two bursts asked about the same products twice — the deployed
 *     product page issued its detail read and its `id:in` batch twice, 35 ms apart, with identical
 *     ids. Which is why every request assertion below is over the **full** log, duplicates
 *     included, and why `askedMoreThanOnce` exists.
 *  4. …and the reason there were two bursts at all: the deployed host answers
 *     `/products/ash-glaze-mug` with a 308 to the same path plus a trailing slash, while the site
 *     is prerendered at the path without one. Nuxt's hydration re-navigates between the two, and
 *     because the catch-all route's default key differs between them the page — and every block on
 *     it — was destroyed and built again, so every read the page makes was created twice.
 *     `startStaticServer` serves the site the same way the host does, and the mount probe below is
 *     what makes the second build visible: only one of the two instances ever reaches `mounted`, so
 *     a request log or a DOM count sees nothing.
 *
 * The CMS **page** route (`/`) is in here as the control: its prerendered path and its served path
 * are the same string, so it never had the fourth defect, which is exactly how the live
 * discriminator read (home refreshed once, a product page twice).
 *
 * The mock gateway answers the CMS route templates and the catalog for the build, and the catalog
 * again for the browser — with every catalog answer held back (`catalogDelayMs`) while the browser
 * runs, so the refresh is observable while it is in flight rather than over in a millisecond.
 */

const templateDir = fileURLToPath(new URL('..', import.meta.url));
const nuxi = join(templateDir, 'node_modules', '.bin', 'nuxi');
const ORG_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
/** Build output and installed dependencies: rebuilt or symlinked in the copy, never copied. */
const SKIPPED_FROM_COPY = new Set(['node_modules', '.nuxt', '.output', '.git']);
/** Long enough that a 200 ms sampler cannot step over the whole refresh. */
const CATALOG_DELAY_MS = 1500;
/** Long enough that the restored cart's own read is certainly still in flight while the page
 *  hydrates — see `MockGateway.cartDelayMs`. */
const CART_DELAY_MS = 800;

let gateway: MockGateway;
let statics: StaticServer;
let browser: Browser;
let root: string;
let scratch: string;

const output = (path: string): string => join(root, '.output', 'public', path);
const existsInOutput = (path: string): boolean => existsSync(output(path));
const productPage = `/products/${PRODUCT_HANDLE}`;
const collectionPage = `/collections/${COLLECTION_HANDLE}`;

/** One DOM sample of the refresh treatment the commerce blocks draw. */
interface Treatment {
  busy: number;
  dimmed: number;
  spinners: number;
  announced: number;
}

interface Visit {
  /** `pathname + search` of every gateway request this page load made, decoded. */
  requests: string[];
  samples: Treatment[];
  /** Console errors and anything Vue said about hydration. */
  warnings: string[];
  /**
   * Every money amount on the page, in order, once everything has settled — read off `<Price>`'s own
   * value part rather than scraped out of the body text, so an authored sentence that mentions an
   * amount ("Free delivery over $80") is not mistaken for a price the storefront formatted.
   */
  prices: string[];
  /**
   * How many component instances each block got, and how many of them mounted, keyed
   * `<component>|<schemaApiId>|<entry id>` — see `test/support/mountProbe.client.ts`. Every value
   * must be 1: a block created a second time runs its `setup` again, and with it every storefront
   * read in it.
   */
  instances: {
    created: Record<string, number>;
    mounted: Record<string, number>;
  };
  /** Where the browser ended up: the rendered path, once the app took the host's slash off (WS-1720). */
  url: string;
  /** Where the host served the document — its redirect included, which is the point on a page route. */
  served: string;
}

/** Just the block components' counts, which is what "built once" is about. */
function blockInstances(visited: Visit): Visit['instances'] {
  const blocksOnly = (counts: Record<string, number>): Record<string, number> =>
    Object.fromEntries(Object.entries(counts).filter(([key]) => key.startsWith('Block|')));
  return {
    created: blocksOnly(visited.instances.created),
    mounted: blocksOnly(visited.instances.mounted),
  };
}

/** The entries whose count is anything but one, as `[key, count]` pairs — `[]` when all is well. */
function notExactlyOnce(counts: Record<string, number>): Array<[string, number]> {
  return Object.entries(counts).filter(([, count]) => count !== 1);
}

/** Load one generated page in a real browser and watch it refresh. */
async function visit(path: string): Promise<Visit> {
  gateway.reset();
  const page = await browser.newPage();
  const warnings: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
      warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
    }
  });
  page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
  try {
    const response = await page.goto(`${statics.origin}${path}`, {
      waitUntil: 'domcontentloaded',
    });
    const samples: Treatment[] = [];
    // 4 s covers the whole 1.5 s refresh and the settled state after it.
    for (let elapsed = 0; elapsed < 4000; elapsed += 200) {
      samples.push(
        await page.evaluate(() => ({
          busy: document.querySelectorAll('[aria-busy="true"]').length,
          dimmed: document.querySelectorAll('.eldra\\:eldra-revalidating').length,
          spinners: document.querySelectorAll('[data-part="spinner"]').length,
          announced: [...document.querySelectorAll('[role="status"]')].filter((node) =>
            /Updating/i.test((node as HTMLElement).textContent ?? '')
          ).length,
        }))
      );
      await page.waitForTimeout(200);
    }
    const prices = await page.evaluate(() =>
      [...document.querySelectorAll('[data-part="current"]')]
        .map((node) => (node as HTMLElement).textContent?.trim() ?? '')
        .slice(0, 12)
    );
    const instances = await page.evaluate(() => {
      const probe = window as unknown as {
        __eldraCreated?: Record<string, number>;
        __eldraMounted?: Record<string, number>;
      };
      return {
        created: probe.__eldraCreated ?? {},
        mounted: probe.__eldraMounted ?? {},
      };
    });
    return {
      requests: gateway.requests.map((request) => decodeURIComponent(request)),
      samples,
      warnings,
      prices,
      instances,
      url: page.url(),
      served: response?.url() ?? '',
    };
  } finally {
    await page.close();
  }
}

/** The `storefront:` async-data keys the prerender wrote into a page's payload. */
function payloadStorefrontKeys(path: string): string[] {
  const raw = readFileSync(output(join(path, '_payload.json')), 'utf8');
  return [...raw.matchAll(/"(storefront:(?:[^"\\]|\\.)*)"/g)]
    .map((match) => JSON.parse(`"${match[1] ?? ''}"`) as string)
    .sort();
}

/** The page as a visitor with no JavaScript sees it. */
function staticHtml(path: string): string {
  return readFileSync(output(join(path, 'index.html')), 'utf8');
}

/**
 * What the page asked about more than once across its whole refresh — a product id that appears in
 * two `id:in` batches, or a detail read issued twice. This is the assertion the live request log
 * would have failed: four requests, two of them repeats of the other two.
 */
function askedMoreThanOnce(requests: readonly string[]): string[] {
  const times = new Map<string, number>();
  const count = (what: string): void => times.set(what, (times.get(what) ?? 0) + 1);
  for (const request of requests) {
    const url = new URL(request, 'http://localhost');
    const filters = url.searchParams.getAll('filter').filter((token) => token.startsWith('id:in:'));
    if (filters.length === 0) {
      count(url.pathname);
      continue;
    }
    for (const token of filters) {
      for (const id of token.slice('id:in:'.length).split(',')) count(id);
    }
  }
  return [...times]
    .filter(([, seen]) => seen > 1)
    .map(([what]) => what)
    .sort();
}

/** One sample of what a visitor can see while the app moves between two routes. */
interface NavSample {
  /** The whole visible page text — the loading shell's string is in here, or it is not. */
  text: string;
  h1: string;
}

interface Navigation {
  samples: NavSample[];
  /** `pathname + search` of every **gateway** request made from the moment the navigation started. */
  requests: string[];
  url: string;
  warnings: string[];
}

/** The first sample that shows the not-found shell, or -1 — how promptly a 404 was answered. */
function firstSampleShowing(samples: readonly NavSample[], text: string): number {
  return samples.findIndex((sample) => sample.text.includes(text));
}

/**
 * Load `from`, let its own post-hydration refresh finish, then navigate **inside the app** and
 * watch what the visitor sees and what the gateway is asked, from the click onwards.
 *
 * The wait before `gateway.reset()` is what makes the request log mean anything: the departure
 * page's refresh is held back by `catalogDelayMs`, and a navigation started while it is in flight
 * would put its answers in the log this is about.
 */
async function navigateFrom(from: string, go: (page: Page) => Promise<void>): Promise<Navigation> {
  const page = await browser.newPage();
  const warnings: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
      warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
    }
  });
  page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
  try {
    await page.goto(`${statics.origin}${from}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(CATALOG_DELAY_MS + 1500);
    gateway.reset();
    await go(page);
    const samples: NavSample[] = [];
    // 50 ms, not the 200 ms the hard-load sampler uses: a loading shell that flashes between two
    // prerendered routes is gone in well under a frame budget's worth of coarse sampling.
    for (let elapsed = 0; elapsed < 3000; elapsed += 50) {
      samples.push(
        await page.evaluate(() => ({
          text: document.body.innerText,
          h1: document.querySelector('h1')?.textContent?.trim() ?? '',
        }))
      );
      await page.waitForTimeout(50);
    }
    return {
      samples,
      requests: gateway.requests.map((request) => decodeURIComponent(request)),
      url: page.url(),
      warnings,
    };
  } finally {
    await page.close();
  }
}

/**
 * What the collection grid shows: its card titles, its count line, and where its two price thumbs
 * are.
 *
 * The thumbs rather than the typed fields beside them: a field's resting text is the store's own
 * currency formatting ("4.200 kr."), while `aria-valuenow` is the number the filter is made of —
 * which is what a URL carries and what this spec is about.
 */
interface GridState {
  titles: string[];
  count: string;
  price: string[];
}

const GRID_SECTION = 'section[aria-label="The winter edit products"]';

function readGrid(page: Page): Promise<GridState> {
  return page.evaluate(async (selector) => {
    const section = document.querySelector(selector);
    // `aria-labelledby`, not any `ul`: that is the grid's own card list. The active-filter chips
    // are a `ul[aria-label]` in the same section, and they only exist once something is filtered.
    const titles = [
      ...(section?.querySelectorAll('ul[aria-labelledby]:not([aria-hidden]) > li') ?? []),
    ].map((card) => (card.querySelector('a')?.textContent ?? '').trim());
    const status = [...(section?.querySelectorAll('p[role="status"]') ?? [])]
      .map((node) => (node as HTMLElement).textContent?.trim() ?? '')
      .filter((text) => text !== '');
    const thumbs = (root: ParentNode | null): string[] =>
      [...(root?.querySelectorAll('[role="slider"]') ?? [])].map(
        (thumb) => thumb.getAttribute('aria-valuenow') ?? ''
      );
    // The sidebar shows its price thumbs all the time. The filter bar (the collection page's
    // variant) keeps them in the Price chip's popover, which only renders while it is open, so the
    // chip is opened to read them and closed again.
    let price = thumbs(section?.querySelector('aside') ?? null);
    const priceChip = [
      ...(section?.querySelectorAll('[role="group"] button[aria-controls]') ?? []),
    ].find((button) => (button.textContent ?? '').trim().startsWith('Price'));
    if (price.length === 0 && priceChip instanceof HTMLElement) {
      priceChip.click();
      await new Promise((resolve) => setTimeout(resolve, 300));
      price = thumbs(document.getElementById(priceChip.getAttribute('aria-controls') ?? ''));
      priceChip.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return { titles, count: status[0] ?? '', price };
  }, GRID_SECTION);
}

/**
 * A hard load, watched long enough for a filtered read to have gone out and answered — the catalog
 * is held back by `catalogDelayMs`, so this is the settled state, not a race.
 */
async function visitCollection(path: string): Promise<{
  grid: GridState;
  requests: string[];
  warnings: string[];
  url: string;
  served: string;
}> {
  gateway.reset();
  const page = await browser.newPage();
  const warnings: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
      warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
    }
  });
  page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
  try {
    const response = await page.goto(`${statics.origin}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(CATALOG_DELAY_MS + 2500);
    return {
      grid: await readGrid(page),
      requests: gateway.requests.map((request) => decodeURIComponent(request)),
      warnings,
      url: page.url(),
      served: response?.url() ?? '',
    };
  } finally {
    await page.close();
  }
}

/** The sample with the most of the treatment on screen. */
function peakOf(samples: readonly Treatment[]): Treatment {
  return samples.reduce((most, sample) => (sample.spinners > most.spinners ? sample : most));
}

const NOTHING: Treatment = { busy: 0, dimmed: 0, spinners: 0, announced: 0 };

describe('prerendered commerce data on the generated static site', () => {
  beforeAll(async () => {
    gateway = await startMockGateway();
    scratch = mkdtempSync(join(tmpdir(), 'eldra-prerender-'));
    root = join(scratch, 'site');
    // The starter itself, minus what a build makes: `nuxi generate` writes `.output` into its own
    // working directory, and this suite must not race the one `test/starter.spec.ts` runs.
    cpSync(templateDir, root, {
      recursive: true,
      filter: (source) => {
        const [first] = relative(templateDir, source).split(sep);
        return first === undefined || !SKIPPED_FROM_COPY.has(first);
      },
    });
    symlinkSync(join(templateDir, 'node_modules'), join(root, 'node_modules'), 'dir');
    // The mount counter, installed into the generated copy only. In the starter it sits inert
    // under `test/support/`, where no Nuxt build looks; this is the one place it becomes a plugin.
    cpSync(
      join(templateDir, 'test', 'support', 'mountProbe.client.ts'),
      join(root, 'app', 'plugins', 'zz-mount-probe.client.ts')
    );
    const generated = await execa(nuxi, ['generate'], {
      cwd: root,
      env: { ELDRA_GATEWAY_URL: gateway.url, ELDRA_ORG_ID: ORG_ID, ELDRA_BUILD_TARGET: 'preview' },
      reject: false,
      timeout: 600_000,
    });
    expect(generated.exitCode, `${generated.stdout}\n${generated.stderr}`).toBe(0);
    // The build has finished reading the catalog; every answer the browser waits for is held back
    // from here on, so the refresh can be watched rather than inferred.
    gateway.catalogDelayMs = CATALOG_DELAY_MS;
    gateway.cartDelayMs = CART_DELAY_MS;
    statics = await startStaticServer(join(root, '.output', 'public'));
    browser = await chromium.launch();
  }, 900_000);

  afterAll(async () => {
    await browser?.close();
    await statics?.close();
    await gateway?.close();
    if (scratch !== undefined) rmSync(scratch, { recursive: true, force: true });
  });

  /**
   * **The seeded pages reach the artifact, and nothing names them by hand.** `/cart`, `/wishlist`
   * and `/search` were code routes listed in `nitro.prerender.routes`; they are CMS pages now, so
   * the only thing that writes `cart/index.html` is `@eldrajs/theme-nuxt`'s `prerender:routes` hook
   * listing every published page's own path. A static host answers 404 for a path it has no file
   * for, however the app would render it — so if this breaks, the header's bag, the drawer's "View
   * cart", the wishlist heart and every search submit all land on a 404 on the deployed site, and
   * no unit test in the suite can see it.
   *
   * Each file also has to carry what the code routes never could: a header, a footer, and the one
   * block the page exists for.
   */
  it('prerenders every seeded page from the gateway\u2019s own page list', () => {
    expect(SEEDED_PAGE_PATHS).toEqual([
      '/cart',
      '/wishlist',
      '/search',
      '/products',
      '/sign-in',
      '/account',
      '/account-orders',
      '/account-order',
      '/account-addresses',
      '/account-data',
    ]);
    for (const path of SEEDED_PAGE_PATHS) {
      expect(existsInOutput(join(path, 'index.html')), `${path}/index.html`).toBe(true);
    }

    // `/products` and `/products/<slug>` are different routes and both have to exist: the page is a
    // static CMS page and the product is a route template, and `resolveRoute` matches an exact page
    // before any pattern (`@eldrajs/theme-core`'s `dynamicRoute.ts`). A static host serves them from
    // `products/index.html` and `products/<slug>/index.html`, so nothing shadows anything — and the
    // catalogue page is the one every category crumb links to, so losing it would 404 every crumb.
    const catalogue = staticHtml('/products');
    expect(catalogue).not.toContain('data-eldra-not-found');
    expect(catalogue).not.toContain('data-eldra-invalid-layout');
    expect(catalogue).toContain('All products');
    // **The nested category group, server-rendered from the gateway's own 3.8.0 facets.** The fixture
    // assigns every product to `Cups` under `Tableware` and answers `parentId` + subtree roll-ups
    // (`MockCatalogContract`), so the panel offers the parent row with its child indented inside a
    // group named after it. On the 3.7.0 shape the same page draws neither — that half is pinned in
    // `test/mockGatewayContract.spec.ts` and in the grid's own specs, where it costs no generate.
    expect(catalogue).toContain('aria-label="Under Tableware"');
    expect(catalogue).toContain('Tableware');
    expect(catalogue).toContain('Cups');
    expect(existsInOutput(join('/products', PRODUCT_HANDLE, 'index.html'))).toBe(true);
    expect(staticHtml(`/products/${PRODUCT_HANDLE}`)).not.toContain('data-eldra-not-found');

    const cart = staticHtml('/cart');
    expect(cart).not.toContain('data-eldra-not-found');
    // The layout rendered at all: a node carrying `locked: true` (Core's own mark on a seed's
    // `required` block) must not fail `@eldrajs/theme-core`'s layout validator.
    expect(cart).not.toContain('data-eldra-invalid-layout');
    expect(cart).toContain(enUS.cart.title);
    expect(cart).toContain('Your cart is empty');
    // The two things the code route had none of, because the runtime resolves them only as part of
    // a page: the banner and the contentinfo.
    expect(cart).toContain('<header');
    expect(cart).toContain('<footer');
    expect(cart).toContain(LINKED_HEADER_LABELS.collection);

    const wishlist = staticHtml('/wishlist');
    expect(wishlist).not.toContain('data-eldra-not-found');
    expect(wishlist).toContain(enUS.wishlist.emptyTitle);
    expect(wishlist).toContain('<header');

    // One file answers every `?q=`, so it is the idle state — never "No results for".
    const search = staticHtml('/search');
    expect(search).not.toContain('data-eldra-not-found');
    expect(search).toContain(enUS.search.idleTitle);
    expect(search).not.toContain('No results for');
    expect(search).toContain('<header');
  });

  /**
   * **A category page is prerendered at its canonical path, and at no other.**
   *
   * The fixture's tree is `Tableware` over `Cups`, so the only two paths the category template
   * answers are `/categories/tableware` and `/categories/tableware/cups` — a leaf on its own is not
   * one of them, and a static host answers a path it has no file for with a 404, which is exactly
   * the canonical-only rule the route is built on. No unit test can see this: the pattern is a
   * catch-all, the path is the storefront's own walk up the tree, and only a real generate writes
   * the files.
   */
  it('prerenders each category at its canonical path and nowhere else', () => {
    expect(existsInOutput(join('/categories/tableware', 'index.html'))).toBe(true);
    expect(existsInOutput(join('/categories/tableware/cups', 'index.html'))).toBe(true);
    // The leaf without its ancestor, which is the mistake a merchant's old link makes.
    expect(existsInOutput(join('/categories/cups', 'index.html'))).toBe(false);
    // And the prefix itself, which is not a category.
    expect(existsInOutput(join('/categories', 'index.html'))).toBe(false);

    const leaf = staticHtml('/categories/tableware/cups');
    expect(leaf).not.toContain('data-eldra-not-found');
    expect(leaf).not.toContain('data-eldra-invalid-layout');
    // The title is the routed category's, bound on the seed's own layout node.
    expect(leaf).toContain('Cups');
    // The trail's ancestor crumb, linking to that ancestor's own canonical path.
    expect(leaf).toContain('href="/categories/tableware"');
    expect(leaf).toContain('<header');
    expect(leaf).toContain('<footer');

    // The parent's page is where the strip of children is drawn, each child linking to its own page.
    const root = staticHtml('/categories/tableware');
    expect(root).not.toContain('data-eldra-not-found');
    expect(root).toContain('href="/categories/tableware/cups"');
  });

  /**
   * **The whole site, once per locale.** The organisation serves `en-US` at `/` and `is-IS` under a
   * prefix (`test/support/mockGateway.ts`), so `@eldrajs/theme-nuxt`'s `prerender:routes` hook has
   * to write a prefixed copy of every content path it discovered — pages, the seeded
   * `cart`/`wishlist`/`search`, the catalog-backed product and collection routes. A static host
   * answers 404 for a path it has no file for, however well the app would have rendered it, so if
   * the fan-out stops happening the entire Icelandic site is a 404 and nothing in the mounted
   * suites can see it.
   */
  it('prerenders every content path under the non-default locale too', () => {
    const prefixed = [
      '',
      ...SEEDED_PAGE_PATHS,
      `/products/${PRODUCT_HANDLE}`,
      `/collections/${COLLECTION_HANDLE}`,
      '/categories/tableware/cups',
    ];
    for (const path of prefixed) {
      const file = join(`/${PREFIXED_LOCALE}${path}`, 'index.html');
      expect(existsInOutput(file), file).toBe(true);
    }

    // The default locale lives at `/` only: `/en-US/...` is never generated, so a visitor who
    // types it gets the honest 404 a path with no content behind it should give, rather than a
    // second copy of the site competing with the canonical one for every search ranking.
    expect(existsInOutput(join(`/${DEFAULT_LOCALE}`, 'index.html'))).toBe(false);
  });

  /**
   * `<html lang>` and the `hreflang` set are `@eldrajs/theme-nuxt`'s, not this theme's — nothing in
   * `app/` writes either — and they are the two things a crawler reads to learn that these URLs are
   * one page in two languages rather than duplicates of each other.
   */
  it('declares each page’s language and names its alternates', () => {
    const english = staticHtml(HOME_PAGE_PATH);
    const icelandic = staticHtml(`/${PREFIXED_LOCALE}`);

    expect(english).toMatch(new RegExp(`<html[^>]*\\slang="${DEFAULT_LOCALE}"`));
    expect(icelandic).toMatch(new RegExp(`<html[^>]*\\slang="${PREFIXED_LOCALE}"`));

    for (const html of [english, icelandic]) {
      expect(html).toContain(`rel="alternate" hreflang="${DEFAULT_LOCALE}" href="/"`);
      expect(html).toContain(
        `rel="alternate" hreflang="${PREFIXED_LOCALE}" href="/${PREFIXED_LOCALE}"`
      );
      expect(html).toContain('rel="alternate" hreflang="x-default" href="/"');
    }

    const cart = staticHtml(`/${PREFIXED_LOCALE}/cart`);
    expect(cart).toContain(`rel="alternate" hreflang="${DEFAULT_LOCALE}" href="/cart"`);
    expect(cart).toContain(
      `rel="alternate" hreflang="${PREFIXED_LOCALE}" href="/${PREFIXED_LOCALE}/cart"`
    );
  });

  /**
   * **A prefixed page is Icelandic all the way down**, in the file a static host serves with no
   * JavaScript at all: the theme's own UI strings, the money formatting, and every link out of it.
   * The three come from three different places — `useT()`, `@eldrajs/ui`'s number locale, and the
   * router-link component — and each of them used to read the default locale on every page.
   */
  it('serves a prefixed page in that language, with every link staying inside it', () => {
    const cart = staticHtml(`/${PREFIXED_LOCALE}/cart`);
    expect(cart).not.toContain('data-eldra-not-found');
    // The theme's own UI strings are Icelandic — the shell's skip link and the header's own
    // vocabulary, which no author can edit. (The block *content* on the page is not: that is the
    // merchant's copy, and this mock serves one locale of it.)
    expect(cart).toContain(isIS.nav.skipToContent);
    expect(cart).not.toContain(enUS.nav.skipToContent);
    expect(cart).toContain(isIS.header.wishlistEmpty);

    // Every same-site href in the **body** is under the prefix — the header bag and heart, the
    // footer's legal links, the brand wordmark; the skip link's `#main` is not a path. The head is
    // excluded on purpose: its `hreflang` alternates name the *other* locale's spelling of this
    // page, which is the whole job of an alternate.
    const body = cart.slice(cart.indexOf('<body'));
    const hrefs = [...body.matchAll(/href="([^"]*)"/g)].map((match) => match[1] ?? '');
    const internal = hrefs.filter((href) => href.startsWith('/') && !href.startsWith('/_'));
    expect(internal.length).toBeGreaterThan(3);
    for (const href of internal) {
      expect(href, `${href} leaves the ${PREFIXED_LOCALE} site`).toMatch(
        new RegExp(`^/${PREFIXED_LOCALE}(/|$|\\?)`)
      );
    }

    // The store still sells in ISK, and its prices are written in the organisation's regional
    // format (`MOCK_REGION`, Icelandic) on **both** pages — the content locale changes the words,
    // never how money is written. The English page printing "ISK 42" was the defect.
    const product = staticHtml(`/${PREFIXED_LOCALE}/products/${PRODUCT_HANDLE}`);
    const english = staticHtml(`/products/${PRODUCT_HANDLE}`);
    expect(product).toContain(formatMoney(42, 'ISK', MOCK_REGION.formatLocale));
    expect(english).toContain(formatMoney(42, 'ISK', MOCK_REGION.formatLocale));
    expect(english).not.toContain(formatMoney(42, 'ISK', DEFAULT_LOCALE));
    expect(english).toContain(`region:{countryCode:"IS",formatLocale:"is-IS"`);
    expect(formatMoney(42, 'ISK', MOCK_REGION.formatLocale)).not.toBe(
      formatMoney(42, 'ISK', DEFAULT_LOCALE)
    );
  });

  /**
   * The footer's language switcher, in the prerendered file: its options are the organisation's own
   * locales, each named in its own language, and choosing one is a navigation to the same page
   * under that locale. The list it used to ship was a `us-en / ca-en / ca-fr` demo set that
   * switched to nothing.
   */
  it('offers the organisation’s own locales in the footer switcher', () => {
    const english = staticHtml(HOME_PAGE_PATH);
    const names = (tag: string): string =>
      new Intl.DisplayNames([tag], { type: 'language' }).of(tag) ?? tag;

    expect(english).toContain(enUS.footer.localeLabel);
    expect(english).toContain(names(DEFAULT_LOCALE));
    expect(staticHtml(`/${PREFIXED_LOCALE}`)).toContain(isIS.footer.localeLabel);
    // The retired demo list must not be anywhere in the artifact.
    expect(english).not.toContain('Canada · Français');
  });

  /** One file serves every address the site does not have, so it is built whole, once per language. */
  it('builds the not-found page in each language, between the header and the footer', () => {
    for (const [path, lang, texts] of [
      ['404.html', DEFAULT_LOCALE, enUS],
      [`${PREFIXED_LOCALE}/404.html`, PREFIXED_LOCALE, isIS],
    ] as const) {
      const html = readFileSync(output(path), 'utf8');
      expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${lang}"`));
      expect(html).toContain('name="robots" content="noindex');
      const body = html.slice(html.indexOf('<body'));
      expect(body).toMatch(
        /<header[\s\S]*<main id="main"[\s\S]*data-eldra-not-found[\s\S]*<footer/
      );
      expect(body).toContain(texts.notFound.title);
      const home = lang === DEFAULT_LOCALE ? '/' : `/${lang}`;
      const main = body.slice(body.indexOf('<main'), body.indexOf('</main>'));
      const links = [...main.matchAll(/href="([^"]*)"/g)].map(([, href]) => href);
      expect(links).toEqual([home, `${home === '/' ? '' : home}/search`]);
    }
  });

  it.each(['nearest', 'first'] as const)(
    'answers a missing address with status 404 in the language it asks for, on a host that serves the %s page',
    async (notFound) => {
      const host = await startStaticServer(join(root, '.output', 'public'), { notFound });
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      try {
        for (const [path, texts, home] of [
          [`/${PREFIXED_LOCALE}/gone/`, isIS, `/${PREFIXED_LOCALE}`],
          ['/gone/', enUS, '/'],
        ] as const) {
          const response = await page.goto(`${host.origin}${path}`, { waitUntil: 'networkidle' });
          expect(response?.status()).toBe(404);
          const shown = page.locator('[data-eldra-not-found]');
          await shown.getByText(texts.notFound.title).waitFor({ timeout: 10_000 });
          expect(await shown.getByRole('link').first().getAttribute('href')).toBe(home);
          expect(await page.locator('header').count()).toBeGreaterThan(0);
          expect(await page.locator('footer').count()).toBe(1);
        }
        expect(errors).toEqual([]);
      } finally {
        await page.close();
        await host.close();
      }
    },
    60_000
  );

  /**
   * The post-hydration refresh is the storefront's, and on a prefixed page it has to re-read the
   * catalog **in that locale** — otherwise the page would be built in Icelandic and corrected into
   * English a second later, in the browser, where no static assertion can see it.
   *
   * **No `warnings` assertion on any prefixed page, and that is a property of the harness, not of
   * the site.** Playwright's bundled Chromium is a reduced-ICU build: `Intl.NumberFormat('is-IS',
   * …)` formats ISK as "kr 42" there where Node writes "42 kr.", and `Intl.DateTimeFormat('is-IS')`
   * answers in English. Every page of this theme carries the footer's currency label, so no
   * prerendered page in a non-English locale can hydrate byte-identically under this browser
   * however correct the site is — a visitor's browser has full ICU and agrees with the renderer.
   * `test/localePrefix.spec.ts` hydrates the prefixed header and footer in jsdom, where both halves
   * share one ICU, which is the comparison that *is* meaningful. The same reason is why
   * `useEldraLocale().name` resolves its labels on the server and carries them in the payload
   * rather than letting each side compute its own: that one is not a harness artifact, because a
   * real browser's ICU need not know every locale's display names either.
   */
  it('refreshes a prefixed page’s catalog reads in that locale', async () => {
    const visited = await visit(`/${PREFIXED_LOCALE}/products/${PRODUCT_HANDLE}`);
    const catalogReads = visited.requests.filter((request) => request.startsWith('/catalog/'));

    expect(catalogReads.length).toBeGreaterThan(0);
    for (const request of catalogReads) {
      expect(request, request).toContain(`locale=${PREFIXED_LOCALE}`);
    }
  });

  it('builds every block on a CMS page route exactly once', async () => {
    const visited = await visit(HOME_PAGE_PATH);
    // The control's premise: `/` is served where it was prerendered, nothing to redirect.
    expect(visited.url).toBe(`${statics.origin}${HOME_PAGE_PATH}`);
    const instances = blockInstances(visited);
    // The page's own six, plus the `cart` block `app/app.vue` hosts as the site's one drawer — it
    // is a block component like any other, so the probe counts it, and it must be built once too.
    expect(Object.keys(instances.created).length).toBe(7);
    expect(notExactlyOnce(instances.created)).toEqual([]);
    expect(notExactlyOnce(instances.mounted)).toEqual([]);
    expect(visited.warnings).toEqual([]);
  });

  it('builds every block on a route-template page exactly once, served with a trailing slash', async () => {
    const visited = await visit(productPage);
    // The premise first: the host really did redirect, so the browser is hydrating a payload
    // prerendered at a different path from the one it is sitting on. Without this the rest of the
    // case would keep passing while quietly testing nothing.
    expect(visited.served).toBe(`${statics.origin}${productPage}/`);
    // The app takes the host's slash off before its router reads the address, so the catch-all
    // page has the route params it was rendered with (WS-1720).
    expect(visited.url).toBe(`${statics.origin}${productPage}`);
    const instances = blockInstances(visited);
    // The page's own five, plus the shell's hosted cart drawer (see the control above).
    expect(Object.keys(instances.created).length).toBe(6);
    // The page is served at `/products/ash-glaze-mug/` and prerendered at
    // `/products/ash-glaze-mug` (`startStaticServer`'s 308 is the deployed host's). Nuxt therefore
    // re-navigates between the two while the page hydrates, and unless the route key and the page
    // composable both read the *canonical* path, that move destroys and rebuilds the page — every
    // block's `setup` runs again, every storefront read in it goes out again, and only one of the
    // two instances ever mounts, so the mount count alone would say nothing is wrong.
    expect(notExactlyOnce(instances.created)).toEqual([]);
    expect(notExactlyOnce(instances.mounted)).toEqual([]);
    expect(visited.warnings).toEqual([]);
  });

  it('writes real prices and stock into the static HTML, with no skeleton and nothing busy', () => {
    for (const path of [productPage, collectionPage]) {
      const html = staticHtml(path);
      // In the store's own currency, which the build read from the platform
      // (`test/support/mockGateway.ts` publishes ISK — and says why it is not dollars). A page that
      // fell back to `@eldrajs/ui`'s ambient default would read `$42.00` here instead.
      expect(html, path).toContain('commerce:{currency:"ISK"');
      expect(html, path).toContain(formatMoney(42, 'ISK', MOCK_REGION.formatLocale));
      expect(html, path).not.toContain('$42.00');
      expect(html, path).toContain('Ash glaze mug');
      // The grid's arrival skeleton (WS-2020) is in the HTML on purpose, hidden unless the page is
      // opened with a listing query; nothing else may be.
      const shown = html.replace(/<ul[^>]*data-eldra-listing-arrival[\s\S]*?<\/ul>/g, '');
      expect(shown, path).not.toContain('eldra-skeleton');
      expect(html, path).not.toContain('eldra-revalidating');
      expect(html, path).not.toContain('aria-busy="true"');
      expect(html, path).not.toContain('Loading…');
    }
    // The carousel's cards are prerendered too, prices and all.
    expect(staticHtml(productPage)).toContain('Cedar serving board');
  });

  it("bakes every header link's href into the static HTML, and draws no anchor for a target that is gone", () => {
    // The whole point of the `link` field: the header stores what it points at, and the site
    // derives the path from its own route templates at prerender time. A visitor with no
    // JavaScript gets working links; the browser makes no request to resolve one.
    //
    // The links are `mockGateway`'s own fixture, not the theme's seed: the seed ships none, so a
    // header with destinations only ever exists once an author has made some.
    for (const path of [HOME_PAGE_PATH, productPage, collectionPage]) {
      const html = staticHtml(path);
      const anchor = (label: string): RegExpMatchArray | null =>
        html.match(new RegExp(`<a[^>]*href="([^"]*)"[^>]*>(?:(?!</a>).)*${label}`, 's'));

      expect(anchor(LINKED_HEADER_LABELS.collection)?.[1], path).toBe(
        `/collections/${COLLECTION_HANDLE}`
      );
      expect(anchor(LINKED_HEADER_LABELS.product)?.[1], path).toBe(`/products/${PRODUCT_HANDLE}`);
      expect(anchor(LINKED_HEADER_LABELS.url)?.[1], path).toBe('/journal');

      // The gateway has never heard of this collection — deleted, archived, or unpublished. The
      // label is still worth showing; an anchor to nowhere is not.
      expect(html, path).toContain(LINKED_HEADER_LABELS.missing);
      expect(anchor(LINKED_HEADER_LABELS.missing), path).toBeNull();
    }
  });

  it("opens a mega-menu that spans the header, its columns in the bar's container, whichever item opened it", async () => {
    // Geometry only a real browser can answer. The panel used to be pinned to the item that
    // opened it at a width of its own, so where it started and stopped depended on which word in
    // the bar the visitor happened to hover. It is now a full-bleed sheet: its edges on the
    // header's, its top on the bar's bottom edge, and its content inside the bar's own container —
    // the first column on the brand's left edge, the "View all" on the actions' right edge.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    try {
      await page.goto(`${statics.origin}${HOME_PAGE_PATH}`, { waitUntil: 'domcontentloaded' });
      const trigger = page
        .locator('header nav')
        .getByRole('button', { name: LINKED_HEADER_LABELS.mega });
      await trigger.click();
      const panelId = await trigger.getAttribute('aria-controls');
      expect(panelId).not.toBeNull();
      // Vitest's `expect` here, not Playwright's — the wait is the locator's own.
      await page.locator(`#${panelId ?? ''}`).waitFor({ state: 'visible' });
      // "Visible" holds from the entrance's first frame, so wait for the panel's animations to end.
      await page.waitForFunction(
        (id) =>
          (document.getElementById(id)?.getAnimations({ subtree: true }) ?? []).every(
            (animation) => animation.playState !== 'running'
          ),
        panelId ?? ''
      );

      const edges = await page.evaluate((id) => {
        const box = (
          selector: string
        ): { left: number; right: number; bottom: number; top: number } => {
          const element = document.querySelector(selector);
          if (element === null) throw new Error(`no ${selector}`);
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right, bottom: rect.bottom, top: rect.top };
        };
        const panel = document.getElementById(id)!;
        const rect = panel.getBoundingClientRect();
        // The first column of the grid, and the "View all" anchor — the two pieces of content
        // that decide whether the panel has an inset at all.
        const firstColumn = panel.querySelector('[data-part="group"]')!.getBoundingClientRect();
        const viewAll = panel.querySelector('[data-eldra-mega-view-all]')!.getBoundingClientRect();
        return {
          panel: { left: rect.left, right: rect.right, bottom: rect.bottom, top: rect.top },
          firstColumn: { left: firstColumn.left, right: firstColumn.right },
          viewAll: { left: viewAll.left, right: viewAll.right },
          brand: box('header [data-eldra-header-focus]'),
          actions: box('header [data-eldra-header-actions]'),
          bar: box('header'),
          trigger: box(`[aria-controls="${id}"]`),
        };
      }, panelId ?? '');

      expect(Math.round(edges.panel.left)).toBe(Math.round(edges.bar.left));
      expect(Math.round(edges.panel.right)).toBe(Math.round(edges.bar.right));
      expect(Math.abs(edges.firstColumn.left - edges.brand.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.viewAll.right - edges.actions.right)).toBeLessThanOrEqual(1);
      // Directly below the bar — within the bar's own 1px bottom border.
      expect(Math.abs(edges.panel.top - edges.bar.bottom)).toBeLessThanOrEqual(2);
      // And the premise: the trigger is nowhere near either edge, so "spans the container" is a
      // real claim rather than a coincidence of where this item sits.
      expect(edges.trigger.left).toBeGreaterThan(edges.panel.left + 1);
      expect(edges.trigger.right).toBeLessThan(edges.panel.right - 1);
      // And nothing inside the panel sits flush against its edges: the page's own gutter at least,
      // which is the design's 1rem (`tokens.json` containers, via `--eldra-gutter-*` in main.css).
      expect(edges.firstColumn.left).toBeGreaterThanOrEqual(edges.panel.left + 16);
      expect(edges.viewAll.right).toBeLessThanOrEqual(edges.panel.right - 16);
    } finally {
      await page.close();
    }
  });

  it("paints an open mega-menu in the bar's own colour, and eases it in and out", async () => {
    // Two more things only a real browser can answer. First the colour: both the bar and the panel
    // resolve `--eldra-header-surface` through the theme's token variables, which exist only in a
    // real stylesheet — jsdom sees the class names and no colour at all. Second the leave: a panel
    // that merely stops being `display: block` is indistinguishable, in a mounted test, from one
    // that fades out over `--eldra-duration-fast`, and the fade is the whole point of the change.
    //
    // Both bar states are measured, because they are the two different grounds the bar can be
    // asked about: the home page's header is solid, and the collection template's carries
    // `transparentOverHero`, so at rest it paints nothing at all. An open panel must match the bar
    // in both — which means the bar must have stopped being transparent by the time one is open.
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'no-preference',
    });
    try {
      for (const [path, transparentAtRest] of [
        [HOME_PAGE_PATH, false],
        [collectionPage, true],
      ] as const) {
        await page.goto(`${statics.origin}${path}`, { waitUntil: 'domcontentloaded' });
        // The header publishes `--eldra-header-height` from its own ResizeObserver, which runs only
        // in the browser: the cheapest proof the bar is hydrated and will answer a click.
        await page.waitForFunction(
          () => document.documentElement.style.getPropertyValue('--eldra-header-height') !== ''
        );

        const barColour = async (): Promise<string> =>
          page.evaluate(() => getComputedStyle(document.querySelector('header')!).backgroundColor);
        const TRANSPARENT = 'rgba(0, 0, 0, 0)';
        expect((await barColour()) === TRANSPARENT, `${path} at rest`).toBe(transparentAtRest);

        const trigger = page
          .locator('header nav')
          .getByRole('button', { name: LINKED_HEADER_LABELS.mega });
        await trigger.click();
        const panelId = (await trigger.getAttribute('aria-controls')) ?? '';
        expect(panelId, path).not.toBe('');
        // The enter half: it finishes at full opacity rather than settling somewhere short of it.
        await page.waitForFunction(
          (id) => getComputedStyle(document.getElementById(id)!).opacity === '1',
          panelId
        );

        const open = await page.evaluate((id) => {
          const bar = document.querySelector('header')!;
          const sheet = document.getElementById(id)!.querySelector('[data-part="content"]')!;
          return {
            panel: getComputedStyle(sheet).backgroundColor,
            bar: getComputedStyle(bar).backgroundColor,
            transparentAttribute: bar.getAttribute('data-eldra-transparent'),
          };
        }, panelId);
        // The whole point of the change: one surface, not two that happen to agree.
        expect(open.panel, path).toBe(open.bar);
        expect(open.panel, path).not.toBe(TRANSPARENT);
        // A panel never floats on a transparent bar, whatever the field says.
        expect(open.transparentAttribute, path).toBeNull();

        // The leave half, sampled frame by frame from the click that closes it: the panel is still
        // painted, part-way through a fade, for a while after `aria-expanded` has already gone back
        // to false — which is exactly what a `<Transition>` buys over a bare `v-show`.
        const leave = await page.evaluate(
          (id) =>
            new Promise<{ faded: boolean; hiddenAfterMs: number }>((resolve) => {
              const panel = document.getElementById(id)!;
              const start = performance.now();
              let faded = false;
              const tick = (): void => {
                const style = getComputedStyle(panel);
                const elapsed = performance.now() - start;
                if (style.display === 'none' || elapsed > 2000) {
                  resolve({ faded, hiddenAfterMs: elapsed });
                  return;
                }
                if (Number(style.opacity) < 1) faded = true;
                requestAnimationFrame(tick);
              };
              (document.querySelector(`[aria-controls="${id}"]`) as HTMLElement).click();
              requestAnimationFrame(tick);
            }),
          panelId
        );
        expect(leave.faded, `${path} fades out`).toBe(true);
        // 150ms of leave (`--eldra-duration-fast`): more than a bare `v-show`'s one frame, less than never.
        expect(leave.hiddenAfterMs, path).toBeGreaterThanOrEqual(60);
        expect(leave.hiddenAfterMs, path).toBeLessThan(1000);
        expect(await trigger.getAttribute('aria-expanded'), path).toBe('false');
      }
    } finally {
      await page.close();
    }
  });

  it('hides the sticky bar on the way down, brings it back on the way up, and pins it while in use', async () => {
    // Where the bar actually is, which only a real browser can answer. The reveal is a class on the
    // bar, and a mounted test can read that class off a bar that is nowhere near the screen: on a
    // generated page the bar sits inside the single-block wrapper the block zone renders around it,
    // a box exactly the bar's own height, and a bar clamped to that box never travels at all — it
    // stays at the top of the *page*, scrolls out of view with it, and "revealed" means a class
    // change on something 900px above the viewport. So every assertion here is a rectangle.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    try {
      await page.goto(`${statics.origin}${HOME_PAGE_PATH}`, { waitUntil: 'domcontentloaded' });
      // The bar publishes its height from its own ResizeObserver, which runs only once hydrated.
      await page.waitForFunction(
        () => document.documentElement.style.getPropertyValue('--eldra-header-height') !== ''
      );

      const bar = async (): Promise<{
        top: number;
        bottom: number;
        height: number;
        position: string;
        scrollY: number;
        maxScroll: number;
      }> =>
        page.evaluate(() => {
          const element = document.querySelector('header');
          if (element === null) throw new Error('no header');
          const rect = element.getBoundingClientRect();
          return {
            top: rect.top,
            bottom: rect.bottom,
            height: rect.height,
            position: getComputedStyle(element).position,
            scrollY: window.scrollY,
            maxScroll: document.documentElement.scrollHeight - window.innerHeight,
          };
        });
      /** The hide and the reveal are a transform transition; give it room to land. */
      const settle = async (): Promise<void> => {
        await page.waitForTimeout(600);
      };

      const atTop = await bar();
      expect(atTop.position).toBe('fixed');
      expect(Math.round(atTop.top)).toBe(0);
      // The premise of everything below: this page is tall enough to scroll 1200px.
      expect(atTop.maxScroll).toBeGreaterThan(1200);
      // And the bar reserves in the flow exactly the height it no longer occupies there, so the
      // page below it starts where it always did: the block still takes up the bar's own height.
      const flow = await page.evaluate(() => {
        const element = document.querySelector('header');
        if (element === null) throw new Error('no header');
        const spacer = document.querySelector('[data-eldra-header-spacer]');
        const wrapper = element.closest('[data-eldra-block]');
        return {
          spacer: spacer === null ? null : spacer.getBoundingClientRect().height,
          // The height the spacer's *classes* alone reserve — all the first paint of a prerendered
          // page has, before the bar has been measured at all — against the bar's own box for those
          // same classes. A difference here is a page that jumps on hydration.
          // The bar's box is the spacer's last child; an info strip, when the header has one,
          // reserves its own box before it.
          reserved:
            spacer === null ? null : spacer.lastElementChild!.getBoundingClientRect().height,
          nav: element.querySelector('[data-eldra-header-bar]')!.getBoundingClientRect().height,
          wrapper: wrapper === null ? null : wrapper.getBoundingClientRect().height,
        };
      });
      expect(flow.spacer).toBe(atTop.height);
      expect(flow.reserved).toBe(flow.nav);
      expect(flow.wrapper).toBe(atTop.height);

      await page.evaluate(() => window.scrollTo(0, 1200));
      await settle();
      const down = await bar();
      expect(down.scrollY).toBe(1200);
      // Off the screen entirely — translated out, not merely left behind.
      expect(down.bottom).toBeLessThanOrEqual(0);

      await page.evaluate(() => window.scrollBy(0, -300));
      await settle();
      const up = await bar();
      expect(up.scrollY).toBe(900);
      expect(Math.round(up.top)).toBe(0);
      expect(up.bottom).toBeGreaterThan(0);
      // Vitest's `expect` here, not Playwright's: the visibility is read, not awaited.
      expect(await page.locator('header').isVisible()).toBe(true);

      // In use: an open mega-menu pins the bar through a scroll-down that would otherwise hide it.
      const trigger = page
        .locator('header nav')
        .getByRole('button', { name: LINKED_HEADER_LABELS.mega });
      await trigger.click();
      const panelId = await trigger.getAttribute('aria-controls');
      await page.locator(`#${panelId ?? ''}`).waitFor({ state: 'visible' });
      await page.evaluate(() => window.scrollBy(0, 400));
      await settle();
      const pinned = await bar();
      expect(pinned.scrollY).toBe(1300);
      expect(Math.round(pinned.top)).toBe(0);
      expect(await trigger.getAttribute('aria-expanded')).toBe('true');
      expect(await page.locator(`#${panelId ?? ''}`).isVisible()).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('prerenders every storefront read the product page makes, under the key the browser computes', () => {
    // The whole set, not a sample: a key the browser computes differently is a key missing from
    // this list, and `byHandles` is the one that used to be — `[[]]` here, `[["ash-glaze-mug"]]`
    // in the browser. The request assertions below are the other half of the proof: a key the
    // browser does not find in the payload fetches, and nothing here fetches.
    expect(payloadStorefrontKeys(productPage)).toEqual([
      'storefront:catalog.byHandles:[[]]',
      // `breadcrumbs`' own category read, keyed `null` on a product page — the route resolved a
      // product, so there is no category to place. Like the `collectionProducts:[null,…]` beside
      // it, a null-sourced result makes no request and carries no data; it is in the payload
      // because it exists, and the browser computes the same key for it.
      'storefront:catalog.category:[null]',
      'storefront:catalog.collectionProducts:[null,{"page":1,"pageSize":4}]',
      'storefront:catalog.product:["ash-glaze-mug"]',
      // The shared quick-add read (`useQuickAdd`), keyed `null` until a shopper presses Add: no
      // request and no data, in the payload because it exists, like the category read above.
      'storefront:catalog.product:[null]',
      'storefront:catalog.related:["ash-glaze-mug",4]',
      // The footer's sign-up spam guard (`useFormSpam`): a footer with no newsletter zone names no
      // form, so the read is keyed `""`, resolves `null` without a request and is in the payload
      // because it exists.
      'storefront:forms.definition:["","en-US"]',
      // The header's search read: keyed by the language even on the default one (WS-1843), since
      // a search without `locale` searches every language. Empty query, so no request and no data.
      'storefront:search.run:["",10,"en-US"]',
    ]);
  });

  it('refreshes the product page with the detail read and one batched read, and nothing else', async () => {
    const visited = await visit(productPage);
    // The **full** log, duplicates included, not a set of unique URLs. `product-detail` re-reads
    // its own product (only that read knows the variant-level inventory the products list cannot
    // answer about), and every card on the page — "Goes well with"'s four — is one batched `id:in` read.
    // Nothing else: no re-run of a prerendered non-volatile read, and nothing twice.
    expect(visited.requests).toEqual([
      `/catalog/v1/products/${PRODUCT_HANDLE}`,
      '/catalog/v1/products/list?pageSize=4&filter=id:in:prod-cedar-serving-board,' +
        'prod-flax-tea-towel,prod-stoneware-bowl,prod-brass-candle-holder',
      // The detail read's second half: the product's own inventory, which the list read has none of.
      '/inventory/v1/stock/availability',
    ]);
    expect(askedMoreThanOnce(visited.requests)).toEqual([]);
    expect(visited.warnings).toEqual([]);
  });

  it('draws the refresh treatment on every value it is re-reading, then clears it', async () => {
    const visited = await visit(productPage);
    const peak = peakOf(visited.samples);
    // Two values on the product itself (price, stock line) and one, the price, on each of the four
    // cards: the design's card has no stock line.
    expect(peak.spinners).toBe(6);
    expect(peak.dimmed).toBeGreaterThanOrEqual(6);
    expect(peak.busy).toBeGreaterThan(0);
    // Something says so out loud — the carousel's one row-level region, plus the product's own
    // price and stock line, which announce for themselves. How many regions each block owns is
    // that block's spec; what matters here is that the announcement reaches a real page at all.
    expect(peak.announced).toBeGreaterThanOrEqual(1);
    // …and it is gone once the refresh has answered, with the prerendered values still on screen.
    expect(visited.samples[visited.samples.length - 1]).toEqual(NOTHING);
    expect(visited.prices).toContain(formatMoney(42, 'ISK', MOCK_REGION.formatLocale));
    expect(visited.prices).toContain(formatMoney(68, 'ISK', MOCK_REGION.formatLocale));
  });

  /**
   * Two blocks over the same collection — the grid and a carousel below it — which is the shape the
   * deployed pages showed the duplicate in: different blocks are different lazily imported chunks,
   * so they register in different bursts, and until this round each burst asked the gateway about
   * the same seven products all over again.
   */
  it('asks about the collection page’s products once, however many blocks show them', async () => {
    const visited = await visit(collectionPage);
    // One request for the whole page, not one per burst — and asserted as the full log.
    expect(visited.requests).toEqual([
      '/catalog/v1/products/list?pageSize=7&filter=id:in:prod-ash-glaze-mug,' +
        'prod-cedar-serving-board,prod-flax-tea-towel,prod-stoneware-bowl,prod-brass-candle-holder,' +
        'prod-linen-napkin-set,prod-walnut-spoon',
    ]);
    expect(askedMoreThanOnce(visited.requests)).toEqual([]);
    expect(visited.warnings).toEqual([]);
    // Both blocks still draw the treatment and both end up showing the refreshed values: the block
    // that arrived second folds in the answer the first one's read had already brought back.
    const peak = peakOf(visited.samples);
    expect(peak.spinners).toBe(14); // seven cards in the grid, seven in the carousel, a price each
    expect(peak.busy).toBeGreaterThan(0);
    expect(peak.announced).toBe(2); // one row-level region per block
    expect(visited.samples[visited.samples.length - 1]).toEqual(NOTHING);
  });

  /**
   * Client-side navigation between two **prerendered** routes. Everything the destination needs is
   * in the build: Nuxt's own payload plugin loads `/products/<handle>/_payload.json` in
   * `router.beforeResolve` and writes it into `nuxtApp.static.data` before the page component
   * exists. A route resolution that reaches the gateway anyway is a resolution the build already
   * did — and it is visible, because the page renders its loading shell while it waits.
   *
   * The request log is asserted whole: the only reads a static navigation may make are the
   * destination page's own volatile refresh (the product's detail read, and one batched `id:in`
   * for the carousel's cards). A CMS read, or a read belonging to the collection page being left,
   * is a defect — the first says the route was resolved again, the second says a departing block
   * re-ran on the route change before it unmounted.
   */
  it('shows no loading state and asks nothing about the route when a card is clicked', async () => {
    const visited = await navigateFrom(collectionPage, async (page) => {
      await page.locator('#main a[href^="/products/"]').first().click();
    });
    // The premise: a real client-side navigation happened, to the product this spec is about.
    expect(visited.url).toBe(`${statics.origin}${productPage}`);
    expect(
      visited.samples.map((sample) => sample.text).filter((text) => text.includes(enUS.loading))
    ).toEqual([]);
    expect(visited.samples[visited.samples.length - 1]?.h1).toBe('Ash glaze mug');
    // The **whole** log. One read, and it is the product page's own volatile refresh: the detail
    // read `product-detail` makes for itself, because the id it shows is a *variant's* and the
    // batched `id:in` read cannot answer about it (`app/storefront/refresh.ts`). There is no
    // batched read beside it — the six cards on this page are products the collection page already
    // re-read a moment ago, and the refresher answers for a product once per page load, client
    // navigations included. The product page itself is not one of those answers: a result that
    // reads for itself is never satisfied by a batch (`app/storefront/refresh.ts`), because the
    // batch cannot answer the variant-level inventory this page's stock line is about.
    // Everything else the page shows came out of the payload Nuxt loaded for the route: no `/cms/`
    // read to resolve it, and nothing belonging to the collection page being left.
    expect(visited.requests).toEqual([
      `/catalog/v1/products/${PRODUCT_HANDLE}`,
      '/inventory/v1/stock/availability',
    ]);
    expect(askedMoreThanOnce(visited.requests)).toEqual([]);
    expect(visited.warnings).toEqual([]);
  });

  /**
   * A route the build does not know. The prerendered route list is shipped with the site (Nuxt's
   * app manifest), so "no such route" is an answer the browser already holds: the not-found shell
   * must appear at once, and the gateway must not be asked a single question to reach it.
   */
  it('answers an unknown route as not found at once, with no gateway call at all', async () => {
    const visited = await navigateFrom(collectionPage, async (page) => {
      await page.evaluate(() =>
        (
          window as unknown as {
            __eldraPush: (path: string) => Promise<unknown>;
          }
        ).__eldraPush('/products/does-not-exist')
      );
    });
    expect(visited.requests).toEqual([]);
    expect(
      visited.samples.map((sample) => sample.text).filter((text) => text.includes(enUS.loading))
    ).toEqual([]);
    // Within four samples — 200 ms — rather than after a round of gateway reads.
    const shown = firstSampleShowing(visited.samples, enUS.notFound.title);
    expect(shown).toBeGreaterThanOrEqual(0);
    expect(shown).toBeLessThan(4);
    expect(visited.warnings).toEqual([]);
  });

  /**
   * Every page Studio makes has a layout, and its header and footer are two of the layout's nodes.
   * The page's `<main>` is drawn between them, so they are landmarks and the skip link passes the
   * header, and it may not move a thing: taking it away again leaves every node where it was.
   */
  it.each([HOME_PAGE_PATH, productPage])(
    'draws the header and footer of %s beside <main>, and nothing moves for it',
    async (path) => {
      const page = await browser.newPage({ javaScriptEnabled: false });
      try {
        await page.goto(`${statics.origin}${path}`, { waitUntil: 'load' });
        expect(await page.getByRole('main').count()).toBe(1);
        expect(await page.getByRole('banner').count()).toBe(1);
        expect(await page.getByRole('contentinfo').count()).toBe(1);
        expect(await page.locator('main#main :is(header, footer)').count()).toBe(0);
        expect(await page.locator('main#main h1').count()).toBe(1);

        const moved = await page.evaluate(() => {
          const boxes = () =>
            [...document.querySelectorAll('[data-eldra-layout-node]')].map((node) => {
              const { x, y, width, height } = node.getBoundingClientRect();
              return [node.getAttribute('data-eldra-layout-node'), x, y, width, height].join(' ');
            });
          const before = boxes();
          const main = document.querySelector('main')!;
          main.replaceWith(...main.childNodes);
          const after = boxes();
          return { nodes: before.length, moved: before.filter((box, at) => box !== after[at]) };
        });
        expect(moved.nodes).toBeGreaterThan(3);
        expect(moved.moved).toEqual([]);

        await page.reload({ waitUntil: 'load' });
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        expect(
          await page.evaluate(() =>
            document.querySelector('main')!.contains(document.activeElement)
          )
        ).toBe(true);
      } finally {
        await page.close();
      }
    }
  );

  /**
   * The header's bag, on a generated site, in a real browser. Two reported defects meet here: "the
   * cart does not seem to work, it just redirects to /cart" (the bag named a path nothing in the
   * theme answered, so the catch-all asked the gateway for a CMS page called "cart", found none, and
   * the shopper got the not-found shell), and then that it redirected at all — a cart belongs in a
   * drawer over the page the shopper is reading.
   *
   * So this is the whole progression a generated page goes through, which only this spec can see:
   * the prerendered HTML carries the bag as a real `<a href="/cart">` and the theme's drawer closed
   * (a visitor with no JavaScript, and a reader who arrives before hydration, still have somewhere to
   * go); once hydrated the drawer is mounted and the bag is a `<button>` that opens it with no
   * navigation at all; and `/cart` is still a prerendered file that renders the cart page when the
   * router is sent there.
   *
   * The generated site's cart is empty — a prerender has no shopper's session — so the drawer shows
   * its empty state, and its filled footer (subtotal, Check out, View cart) is the block spec's
   * ground rather than this one's.
   */
  it('opens the hosted cart drawer from the header bag, with /cart still there behind it', async () => {
    // The file first: `/cart` is prerendered by name (`nuxt.config.ts`), so a static host has
    // something to serve for it. Without this the navigation below would still "work" in the
    // router while the deployed site answered 404.
    const prerendered = staticHtml('/cart');
    expect(prerendered).toContain(enUS.cart.emptyFallbackTitle);
    expect(prerendered).not.toContain('data-eldra-not-found');

    // The home page as a static host serves it: one closed drawer (the `open` attribute, never the
    // `open:flex` utility in its class list), and the bag still a link.
    const home = staticHtml(HOME_PAGE_PATH);
    // Exactly one cart drawer in the markup — its close button names it, where "Your cart" alone
    // would also match the empty state inside it.
    expect(home.match(/aria-label="Close Your cart"/g) ?? []).toHaveLength(1);
    expect(home).not.toMatch(/<dialog[^>]*\sopen[=\s>]/);
    expect(home).toContain('href="/cart"');

    const page = await browser.newPage();
    const warnings: string[] = [];
    page.on('console', (message) => {
      const text = message.text();
      if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
        warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
      }
    });
    page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
    try {
      await page.goto(`${statics.origin}${HOME_PAGE_PATH}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(CATALOG_DELAY_MS + 1500);
      gateway.reset();

      // Hydrated: the drawer is mounted, so the bag swapped from a link to a button (`drawerAvailable`
      // in `app/storefront/cart.ts`). The swap happens *after* hydration, which is why `warnings`
      // below must still be empty — a mismatch would mean the server and the first client render
      // disagreed.
      const bag = page.locator('header button[aria-label^="Cart"]');
      await bag.waitFor({ state: 'visible', timeout: 5000 });
      expect(await page.locator('header a[href="/cart"]').count()).toBe(0);

      await bag.click();
      const opened = await page.evaluate(() => {
        const open = [...document.querySelectorAll('dialog[open]')];
        return {
          count: open.length,
          title: open[0]?.querySelector('[data-part="title"]')?.textContent ?? '',
          text: (open[0] as HTMLElement | undefined)?.innerText ?? '',
          path: location.pathname,
        };
      });
      // One drawer, it is the cart, and the shopper is still on the page they were reading.
      expect(opened.count).toBe(1);
      expect(opened.title).toContain(enUS.cart.title);
      expect(opened.text).toContain(enUS.cart.emptyFallbackTitle);
      expect(opened.path).toBe(HOME_PAGE_PATH);
      // Opening the cart asks the gateway nothing: the cart is the shopper's own session state.
      expect(gateway.requests.filter((request) => request.startsWith('/cms/'))).toEqual([]);

      // Esc closes the top dialog and hands focus back to the bag that opened it.
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      expect(await page.locator('dialog[open]').count()).toBe(0);
      expect(
        await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
      ).toMatch(/^Cart/);

      // And the deep link is still a real route: a client-side navigation to it renders the
      // prerendered cart page, not the not-found shell.
      await page.evaluate(() =>
        (window as unknown as { __eldraPush: (path: string) => Promise<unknown> }).__eldraPush(
          '/cart'
        )
      );
      await page.waitForURL(`${statics.origin}/cart`);
      await page.waitForTimeout(500);
      const settled = await page.evaluate(() => ({
        h1: document.querySelector('main#main h1')?.textContent?.trim() ?? '',
        text: document.body.innerText,
      }));
      expect(settled.h1).toContain(enUS.cart.title);
      expect(settled.text).toContain(enUS.cart.emptyFallbackTitle);
      expect(settled.text).not.toContain(enUS.notFound.title);
      // A code route: the gateway is never asked to resolve it.
      expect(gateway.requests.filter((request) => request.startsWith('/cms/'))).toEqual([]);
      expect(warnings).toEqual([]);
    } finally {
      await page.close();
    }
  });

  /** A campaign mail's link, through `@eldrajs/theme-nuxt`'s capture and the SDK's cart add, on a generated site. */
  it('credits the cart to the campaign the visitor landed from, once they agree', async () => {
    const campaignId = '0b9f8a52-3c1d-4e6f-9a7b-2c4d6e8f0a1b';
    const attribution = {
      campaignId,
      utmSource: 'eldra',
      utmMedium: 'email',
      utmCampaign: 'haustutsala',
    };
    const page = await browser.newPage();
    try {
      await page.goto(
        `${statics.origin}${productPage}?utm_source=eldra&utm_medium=email&utm_campaign=haustutsala` +
          `&utm_id=${campaignId}&gclid=not-kept`,
        { waitUntil: 'domcontentloaded' }
      );
      await page.waitForTimeout(CATALOG_DELAY_MS + 1500);
      const kept = () => page.evaluate(() => localStorage.getItem('eldra.campaignAttribution'));
      expect(await kept(), 'nothing is kept before the visitor agrees').toBeNull();
      const answer = (granted: boolean) =>
        page.evaluate((value) => {
          (
            window as Window & { eldraCampaignAttributionConsent?: boolean }
          ).eldraCampaignAttributionConsent = value;
          window.dispatchEvent(new Event('eldra:campaign-attribution-consent'));
        }, granted);
      await answer(true);
      const stored = await kept();
      expect(JSON.parse(stored ?? 'null')).toMatchObject({ ...attribution, consented: true });
      expect(stored).not.toContain('gclid');

      gateway.reset();
      await page.locator('main button[type="submit"]', { hasText: 'Add to cart' }).first().click();
      await expect.poll(() => gateway.cartAdds.length, { timeout: 5000 }).toBe(1);
      expect(gateway.cartAdds[0]).toMatchObject({
        productId: expect.any(String),
        variantId: `var-${PRODUCT_HANDLE}`,
        attribution,
      });

      await answer(false);
      expect(await kept(), 'withdrawing removes it').toBeNull();
      await page.locator('main button[type="submit"]', { hasText: 'Add to cart' }).first().click();
      await expect.poll(() => gateway.cartAdds.length, { timeout: 5000 }).toBe(2);
      expect(gateway.cartAdds[1]).not.toHaveProperty('attribution');
    } finally {
      await page.close();
    }
  });

  /**
   * **A reload with a cart already in the browser.**
   *
   * Shopper state never reaches a prerendered file: the build has no browser, so every generated
   * page says "Cart, empty" and nothing on it is waiting for a cart. A returning shopper's browser
   * does have one — `@eldrajs/sdk`'s `createCartSession` keeps the cart id in `localStorage` — and
   * the cart store reads it, and asks for the cart, during the storefront plugin's `setup`, which
   * runs *before* the app hydrates. So for the whole width of that request the cart is `pending`,
   * and anything that renders `cart.pending` without a mount gate renders the first client frame
   * differently from the file Nuxt is hydrating: one `Hydration completed but contains mismatches`,
   * and Vue re-renders that subtree from scratch.
   *
   * That is what this measures, and it is why the product page is the one it measures it on: the
   * home page carries the header, whose count is gated on mount already, and nothing else that
   * reads the cart — so it was silent while the product page (whose Add to cart button and sticky
   * bar both took their busy state straight from `cart.pending`) warned on every reload. Both are
   * asserted, the home page as the control that says the harness would have noticed either way.
   *
   * Only a real generate, served the way the host serves it and hydrated by Nuxt itself, can see
   * this: a mounted spec never hydrates against a server-rendered string, and a `renderSsr` spec
   * has no `localStorage` and no plugin running before the first client render.
   */
  describe('a reload with a cart already in the browser', () => {
    /** The settled header bag, plus everything `visit` already collects. */
    async function visitWithCart(path: string): Promise<{ warnings: string[]; cartLabel: string }> {
      gateway.reset();
      const page = await browser.newPage();
      const warnings: string[] = [];
      page.on('console', (message) => {
        const text = message.text();
        if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
          warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
        }
      });
      page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
      try {
        // Before any script of the page runs, which is what makes this a *reload* with a cart
        // rather than a cart added on this visit.
        await page.addInitScript(
          ([key, id]) => window.localStorage.setItem(key as string, id as string),
          ['eldra.cartId', SEEDED_CART_ID]
        );
        await page.goto(`${statics.origin}${path}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(CATALOG_DELAY_MS + CART_DELAY_MS + 1500);
        return {
          warnings,
          cartLabel: await page.evaluate(
            () =>
              document.querySelector('header [aria-label^="Cart"]')?.getAttribute('aria-label') ??
              ''
          ),
        };
      } finally {
        await page.close();
      }
    }

    it('says nothing about hydration on a product page, and restores the count after', async () => {
      // The file itself: no cart of anyone's in it.
      expect(staticHtml(productPage)).toContain(enUS.header.cartEmpty);

      const visited = await visitWithCart(productPage);

      expect(visited.warnings).toEqual([]);
      // ...and the restored cart arrives as an ordinary update once the read lands.
      expect(visited.cartLabel).toBe(
        enUS.header.cartMany.replace('{count}', String(SEEDED_CART_QUANTITY))
      );
    });

    it('says nothing on the home page either, the control', async () => {
      const visited = await visitWithCart(HOME_PAGE_PATH);

      expect(visited.warnings).toEqual([]);
      expect(visited.cartLabel).toBe(
        enUS.header.cartMany.replace('{count}', String(SEEDED_CART_QUANTITY))
      );
    });
  });

  /**
   * The facets a visitor arrives with, on a generated page.
   *
   * `app/storefront/facets.ts` filters the gateway's results, and the block reads `price` off the
   * storefront route — and none of that reached a deployed site, because on a
   * prerendered page the URL's query is not in the route the block is built under. Nuxt hydrates a
   * prerendered route under the **payload's** path (`hasDeferredRoute` in its own router plugin:
   * the query arrives only after `app:suspense:resolve`), so the block seeded its filter state from
   * an empty query, kept it forever, and the page stayed exactly as the build wrote it: all seven
   * products, "7 products", both price inputs blank, and not one catalog request but the volatile
   * batch.
   *
   * Both halves are asserted here rather than in a mounted spec, because a mounted spec hands the
   * block a route object with the filters already on it — which is precisely the thing that does
   * not happen on a generated page.
   */
  describe('collection facets from the URL', () => {
    /** 42, 52 and 44 of the seven — the prices `test/support/mockGateway.ts` seeds. The range is
     *  in major units, so it reads the same whatever the store's currency is. */
    const IN_RANGE = ['Ash glaze mug', 'Brass candle holder', 'Linen napkin set'];
    /** The seven products' own span (18–68), which is what the unfiltered thumbs sit at. */
    const SPAN = ['18', '68'];

    it('renders the filtered set on a hard load, with the range in the inputs', async () => {
      const visited = await visitCollection(`${collectionPage}/?price=40-60`);

      expect(visited.grid.titles).toEqual(IN_RANGE);
      expect(visited.grid.count).toBe(enUS.grid.nProducts.replace('{count}', '3'));
      expect(visited.grid.price).toEqual(['40', '60']);
      // The build's payload holds the *unfiltered* result, so a filtered view has to read live —
      // under a key of its own (the filters are part of it), which is what makes it miss the
      // payload rather than silently reuse it. The range goes out as the endpoint's own
      // `minPrice`/`maxPrice` (minor units, and this store sells in krónur, which have none), and
      // `facets=true` is what fills the panel's groups.
      const read = visited.requests.find((request) =>
        request.startsWith(`/catalog/v1/collections/${COLLECTION_HANDLE}/products`)
      );
      expect(read).toBeDefined();
      const sent = new URL(read!, statics.origin).searchParams;
      expect(sent.get('minPrice')).toBe('40');
      expect(sent.get('maxPrice')).toBe('60');
      expect(sent.get('facets')).toBe('true');
      // The server rendered the unfiltered page; the client applies the query after mounting, so
      // the first paint is still the server's and Vue has nothing to complain about.
      expect(visited.warnings).toEqual([]);
      expect(visited.served).toBe(`${statics.origin}${collectionPage}/?price=40-60`);
      expect(visited.url).toBe(`${statics.origin}${collectionPage}?price=40-60`);
    });

    it('re-reads and re-renders when the query changes under the block', async () => {
      gateway.reset();
      const page = await browser.newPage();
      const warnings: string[] = [];
      page.on('console', (message) => {
        const text = message.text();
        if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
          warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
        }
      });
      page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
      try {
        await page.goto(`${statics.origin}${collectionPage}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(CATALOG_DELAY_MS + 1500);
        const before = await readGrid(page);
        expect(before.titles).toHaveLength(7);
        expect(before.price).toEqual(SPAN);

        gateway.reset();
        await page.evaluate(
          (to) =>
            (window as unknown as { __eldraPush: (path: string) => Promise<unknown> }).__eldraPush(
              to
            ),
          `${collectionPage}?price=40-60`
        );
        await page.waitForTimeout(CATALOG_DELAY_MS + 2500);

        const after = await readGrid(page);
        expect(after.titles).toEqual(IN_RANGE);
        expect(after.count).toBe(enUS.grid.nProducts.replace('{count}', '3'));
        expect(after.price).toEqual(['40', '60']);
        const requests = gateway.requests.map((request) => decodeURIComponent(request));
        expect(
          requests.some((request) =>
            request.startsWith(`/catalog/v1/collections/${COLLECTION_HANDLE}/products`)
          )
        ).toBe(true);
        expect(page.url()).toBe(`${statics.origin}${collectionPage}?price=40-60`);
        expect(warnings).toEqual([]);
      } finally {
        await page.close();
      }
    });
  });

  /**
   * **Live values the router swapped in** (WS-1528, WS-1725), on Nuxt's own hydration. The site
   * router serves a prerendered page with the current prices in its money markers' text, a state
   * marker's `data-eldra-state` changed and nothing else, and `window.__ELDRA_DATA__` at the end of
   * `<head>`. Here `page.route` plays the router over the generated file: every amount as built,
   * one product sold out since the build.
   *
   * The first client render has to be the in-stock markup the router served — Vue said "Hydration
   * completed but contains mismatches" on every such page while it took `available: false` before
   * hydrating — and the sold-out state arrives right after, from the values the page already has:
   * no catalogue read, no `/_eldra/live` read.
   */
  describe('live values the router swapped in', () => {
    const MARKER = /<[^>]*\sdata-eldra-live="(product|variant):([^":]+):(\w+)"[^>]*>/g;

    /**
     * The router's answer for every product the page marks a price for, the first product it marks
     * availability for sold out — with, on a product page, that product's variant (the stock line's
     * `variant:<id>:stock` marker, the one variant a page marks) out of stock.
     */
    function liveFor(html: string): { soldOut: string; variants: string[]; script: string } {
      const currency = /\sdata-eldra-currency="([A-Z]{3})"/.exec(html)?.[1];
      expect(currency).toBeDefined();
      const product: Record<string, Record<string, unknown>> = {};
      const variants: string[] = [];
      let soldOut: string | undefined;
      for (const [tag, kind, id, field] of html.matchAll(MARKER)) {
        if (kind === 'variant' && field === 'stock') variants.push(id!);
        if (kind !== 'product') continue;
        if (field === 'available') soldOut ??= id;
        const minor = /\sdata-eldra-minor="(\d+)"/.exec(tag)?.[1];
        if (minor === undefined || (field !== 'minPrice' && field !== 'price')) continue;
        const amount = Number(minor);
        product[id!] ??= { minPrice: amount, maxPrice: amount, available: true, currency };
        if (field === 'price') product[id!]!.price = amount;
      }
      expect(soldOut).toBeDefined();
      const gone = product[soldOut!];
      expect(gone).toBeDefined();
      gone!.available = false;
      const variant = Object.fromEntries(
        variants.map((id) => [
          id,
          { price: gone!.price ?? gone!.minPrice, available: false, stock: 'out', currency },
        ])
      );
      const data = { gen: 1, currency, values: { product, variant } };
      return {
        soldOut: soldOut!,
        variants,
        script: `<script>window.__ELDRA_DATA__=${JSON.stringify(data)}</script>`,
      };
    }

    /** The router's rewrite: the sold-out product's state markers change, and nothing else. */
    function served(html: string, live: ReturnType<typeof liveFor>): string {
      return html
        .replace(MARKER, (tag: string, kind: string, id: string, field: string) => {
          if (kind === 'product' && id === live.soldOut && field === 'available') {
            return tag.replace('data-eldra-state="true"', 'data-eldra-state="false"');
          }
          if (kind === 'variant' && live.variants.includes(id) && field === 'stock') {
            return tag.replace(/data-eldra-state="\w+"/, 'data-eldra-state="out"');
          }
          return tag;
        })
        .replace('</head>', `${live.script}</head>`);
    }

    it.each([
      ['a collection page’s card', collectionPage, enUS.ui.soldOut],
      ['a product page', productPage, enUS.product.notifyMe],
    ])(
      'hydrates %s sold out since the build as built, then shows it sold out',
      async (_name, path, soldOutText) => {
        const live = liveFor(staticHtml(path));
        const { soldOut } = live;
        gateway.reset();
        const page = await browser.newPage();
        const warnings: string[] = [];
        const liveReads: string[] = [];
        page.on('console', (message) => {
          const text = message.text();
          if (/hydrat|mismatch/i.test(text) || message.type() === 'error') {
            warnings.push(`${message.type()}: ${text.slice(0, 200)}`);
          }
        });
        page.on('pageerror', (error) => warnings.push(`pageerror: ${error.message.slice(0, 200)}`));
        await page.route(
          (url) => url.pathname.startsWith('/_eldra/live/'),
          async (route) => {
            liveReads.push(route.request().url());
            await route.fulfill({ status: 404 });
          }
        );
        // The served URL itself: the host's 308 to the slash is the static server's, as ever.
        await page.route(`${statics.origin}${path}/`, async (route) => {
          const response = await route.fetch();
          await route.fulfill({ response, body: served(await response.text(), live) });
        });
        try {
          await page.goto(`${statics.origin}${path}/`, { waitUntil: 'domcontentloaded' });
          const marked = `[data-eldra-live="product:${soldOut}:available"]`;
          await page.waitForFunction(
            ([selector, text]) =>
              [...document.querySelectorAll(selector!)].some((node) =>
                (node.textContent ?? '').includes(text!)
              ),
            [marked, soldOutText],
            { timeout: 5000 }
          );
          await page.waitForTimeout(CATALOG_DELAY_MS + 500);
          const states = await page.evaluate(
            (selector) =>
              [...document.querySelectorAll(selector)].map((node) =>
                node.getAttribute('data-eldra-state')
              ),
            marked
          );
          expect(states.length).toBeGreaterThan(0);
          expect(new Set(states)).toEqual(new Set(['false']));
          // A product page's stock line, sold out too.
          for (const variant of live.variants) {
            expect(
              await page.getAttribute(
                `[data-eldra-live="variant:${variant}:stock"]`,
                'data-eldra-state'
              )
            ).toBe('out');
          }
          expect(warnings).toEqual([]);
          // Nothing read: the values were in the document.
          expect(gateway.requests.filter((request) => request.startsWith('/catalog/'))).toEqual([]);
          expect(liveReads).toEqual([]);
        } finally {
          await page.close();
        }
      }
    );
  });
  /**
   * **A click onto a page the router refuses is loaded in full** (WS-1994, `@eldrajs/theme-nuxt`'s
   * `audienceGuard.ts`). A click is Nuxt's own navigation: it asks only for the page's
   * `_payload.json`, which the site's router refuses a signed-out visitor with a 401, and Nuxt then
   * rendered the page anyway. Only a generated site has Nuxt's own payload guard, its prefetches and
   * the module's guard registered in their real order, which is what the guard depends on: it reads
   * the answer to Nuxt's own fetch and sends nothing of its own. `page.route` plays the router.
   */
  it('loads a page whose payload the router refused in full, and lets a served one through', async () => {
    const page = await browser.newPage();
    const payloads: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('_payload.json')) payloads.push(new URL(request.url()).pathname);
    });
    await page.route(
      (url) => url.pathname === '/account/_payload.json',
      (route) => route.fulfill({ status: 401, headers: { 'cache-control': 'no-store' } })
    );
    const navigate = (path: string) =>
      page.evaluate((to) => {
        const host = document.querySelector('#__nuxt') as unknown as {
          __vue_app__: {
            config: { globalProperties: { $router: { push(to: string): Promise<unknown> } } };
          };
        };
        void host.__vue_app__.config.globalProperties.$router.push(to);
      }, path);
    const hydrated = () =>
      page.waitForFunction(() => {
        const host = document.querySelector('#__nuxt') as unknown as {
          __vue_app__?: { $nuxt?: { isHydrating?: boolean } };
        } | null;
        return host?.__vue_app__?.$nuxt?.isHydrating === false;
      });
    try {
      await page.goto(`${statics.origin}/`, { waitUntil: 'load' });
      await hydrated();
      await page.evaluate(() => {
        (window as unknown as Record<string, unknown>).__sameDocument = true;
      });

      // A served page stays a client navigation: the same document, one payload fetched.
      await navigate('/products');
      await page.waitForURL(/\/products\/?$/);
      await page.waitForFunction(() => document.querySelector('h1') !== null);
      expect(
        await page.evaluate(() => (window as unknown as Record<string, unknown>).__sameDocument)
      ).toBe(true);
      expect(payloads).toContain('/products/_payload.json');

      // A refused one is a new document, at the page's own address, as a reload would be.
      const reload = page.waitForEvent('load');
      await navigate('/account');
      await reload;
      await page.waitForURL(/\/account\/?$/);
      expect(
        await page.evaluate(() => (window as unknown as Record<string, unknown>).__sameDocument)
      ).toBeUndefined();
      expect(payloads.filter((path) => path === '/account/_payload.json').length).toBeGreaterThan(
        0
      );
    } finally {
      await page.close();
    }
  });
});
