import { execa } from 'execa';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DRAFT_MARKER,
  isSiteFilteredRead,
  isSiteScopedRead,
  startMockGateway,
  TEMPLATE_HEADER_NODE_ID,
} from './mockGateway';

const fixtureDir = fileURLToPath(new URL('./fixtures/basic', import.meta.url));
const nuxi = fileURLToPath(new URL('../node_modules/.bin/nuxi', import.meta.url));
const moduleVersion = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;
let gateway: Awaited<ReturnType<typeof startMockGateway>>;
let buildOutput = '';

describe('theme-nuxt nuxi generate', () => {
  beforeAll(async () => {
    gateway = await startMockGateway();
    rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
    rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
    const built = await execa(nuxi, ['generate'], {
      cwd: fixtureDir,
      env: {
        ELDRA_GATEWAY_URL: gateway.url,
        ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        ELDRA_BUILD_TARGET: 'preview',
      },
      timeout: 300_000,
      all: true,
    });
    buildOutput = built.all ?? '';
  }, 360_000);

  afterAll(async () => {
    await new Promise<void>((resolve, reject) =>
      gateway.server.close((error) => (error ? reject(error) : resolve()))
    );
  });

  const output = (path: string) => join(fixtureDir, '.output', 'public', path);

  it('prerenders home and about routes discovered through pagination contract', () => {
    expect(existsSync(output('index.html'))).toBe(true);
    expect(existsSync(output('about/index.html'))).toBe(true);
    expect(existsSync(output('slotted/index.html'))).toBe(true);
    expect(existsSync(output('control/index.html'))).toBe(true);
    expect(existsSync(output('bad/index.html'))).toBe(true);
    expect(existsSync(output('articles/hello-dynamic/index.html'))).toBe(true);
    expect(existsSync(output('articles/code-owned/index.html'))).toBe(true);
    expect(gateway.requests.some((request) => request.includes('pageSize=100'))).toBe(true);
  });

  /**
   * **WS-406: a shared list is read once per locale for the whole build, not once per route.** The
   * fixture prerenders many routes (each path in two locales, plus every `_payload.json`), and each
   * resolves against the page and route-template lists; those reads used to repeat per route.
   */
  it('reads the page and route-template lists once per locale, not once per route', () => {
    const listReads = (schema: string) =>
      gateway.requests
        .filter(
          (request) =>
            request.startsWith(`/cms/v1/schema/${schema}/entry?`) &&
            request.includes('pageSize=100') &&
            request.includes('depth=0')
        )
        .map((request) => new URL(request, 'http://gateway.test').searchParams.get('locale') ?? '');
    // The module's own route discovery reads the page list once (default locale); the prerender
    // then reads each list exactly once per locale served (`is` at `/`, `en-US` under a prefix).
    expect(listReads('page').sort()).toEqual(['en-US', 'is', 'is']);
    expect(listReads('route-template').sort()).toEqual(['en-US', 'is', 'is']);
  });

  it('logs the shared-read counts once at the end of the prerender', () => {
    const lines = buildOutput.split('\n').filter((line) => line.includes('prerender shared reads'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/: \d+ made, \d+ avoided$/);
  });

  /**
   * **Each public read once per build (WS-1935).** Every route, locale and currency copy reads the
   * same product, route template and lists; the build's read cache answers the repeats, so the
   * gateway sees each distinct read once and the log says how many were answered from memory.
   */
  it('reads each identical public gateway URL once, and logs the read cache counts', () => {
    const lines = buildOutput.split('\n').filter((line) => line.includes('prerender read cache'));
    expect(lines).toHaveLength(1);
    const counts = /: (\d+) gateway reads, (\d+) answered from the build's cache$/.exec(lines[0]!);
    expect(counts).not.toBeNull();
    expect(Number(counts![2])).toBeGreaterThan(0);
    // The product page is rendered four times (two locales, each with a EUR copy) from one read
    // per locale: the default page's and the copy's are the same URL.
    expect(
      gateway.requests.filter((request) => request === '/catalog/v1/products/merino-crew?locale=is')
    ).toHaveLength(1);
  });

  /**
   * **Every content path, once per locale.** The organisation serves `is` at `/` and `en-US` under
   * a prefix (`test/mockGateway.ts`), so each path the discovery pass found has to exist twice —
   * static pages, the dynamic article, and the catalog-backed product alike. If the fan-out ever
   * stops happening, a static host answers 404 for every prefixed URL on the site while the app
   * would have rendered them perfectly, and nothing but a generate run can see it.
   */
  it('prerenders every content path once per locale', () => {
    for (const path of [
      'index.html',
      'about/index.html',
      'articles/hello-dynamic/index.html',
      'products/merino-crew/index.html',
    ]) {
      expect(existsSync(output(path)), path).toBe(true);
      expect(existsSync(output(join('en-US', path))), `en-US/${path}`).toBe(true);
    }

    // The default locale lives at `/` only. `/is/...` is never generated, so a visitor who types
    // it gets the honest 404 a path with no content behind it should give — not a second copy of
    // the site competing with the canonical one.
    expect(existsSync(output('is/index.html'))).toBe(false);

    // A code-owned route is Nuxt's own page, not content: prefixing it would name a path the code
    // route does not match.
    expect(existsSync(output('en-US/articles/code-owned/index.html'))).toBe(false);
  });

  /**
   * **A prefixed page is the same document in another language**, read with that locale and nothing
   * else changed: one document, one slug, a `locale` on every read.
   */
  it('reads a prefixed route’s content in that locale', () => {
    expect(gateway.requests).toContain('/catalog/v1/products/merino-crew?locale=en-US');
    expect(
      gateway.requests.some((request) =>
        request.startsWith('/cms/v1/schema/article/entry/unique/slug/hello-dynamic?locale=en-US')
      )
    ).toBe(true);
    // The prefix is not part of the slug the gateway is asked for.
    expect(gateway.requests.some((request) => request.includes('en-US%2F'))).toBe(false);
    expect(gateway.requests.some((request) => request.includes('/en-US/'))).toBe(false);

    const prefixed = readFileSync(output('products/merino-crew/index.html'), 'utf8');
    expect(prefixed).toContain('Product: Merino crew');
  });

  /**
   * `<html lang>` and the `hreflang` set are the module's, not a theme's: the fixture theme's
   * `app.vue` is `<NuxtPage />` and nothing else, so anything in the head here was written by the
   * runtime plugin.
   */
  it('writes the document language and an hreflang alternate per locale', () => {
    const home = readFileSync(output('index.html'), 'utf8');
    const prefixed = readFileSync(output('en-US/index.html'), 'utf8');

    expect(home).toMatch(/<html[^>]*\slang="is"/);
    expect(prefixed).toMatch(/<html[^>]*\slang="en-US"/);

    // Both spellings of the page name the same pair, so either one tells a crawler about the
    // other — and `x-default` names the unprefixed path, which is the one with no language in it.
    for (const html of [home, prefixed]) {
      expect(html).toContain('rel="alternate" hreflang="is" href="/"');
      expect(html).toContain('rel="alternate" hreflang="en-US" href="/en-US"');
      expect(html).toContain('rel="alternate" hreflang="x-default" href="/"');
    }

    const about = readFileSync(output('en-US/about/index.html'), 'utf8');
    expect(about).toContain('rel="alternate" hreflang="is" href="/about"');
    expect(about).toContain('rel="alternate" hreflang="en-US" href="/en-US/about"');
  });

  /**
   * The locales reach the artifact the same way the currency does, so the browser knows the set
   * without a request — which is what the language switcher's options are built from.
   */
  it('bakes the organisation’s locales into the prerendered runtime config', () => {
    for (const page of ['index.html', 'en-US/index.html']) {
      expect(readFileSync(output(page), 'utf8')).toContain('locales:{default:"is"');
    }
  });

  /**
   * The regional format reaches the artifact on the same terms — and on the English pages too:
   * it is the organisation's, not the content locale's, so `/en-US/` formats in `is-IS` as well.
   */
  it('bakes the organisation’s regional format into the prerendered runtime config', () => {
    for (const page of ['index.html', 'en-US/index.html']) {
      expect(readFileSync(output(page), 'utf8')).toContain(
        'region:{countryCode:"IS",formatLocale:"is-IS",timeZone:"Atlantic/Reykjavik"}'
      );
    }
  });

  /**
   * The store's currency is read once, at build, and baked into every prerendered page's runtime
   * config — the whole reason it is read there and not in the browser. A theme formats its prices
   * from this, so a static page that shipped without it would render every amount bare and then
   * reflow once the client learned what the store sells in.
   */
  it('bakes the store’s currency into the prerendered runtime config', () => {
    expect(
      gateway.requests.some((request) =>
        request.startsWith('/organization/v1/3fa85f64-5717-4562-b3fc-2c963f66afa6')
      )
    ).toBe(true);

    for (const page of ['index.html', 'about/index.html', 'products/merino-crew/index.html']) {
      expect(readFileSync(output(page), 'utf8')).toContain('commerce:{currency:"ISK"');
    }
  });

  /**
   * The theme's own `i18n/*.json` catalogue (`test/fixtures/basic/i18n/`, `en-US.json` +
   * `is-IS.json`) merged with the mock gateway's `/site/v1/theme-messages` response
   * (`test/mockGateway.ts`) and resolved over the organisation's locales (`is`/`en-US` —
   * `test/mockGateway.ts`'s `/organization/v1/` fixture). `virtual:eldra/messages` carries the
   * result into `@eldrajs/theme-nuxt`'s runtime plugin (`context.messages`), which is what bakes
   * it into the client bundle under `.output/public/_nuxt/` — there is no prerendered page markup
   * to read it off yet (nothing in the fixture theme consumes `context.messages`; the starter's own
   * `vue-i18n` wiring is a separate piece of work), so this reads the built JS directly, the same
   * artifact a live site would ship to the browser.
   */
  it('serves the merged theme-message catalogue on context.messages via virtual:eldra/messages', () => {
    const chunksDir = output('_nuxt');
    const bundle = readdirSync(chunksDir)
      .filter((name) => name.endsWith('.js') || name.endsWith('.mjs'))
      .map((name) => readFileSync(join(chunksDir, name), 'utf8'))
      .join('\n');

    // The manifest's own, unmerged default ("Welcome") still rides along elsewhere in the bundle
    // (the whole manifest object is imported for other reasons too), so the proof is the shape of
    // the *resolved* catalogue specifically, not merely the presence of one overridden string:
    // en-US's key is the platform's override, and "is" — the organisation's default locale, a tag
    // the theme ships no i18n/ file for at all — was added whole by the merge, not left out.
    expect(bundle).toMatch(
      /defaultLocale:`is`,locales:\{"en-US":\{"banner\.welcome":`Welcome \(overridden\)`\},is:\{"banner\.welcome":`Pallborð velkomin \(override\)`\}\}/
    );
  });

  it('prerenders and renders a catalog-backed route template from the public catalog', () => {
    expect(existsSync(output('products/merino-crew/index.html'))).toBe(true);
    // Only active products get a route: the archived one the list endpoint
    // would serve unfiltered must not have been generated.
    expect(existsSync(output('products/retired-tee/index.html'))).toBe(false);

    const product = readFileSync(output('products/merino-crew/index.html'), 'utf8');
    expect(product).toContain('Product: Merino crew');
    expect(product).toContain('data-eldra-template-block="product-hero"');

    // The catalog read replaces the CMS entry read entirely: the product came
    // from the public catalog endpoint, and no CMS schema was consulted for it.
    expect(gateway.requests).toContain('/catalog/v1/products/merino-crew?locale=is');
    expect(
      gateway.requests.some((request) => request.startsWith('/catalog/v1/products/list?'))
    ).toBe(true);
    expect(gateway.requests.some((request) => request.includes('/schema/catalog%3Aproduct/'))).toBe(
      false
    );
  });

  it('renders dynamic templates and preserves native code-route precedence', () => {
    const dynamic = readFileSync(output('articles/hello-dynamic/index.html'), 'utf8');
    expect(dynamic).toContain('Article: Dynamic article heading');
    expect(dynamic).toContain('Static dynamic-page subheading');
    expect(dynamic).toContain('data-eldra-template-block="article-hero"');
    expect(dynamic).toContain('data-eldra-block="77777777-7777-4777-8777-777777777777"');
    expect(dynamic).toContain('data-eldra-schema="hero"');

    const codeOwned = readFileSync(output('articles/code-owned/index.html'), 'utf8');
    expect(codeOwned).toContain('Code-owned route wins');
    expect(codeOwned).not.toContain('CMS content must not render');
    expect(gateway.requests).not.toContain(
      '/cms/v1/schema/article/entry/unique/slug/code-owned?locale=is&depth=3'
    );
  });

  it('renders a route template whose reusable placement arrived pre-expanded, leaking nothing', () => {
    // The public route-template read is expanded and redacted the way a public
    // page read is: the placement is gone, the component's container and block
    // are ordinary layout nodes, and no component/site identity exists to leak.
    // So the header must render beside the template's own block, and the
    // prerendered payload must carry no projection — the assertion the static
    // pages above already make, now on a template route as well.
    const dynamic = readFileSync(output('articles/hello-dynamic/index.html'), 'utf8');
    expect(dynamic).toContain('Shared template header');
    expect(dynamic).toContain('data-eldra-layout-node="article-shared-header"');
    expect(dynamic).toContain(`data-eldra-layout-node="${TEMPLATE_HEADER_NODE_ID}"`);
    expect(dynamic).toContain('data-eldra-block="99999999-9999-4999-8999-999999999999"');
    // Public output carries no placement identity, exactly as a public page.
    expect(dynamic).not.toContain('data-eldra-reusable-placement');
    expect(dynamic).not.toContain('data-eldra-invalid-layout');
    // …and the template's own bound block still renders beside it.
    expect(dynamic).toContain('Article: Dynamic article heading');

    const payload = readFileSync(output('articles/hello-dynamic/_payload.json'), 'utf8');
    expect(payload).not.toContain('reusableComponentProjection');
    expect(payload).not.toContain('componentId');
  });

  it('generates declared slot content with fallback, no markers, and fail-closed invalid layouts', () => {
    const slotted = readFileSync(output('slotted/index.html'), 'utf8');
    const control = readFileSync(output('control/index.html'), 'utf8');
    const bad = readFileSync(output('bad/index.html'), 'utf8');
    const staticPages = [
      readFileSync(output('index.html'), 'utf8'),
      readFileSync(output('about/index.html'), 'utf8'),
      slotted,
      control,
      bad,
      readFileSync(output('200.html'), 'utf8'),
      readFileSync(output('404.html'), 'utf8'),
    ].join('');

    // 1. Exact DOM parity with the theme-vue slot tests: the cta child block
    // renders inside the [data-eldra-slot-id="actions"] wrapper. The wrapper
    // carries the child entry id; the nested block wrapper carries the child
    // schema annotation.
    expect(slotted).toContain('data-eldra-layout-node="slotted-hero"');
    expect(slotted).toContain('data-eldra-block="55555555-5555-4555-8555-555555555555"');
    expect(slotted).toContain('data-eldra-layout-node="slotted-cta"');
    expect(slotted).toMatch(
      /data-eldra-slot-id="actions"[^>]*data-eldra-block="66666666-6666-4666-8666-666666666666"[^>]*>[\s\S]*?data-eldra-schema="cta"/
    );
    expect(slotted).toContain('Shop now');
    expect(slotted).not.toContain('data-eldra-slot-fallback');

    // 2. The empty-slot control page renders the block's fallback markup, with
    // no slot wrapper at all.
    expect(control).toContain('data-eldra-slot-fallback');
    expect(control).toContain('Default action');
    expect(control).not.toContain('data-eldra-slot-id');

    // 3. Slot markers are editor-only: none may appear anywhere in static output.
    expect(staticPages).not.toContain('data-eldra-slot-marker');

    // 4. The slot-descendant entry reached the renderer through the depth
    // pipeline: the gateway records every entry id it serves, and the cta
    // child must be among them. Block entries are inlined in the page document
    // by design (there is no per-block HTTP fetch), so the served-entry record
    // is the gateway-side proof; the layout-driven projection that keeps the
    // child is covered by the runtime draft-overlay tests.
    expect([...gateway.servedEntryIds]).toContain('66666666-6666-4666-8666-666666666666');

    // 5. A slot id the fixture manifest does not declare fails closed: the
    // invalid-layout div replaces the whole tree, with no partial slot content.
    expect(bad).toContain('data-eldra-invalid-layout');
    expect(bad).not.toContain('data-eldra-slot-id');
    expect(bad).not.toContain('Shop now');
  });

  it('keeps a breakpoint-hidden node in the artifact, hidden by CSS and unmarked', () => {
    const html = readFileSync(output('index.html'), 'utf8');
    // `visible: { normal: true, tablet: false, mobile: true }`: tablet only.
    expect(html).toContain('data-eldra-hidden="tablet"');
    const cls = `eldra-layout-${createHash('sha256').update('secondary-hero').digest('hex')}`;
    expect(html).toContain(`.${cls}:not([data-eldra-edit-mode]){display:none;}`);
    expect(html).toContain(
      `.${cls}[data-eldra-edit-mode]:not([data-eldra-edit-mode] *){opacity:0.35;}`
    );
    // The gate is shut on a published artifact: nothing carries the marker the
    // overlay sets in edit mode, so the node is hidden exactly as before. The
    // match is anchored inside a start tag, so the selectors naming the same
    // attribute in the inline stylesheet (which is text between tags, never
    // inside one) cannot satisfy it.
    expect(html).not.toMatch(/<[^>]*\sdata-eldra-edit-mode\b/);
  });

  it('renders resolved blocks through the shared responsive layout renderer', () => {
    const html = readFileSync(output('index.html'), 'utf8');
    const about = readFileSync(output('about/index.html'), 'utf8');
    expect(html).toContain('Generated heading');
    expect(html).toContain('Nested heading');
    expect(html).toContain('data-eldra-block="11111111-1111-4111-8111-111111111111"');
    expect(html).toContain('data-eldra-block="22222222-2222-4222-8222-222222222222"');
    expect(html).toContain('data-eldra-schema="hero"');
    expect(html).toContain('data-eldra-layout-node="page-grid"');
    expect(html).toContain('data-eldra-layout-node="primary-hero"');
    expect(html).toContain('data-eldra-layout-node="nested-flex"');
    expect(html).toContain('data-eldra-layout-node="secondary-hero"');
    const homeFooterId = `r${createHash('sha256').update('shared-footer\0footer-content').digest('hex')}`;
    const aboutFooterId = `r${createHash('sha256').update('shared-footer-about\0footer-content').digest('hex')}`;
    expect(html).toContain('data-eldra-layout-node="shared-footer"');
    expect(html).toContain(`data-eldra-layout-node="${homeFooterId}"`);
    expect(html).toContain('Sameiginlegur fótur');
    expect(html).not.toContain('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(about).toContain('Sameiginlegur fótur');
    expect(about).toContain(`data-eldra-layout-node="${aboutFooterId}"`);
    expect(about).toContain('data-eldra-layout-node="shared-footer-about"');
    expect(about).not.toContain('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(`${html}${about}`).not.toContain('data-eldra-reusable-placement');

    const payloads = [
      readFileSync(output('_payload.json'), 'utf8'),
      readFileSync(output('about/_payload.json'), 'utf8'),
    ].join('');
    expect(payloads).not.toContain('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(payloads).not.toContain('reusableComponentProjection');
    expect(payloads).not.toContain('componentId');
    expect(`${html}${about}${payloads}`).not.toContain('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  });

  it('emits deterministic scoped CSS for the three fixed viewport ranges', () => {
    const html = readFileSync(output('index.html'), 'utf8');
    const styles = [...html.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(
      (match) => match[1] ?? ''
    );
    const css = styles.find((style) => style.includes('.eldra-layout-')) ?? '';
    const pageGridClass = `eldra-layout-${createHash('sha256').update('page-grid').digest('hex')}`;
    expect(html).toContain(`class="${pageGridClass}"`);
    expect(css).toContain(`.${pageGridClass}{`);
    expect(css).toMatch(/@media\s*\(min-width:\s*1024px\)/);
    expect(css).toMatch(/@media\s*\(min-width:\s*768px\)\s*and\s*\(max-width:\s*1023px\)/);
    expect(css).toMatch(/@media\s*\(max-width:\s*767px\)/);
    expect(css.match(/@media/g)).toHaveLength(3);
    const tabletStart = css.indexOf('@media (min-width:768px) and (max-width:1023px)');
    const mobileStart = css.indexOf('@media (max-width:767px)');
    const normalCss = css.slice(0, tabletStart);
    const tabletCss = css.slice(tabletStart, mobileStart);
    const mobileCss = css.slice(mobileStart);
    expect(normalCss).toMatch(/grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(normalCss).toMatch(/flex-direction:\s*row/);
    expect(tabletCss).toMatch(/flex-direction:\s*row/);
    expect(tabletCss).toMatch(/display:\s*none/);
    expect(mobileCss).toMatch(/grid-template-columns:\s*repeat\(1,\s*minmax\(0,\s*1fr\)\)/);
    expect(mobileCss).toMatch(/flex-direction:\s*column/);
    expect(mobileCss).toMatch(/display:\s*block/);
    expect(normalCss).toContain('max-width:var(--eldra-container-content-max-width)');
    expect(mobileCss).toContain('max-width:var(--eldra-container-full-max-width)');
    expect(css).not.toMatch(/(?:url\(|calc\(|position:\s*(?:absolute|fixed|sticky)|<script)/i);
    expect(html).toMatch(/<style[^>]*nonce="fixture-layout-nonce"[^>]*>/);
  });

  it('writes the live ids each prerendered page renders (WS-1525)', () => {
    const file = JSON.parse(readFileSync(output('.eldra/live-ids.json'), 'utf8')) as {
      version: number;
      routes: Record<string, { product: string[]; variant: string[] }>;
    };
    expect(file.version).toBe(1);
    // The fixture's hero carries one marker; the home page renders a hero.
    expect(file.routes['/']).toEqual({ product: ['fixture-product'], variant: [] });
    for (const [route, ids] of Object.entries(file.routes)) {
      expect(route.startsWith('/')).toBe(true);
      expect(route).not.toContain('_payload');
      expect(ids.product.length + ids.variant.length).toBeGreaterThan(0);
    }
  });

  it('writes the audience of every protected address, in every locale (WS-1946)', () => {
    const file = JSON.parse(readFileSync(output('.eldra/audiences.json'), 'utf8')) as {
      version: number;
      routes: Record<string, unknown>;
    };
    const audience = { audience: 'SIGNED_IN', customerType: 'COMPANY' };
    expect(file).toEqual({
      version: 1,
      routes: { '/en-US/slotted': audience, '/slotted': audience },
    });
    // The page is still built: the router, not the build, decides who is shown it.
    expect(existsSync(output('slotted/index.html'))).toBe(true);
  });

  it('writes CSP headers, version metadata, manifest, and SPA fallback', () => {
    const headers = readFileSync(output('_headers'), 'utf8');
    expect(headers).toContain("frame-ancestors 'self' https://acme.eldracms.com");
    expect(headers).not.toContain('https://*.eldracms.com');
    // The preview host's noindex is the edge router's job (site-deploy-worker), not a `_headers` rule.
    expect(headers).not.toContain('X-Robots-Tag');
    const html = readFileSync(output('index.html'), 'utf8');
    expect(html).toContain('name="eldra-theme-version" content="1.2.3"');
    expect(html).toContain(`name="eldra-sdk-version" content="${moduleVersion}"`);
    // The build attempted the platform's design-token read (`readDesignTokens`,
    // `./runtime/designTokens.ts`) — this fixture's gateway 404s it, like a site with no
    // published overrides — and fell back to the theme's own `tokens.json`, fail-soft, with one
    // warning (proven at the unit level, `test/designTokens.spec.ts`); the generated CSS is the
    // theme's own unmerged value.
    expect(gateway.requests).toContain('/site/v1/design-tokens');
    // The web contract version reaches the browser's config (`./runtime/contractVersion.ts`).
    expect(html).toContain('contractVersion:"6.60.0"');
    expect(html).toContain('--eldra-color-primary:#4f46e5;');
    expect(html).toContain('--eldra-container-content-max-width:64rem;');
    expect(html).toContain(
      'studioOrigins:["https://acme.eldracms.com","https://*.studio.example.test:3000"]'
    );
    expect(existsSync(output('.eldra/manifest.json'))).toBe(true);
    const manifest = JSON.parse(readFileSync(output('.eldra/manifest.json'), 'utf8')) as {
      customPages?: unknown;
      capabilities?: unknown;
    };
    // What the runtime has, declared so Studio offers draft preview and swaps live values at the
    // edge instead of rebuilding on a price change (WS-1529).
    expect(manifest.capabilities).toEqual({ draftPreview: 1, liveValues: 1 });
    expect(manifest.customPages).toEqual([
      {
        path: '/articles/code-owned',
        title: 'Code-owned article',
        description: 'A native Nuxt route that wins over the CMS template.',
      },
    ]);
    expect(existsSync(output('200.html'))).toBe(true);
  });

  it('ships no editor runtime: no TipTap, ProseMirror or UI-library code in the output', () => {
    // §18 v2: the theme SDK is a bridge — it renders rich text but hosts no
    // editor. Nothing in a generated theme may reference the editor stack,
    // neither inline in the HTML nor as a chunk name under _nuxt.
    const html = readFileSync(output('index.html'), 'utf8');
    expect(html).not.toMatch(/tiptap|prosemirror|vue-ui-components/i);

    const chunks = readdirSync(join(fixtureDir, '.output', 'public', '_nuxt'));
    for (const chunk of chunks) {
      expect(chunk, chunk).not.toMatch(/tiptap|prosemirror|vue-ui-components|editor/i);
    }
  });

  it('builds an organisation that has no page schema yet, rather than failing (WS-1536)', async () => {
    const firstGateway = await startMockGateway({ missingPageSchema: true });
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      const result = await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: firstGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
        },
        timeout: 300_000,
        all: true,
      });

      expect(result.all).toContain('no "page" schema yet');
      expect(existsSync(output('index.html'))).toBe(true);
      expect(existsSync(output('.eldra/manifest.json'))).toBe(true);
    } finally {
      await new Promise<void>((resolve, reject) =>
        firstGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  }, 360_000);

  it('keeps static pages renderable while an upgraded site awaits its route-template schema', async () => {
    const upgradeGateway = await startMockGateway({ missingRouteTemplateSchema: true });
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: upgradeGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
        },
        timeout: 300_000,
      });

      expect(readFileSync(output('index.html'), 'utf8')).toContain('Generated heading');
      expect(readFileSync(output('index.html'), 'utf8')).not.toContain('Page not found');
    } finally {
      await new Promise<void>((resolve, reject) =>
        upgradeGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  }, 360_000);

  /**
   * The build-time merge's other half: a platform that *does* publish a resolved design-token
   * catalog. `test/mockGateway.ts`'s `/site/v1/design-tokens` answers the public contract shape
   * (`{ revision, resolved }`) with a catalog that overrides the theme's own primary colour and
   * content container width; `@eldrajs/theme-nuxt`'s module (`readDesignTokens`/`resolveTokens`,
   * same as the no-override build above) must bake the override into the generated
   * `virtual:eldra/tokens.css` CSS *and* the prerendered runtime config's `designTokens` key, which
   * is what seeds `context.designTokens` in the browser (`./runtime/plugin.ts`) — this reads the
   * static artifact directly, so it is the same evidence a live site would carry.
   */
  it('merges the platform’s design-token overrides into the generated CSS and the runtime context', async () => {
    const overrideGateway = await startMockGateway({
      designTokens: {
        colors: { primary: { label: 'Primary', value: '#ff6600', allowSiteOverride: true } },
        containers: {
          narrow: {
            label: 'Narrow',
            maxWidth: '40rem',
            gutter: { normal: '2rem', tablet: '1.5rem', mobile: '1rem' },
            allowSiteOverride: true,
          },
          content: {
            label: 'Content',
            maxWidth: '70rem',
            gutter: { normal: '2rem', tablet: '1.5rem', mobile: '1rem' },
            allowSiteOverride: true,
          },
          wide: {
            label: 'Wide',
            maxWidth: '80rem',
            gutter: { normal: '2rem', tablet: '1.5rem', mobile: '1rem' },
            allowSiteOverride: true,
          },
          full: {
            label: 'Full',
            maxWidth: 'none',
            gutter: { normal: '2rem', tablet: '1.5rem', mobile: '1rem' },
            allowSiteOverride: true,
          },
        },
      },
    });
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: overrideGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
        },
        timeout: 300_000,
      });

      const html = readFileSync(output('index.html'), 'utf8');
      // The generated CSS carries the platform's resolved values, not the theme's own.
      expect(html).toContain('--eldra-color-primary:#ff6600;');
      expect(html).toContain('--eldra-container-content-max-width:70rem;');
      expect(html).not.toContain('--eldra-color-primary:#4f46e5;');
      expect(html).not.toContain('--eldra-container-content-max-width:64rem;');
      // The same resolved catalog rides along in the prerendered runtime config, which is what
      // seeds `context.designTokens` on the client — the override, not the manifest's own tokens.
      expect(html).toContain('value:"#ff6600"');
      expect(html).toContain('maxWidth:"70rem"');
      expect(html).not.toContain('value:"#4f46e5"');
    } finally {
      await new Promise<void>((resolve, reject) =>
        overrideGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  }, 360_000);
  /**
   * Regenerates the fixture against a gateway with the given options. Each call replaces `.output`,
   * so a test reads what it needs before the next one runs.
   */
  async function generateWith(
    options: Parameters<typeof startMockGateway>[0],
    env: Record<string, string> = {}
  ): Promise<{
    buildTokens: Array<string | null>;
    previewTokens: Array<string | null>;
    requests: string[];
  }> {
    const scenarioGateway = await startMockGateway(options);
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: scenarioGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
          ...env,
        },
        timeout: 300_000,
      });
      return {
        buildTokens: [...scenarioGateway.buildTokens],
        previewTokens: [...scenarioGateway.previewTokens],
        requests: [...scenarioGateway.requests],
      };
    } finally {
      await new Promise<void>((resolve, reject) =>
        scenarioGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  }

  /**
   * **WS-1576: an organisation with several sites.** The gateway refuses a CMS read by schema API id
   * or a site read that names no site (`400 CMS_SITE_REQUIRED` / `SITE_REQUIRED`), so a build of one
   * of its sites must send `ELDRA_SITE_ID` as `siteId` on every such read — and on no other route.
   */
  it('sends ELDRA_SITE_ID as siteId on every site read of a several-site organisation', async () => {
    const site = '7d0c2e1a-4b5f-4e3a-9c8d-1f2e3a4b5c6d';
    const { requests } = await generateWith({ siteId: site }, { ELDRA_SITE_ID: site });

    expect(readFileSync(output('index.html'), 'utf8')).toContain('Generated heading');
    const siteOf = (request: string) =>
      new URL(request, 'http://gateway.test').searchParams.get('siteId');
    const pathOf = (request: string) => new URL(request, 'http://gateway.test').pathname;
    const takesSite = (request: string) =>
      isSiteScopedRead('GET', pathOf(request)) || isSiteFilteredRead(pathOf(request));
    const scoped = requests.filter(takesSite);
    expect(
      scoped.some((request) => request.startsWith('/cms/v1/schema/route-template/entry'))
    ).toBe(true);
    expect(scoped.some((request) => request.startsWith('/site/v1/theme-messages'))).toBe(true);
    expect(scoped.some((request) => request.startsWith('/catalog/v1/products/list'))).toBe(true);
    expect(scoped.filter((request) => siteOf(request) !== site)).toEqual([]);
    const others = requests.filter((request) => !takesSite(request));
    expect(others.filter((request) => siteOf(request) !== null)).toEqual([]);
  }, 360_000);

  /**
   * **No icon set** is the default for every site: the fixture theme ships its own
   * `public/favicon.ico`, and the build must neither overwrite it nor tag anything. (The first
   * `generate` in this file ran against a gateway that 404s the setting — the fail-soft read.)
   */
  it('keeps the theme’s own icon files and head when the platform has no site icons', () => {
    expect(gateway.requests).toContain('/site/v1/site-icons');
    expect(readFileSync(output('favicon.ico'), 'utf8')).toBe('theme-own-favicon\n');
    for (const name of ['apple-touch-icon.png', 'site.webmanifest', 'icon-512-maskable.png']) {
      expect(existsSync(output(name)), name).toBe(false);
    }
    const html = readFileSync(output('index.html'), 'utf8');
    expect(html).toContain('href="/theme-own-icon.svg"');
    expect(html).not.toContain('rel="manifest"');
    expect(html).not.toContain('rel="apple-touch-icon"');
    expect(html).not.toContain('name="theme-color"');
  });

  /**
   * The setting is on: only `site.webmanifest` is written (replacing nothing of the theme's —
   * its `favicon.ico` stays the root fallback), and **every** prerendered page — both locales —
   * links the media worker's variants, with the theme colour defaulted from the primary token.
   */
  it('writes the manifest and tags every page when the platform has site icons', async () => {
    const iconUrl = 'https://media.example.test/public/org-1/assets/asset-1';
    await generateWith({
      siteIcons: { iconUrl, backgroundColor: '#112233', shortName: 'Fixture' },
    });

    expect(existsSync(output('site.webmanifest'))).toBe(true);
    // No image is generated or copied: the media worker renders them.
    for (const name of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon-32.png']) {
      expect(existsSync(output(name)), name).toBe(false);
    }
    expect(readFileSync(output('favicon.ico'), 'utf8')).toBe('theme-own-favicon\n');

    const manifest = JSON.parse(readFileSync(output('site.webmanifest'), 'utf8')) as {
      short_name: string;
      theme_color: string;
      background_color: string;
      icons: { src: string; purpose?: string }[];
    };
    expect(manifest).toMatchObject({
      short_name: 'Fixture',
      theme_color: '#4f46e5',
      background_color: '#112233',
    });
    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      `${iconUrl}/icon-192`,
      `${iconUrl}/icon-512`,
      `${iconUrl}/icon-maskable-512?bg=112233`,
    ]);
    expect(manifest.icons[2]!.purpose).toBe('maskable');

    for (const page of ['index.html', 'about/index.html', 'en-US/index.html']) {
      const html = readFileSync(output(page), 'utf8');
      expect(html, page).toContain(`href="${iconUrl}/icon-32"`);
      expect(html, page).toContain('sizes="32x32"');
      expect(html, page).toContain(`rel="apple-touch-icon" href="${iconUrl}/icon-180?bg=112233"`);
      expect(html, page).toContain('rel="manifest" href="/site.webmanifest"');
      expect(html, page).toContain('name="theme-color" content="#4f46e5"');
      expect(html, page).not.toContain('theme-own-icon.svg');
    }
  }, 360_000);

  /** The manifest's name falls back to the platform's resolved site name, not the package name. */
  it('names the manifest from the platform’s resolved site name', async () => {
    await generateWith({
      siteIcons: { iconUrl: 'https://media.example.test/public/org-1/assets/asset-1' },
      seo: {
        revision: 1,
        syntax: 1,
        site: {
          name: 'Platform Shop',
          titlePattern: {},
          description: {},
          imageAssetId: null,
          imageUrl: null,
          twitterHandle: null,
        },
        templates: {},
      },
    });
    const manifest = JSON.parse(readFileSync(output('site.webmanifest'), 'utf8')) as {
      name?: string;
      short_name?: string;
    };
    expect(manifest.name ?? manifest.short_name).toBe('Platform Shop');
    expect(JSON.stringify(manifest)).not.toContain('eldra-theme-nuxt-fixture');
  }, 360_000);

  /** A malformed answer (iconUrl set, no icons) is treated like a failed read. */
  it('writes no manifest and adds no tags for a malformed site-icons answer', async () => {
    await generateWith({
      siteIcons: {
        iconUrl: 'https://media.example.test/public/org-1/assets/asset-1',
        malformed: true,
      },
    });

    expect(existsSync(output('site.webmanifest'))).toBe(false);
    const html = readFileSync(output('index.html'), 'utf8');
    expect(html).not.toContain('rel="manifest"');
    expect(html).not.toContain('rel="apple-touch-icon"');
    expect(html).not.toContain('media.example.test');
  }, 360_000);

  /** An unset icon ends like a failed read: nothing written, nothing tagged, theme files untouched. */
  it('keeps the theme’s files and emits no tags for an unset icon', async () => {
    await generateWith({ siteIcons: { iconUrl: null } });

    expect(readFileSync(output('favicon.ico'), 'utf8')).toBe('theme-own-favicon\n');
    expect(existsSync(output('site.webmanifest'))).toBe(false);
    const html = readFileSync(output('index.html'), 'utf8');
    expect(html).not.toContain('rel="manifest"');
    expect(html).not.toContain('rel="apple-touch-icon"');
    expect(html).not.toContain('name="theme-color"');
  }, 360_000);

  /**
   * **A preview build is never indexed**, whatever the SEO setting says: a build with
   * `ELDRA_BUILD_TARGET=preview` writes `robots: noindex`. With no setting (the mock 404s
   * the read) the default pattern applies and nothing absolute is written.
   */
  it('titles pages with the default pattern and marks a preview build noindex', async () => {
    await generateWith({});

    const html = readFileSync(output('about/index.html'), 'utf8');
    expect(html).toContain('<title>About</title>');
    expect(html).toContain('name="robots" content="noindex"');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('property="og:url"');
  }, 360_000);

  /**
   * **Form definitions are baked, each key on its own.** `contact` is served and rides along in the
   * prerendered runtime config (what `useEldraForms()` reads, and the starter's `forms.definition`
   * serves with no request); `newsletter` 404s — a form not created yet — and costs the build
   * nothing: the other form is still baked and every page is still written.
   */
  it('bakes the form definitions the platform serves and survives one it does not', async () => {
    const scenarioGateway = await startMockGateway({
      forms: {
        contact: {
          key: 'contact',
          name: 'Contact',
          fields: [
            {
              id: 'email',
              type: 'email',
              required: true,
              label: { 'en-US': 'Baked email label', 'is-IS': 'Netfang' },
            },
          ],
          honeypotField: 'website',
          turnstileSiteKey: null,
          success: { message: { 'en-US': 'Thanks' } },
          kinds: ['store', 'notify'],
        },
      },
    });
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      const result = await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: scenarioGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
        },
        timeout: 300_000,
      });

      expect(scenarioGateway.requests).toContain('/site/v1/forms/contact?fieldTypes=date');
      expect(scenarioGateway.requests).toContain('/site/v1/forms/newsletter?fieldTypes=date');
      const html = readFileSync(output('index.html'), 'utf8');
      expect(html).toContain('Baked email label');
      expect(html).toContain('honeypotField:"website"');
      expect(html).not.toContain('"newsletter"');
      expect(`${result.stdout}\n${result.stderr}`).toContain(
        'could not read the platform’s form “newsletter”'
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        scenarioGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  }, 360_000);

  /** The production build writes the merchant's patterns, the canonical and the share tags. */
  it('writes the platform’s SEO setting into every page of a production build', async () => {
    await generateWith(
      {
        seo: {
          revision: 2,
          syntax: 1,
          site: {
            name: 'Fixture Shop',
            titlePattern: { is: '{{page.title}} | {{site.name}}' },
            description: { is: 'Fixture description for {{site.name}}.' },
            imageAssetId: null,
            imageUrl: 'https://media.example.test/public/org-1/assets/asset-1/og',
            twitterHandle: 'fixture',
          },
          templates: {},
        },
      },
      { ELDRA_BUILD_TARGET: 'production', ELDRA_SITE_URL: 'https://shop.example.test' }
    );

    const html = readFileSync(output('about/index.html'), 'utf8');
    expect(html).toContain('<title>About | Fixture Shop</title>');
    expect(html).toContain('name="description" content="Fixture description for Fixture Shop."');
    expect(html).toContain('rel="canonical" href="https://shop.example.test/about"');
    expect(html).toContain('property="og:title" content="About | Fixture Shop"');
    expect(html).toContain('property="og:url" content="https://shop.example.test/about"');
    expect(html).toContain('property="og:image" content="https://media.example.test/');
    expect(html).toContain('name="twitter:site" content="@fixture"');
    expect(html).not.toContain('name="robots"');
    // The platform's resolved site name is the one the page carries.
    expect(html).toContain('property="og:site_name" content="Fixture Shop"');
    // The page's own seo.imageUrl beats the site's default share image.
    expect(html).toContain(
      'property="og:image" content="https://media.example.test/public/org-1/assets/entry-og/og"'
    );
    expect(html).toContain(
      'name="twitter:image" content="https://media.example.test/public/org-1/assets/entry-og/og"'
    );
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
  }, 360_000);

  /**
   * **A preview build is never crawlable**: `ELDRA_BUILD_TARGET=preview` means `robots.txt`
   * is `Disallow: /` and there is no sitemap, whatever the platform says about the site's URL.
   */
  it('writes a Disallow-all robots.txt and no sitemap for a preview build', async () => {
    await generateWith({
      crawl: {
        revision: 1,
        siteUrl: 'https://shop.example.test',
        robotsExtra: '',
      },
    });

    expect(readFileSync(output('robots.txt'), 'utf8')).toBe('User-agent: *\nDisallow: /\n');
    expect(existsSync(output('sitemap.xml'))).toBe(false);
  }, 360_000);

  /**
   * The production build: every prerendered content path once per locale with hreflang
   * alternates, the platform's URL as origin, `lastmod` where the read carried one, the noindex
   * page left out, the retired product (never prerendered) absent, the code-owned page listed
   * once, and `robots.txt` with the merchant's lines and the sitemap.
   */
  it('writes sitemap.xml and robots.txt from the prerendered routes of a production build', async () => {
    await generateWith(
      {
        crawl: {
          revision: 3,
          siteUrl: 'https://shop.example.test/',
          robotsExtra: 'Disallow: /cart',
        },
      },
      { ELDRA_BUILD_TARGET: 'production' }
    );

    const xml = readFileSync(output('sitemap.xml'), 'utf8');
    expect(xml).toContain('<urlset');
    for (const loc of [
      'https://shop.example.test/',
      'https://shop.example.test/en-US',
      'https://shop.example.test/about',
      'https://shop.example.test/en-US/about',
      'https://shop.example.test/articles/hello-dynamic',
      'https://shop.example.test/en-US/articles/hello-dynamic',
      'https://shop.example.test/products/merino-crew',
      'https://shop.example.test/en-US/products/merino-crew',
      'https://shop.example.test/articles/code-owned',
    ]) {
      expect(xml.split(`<loc>${loc}</loc>`).length - 1, loc).toBe(1);
    }
    expect(xml).not.toContain('/control');
    expect(xml).not.toContain('/slotted');
    expect(xml).not.toContain('retired-tee');
    expect(xml).not.toContain('/en-US/articles/code-owned');

    expect(xml).toContain('<lastmod>2026-02-03T04:05:06.000Z</lastmod>');
    expect(xml).toContain('<lastmod>2026-03-04T05:06:07.000Z</lastmod>');
    // The alternates name the same pair from both spellings, x-default is the unprefixed one.
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="en-US" href="https://shop.example.test/en-US/about"/>'
    );
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://shop.example.test/about"/>'
    );

    expect(readFileSync(output('robots.txt'), 'utf8')).toBe(
      'User-agent: *\nAllow: /\nDisallow: /cart\n\nSitemap: https://shop.example.test/sitemap.xml\n'
    );

    // The head alternates are absolute now that the origin is known.
    const about = readFileSync(output('about/index.html'), 'utf8');
    expect(about).toContain(
      'rel="alternate" hreflang="en-US" href="https://shop.example.test/en-US/about"'
    );
  }, 360_000);

  /**
   * The tracker tag is added by a runtime plugin, so the HTML never carries it; what the build
   * decides is `runtimeConfig.public.eldra.analytics.enabled`, baked into every page.
   */
  it('bakes analytics enabled into a production build and disabled into a preview build', async () => {
    const analyticsConfig = () =>
      /analytics:\{enabled:(!0|!1|true|false)/.exec(
        readFileSync(output('index.html'), 'utf8')
      )?.[1];

    await generateWith({}, { ELDRA_BUILD_TARGET: 'production' });
    expect(['!0', 'true']).toContain(analyticsConfig());

    await generateWith({});
    expect(['!1', 'false']).toContain(analyticsConfig());
  }, 720_000);

  it('splits the sitemap into an index and children past the limit', async () => {
    await generateWith(
      { crawl: { revision: 1, siteUrl: null, robotsExtra: '' } },
      {
        ELDRA_BUILD_TARGET: 'production',
        ELDRA_SITE_URL: 'https://shop.example.test',
        ELDRA_TEST_SITEMAP_MAX_URLS: '4',
      }
    );

    expect(readFileSync(output('sitemap.xml'), 'utf8')).toContain('<sitemapindex');
    const first = readFileSync(output('sitemap-1.xml'), 'utf8');
    expect(first.match(/<url>/g)).toHaveLength(4);
    expect(existsSync(output('sitemap-2.xml'))).toBe(true);
    expect(readFileSync(output('robots.txt'), 'utf8')).toContain(
      'Sitemap: https://shop.example.test/sitemap.xml'
    );
  }, 360_000);

  it('writes neither file for a production build with no absolute site url', async () => {
    await generateWith({}, { ELDRA_BUILD_TARGET: 'production' });

    expect(existsSync(output('robots.txt'))).toBe(false);
    expect(existsSync(output('sitemap.xml'))).toBe(false);
  }, 360_000);

  it('never replaces a robots.txt or sitemap.xml the theme ships itself', async () => {
    const publicDir = join(fixtureDir, 'public');
    writeFileSync(join(publicDir, 'robots.txt'), 'theme-own-robots\n');
    writeFileSync(join(publicDir, 'sitemap.xml'), 'theme-own-sitemap\n');
    try {
      await generateWith(
        {},
        {
          ELDRA_BUILD_TARGET: 'production',
          ELDRA_SITE_URL: 'https://shop.example.test',
        }
      );
      expect(readFileSync(output('robots.txt'), 'utf8')).toBe('theme-own-robots\n');
      expect(readFileSync(output('sitemap.xml'), 'utf8')).toBe('theme-own-sitemap\n');
    } finally {
      rmSync(join(publicDir, 'robots.txt'), { force: true });
      rmSync(join(publicDir, 'sitemap.xml'), { force: true });
    }
  }, 360_000);

  /**
   * `_redirects`: the platform's rules between markers, ahead of the theme's own file, which is
   * kept whole.
   */
  it('writes the platform redirects ahead of the theme’s own _redirects', async () => {
    const publicDir = join(fixtureDir, 'public');
    writeFileSync(join(publicDir, '_redirects'), '/theme-old /theme-new 301\n');
    try {
      await generateWith({
        redirects: {
          revision: 2,
          rules: [
            { source: '/blog/*', destination: '/news/:splat', status: 301, applyToLocales: false },
            { source: '/old', destination: '/new', status: 302, applyToLocales: true },
          ],
        },
      });
      expect(readFileSync(output('_redirects'), 'utf8')).toBe(
        [
          '# BEGIN eldra platform redirects (generated, edit them in Studio)',
          '/old /new 302',
          // The fixture's site serves en-US under a prefix, so the applyToLocales rule gets its twin.
          '/en-US/old /en-US/new 302',
          '/blog/* /news/:splat 301',
          '# END eldra platform redirects',
          '',
          '/theme-old /theme-new 301',
          '',
        ].join('\n')
      );
    } finally {
      rmSync(join(publicDir, '_redirects'), { force: true });
    }
  }, 360_000);

  it('leaves the theme’s own _redirects alone when the platform read fails', async () => {
    const publicDir = join(fixtureDir, 'public');
    writeFileSync(join(publicDir, '_redirects'), '/theme-old /theme-new 301\n');
    try {
      await generateWith({});
      expect(readFileSync(output('_redirects'), 'utf8')).toBe('/theme-old /theme-new 301\n');
    } finally {
      rmSync(join(publicDir, '_redirects'), { force: true });
    }
  }, 360_000);

  /**
   * The structured data (`useStructuredData`): the home page writes `Organization` + `WebSite`, any
   * other page a `BreadcrumbList`, as one `<script type="application/ld+json">` in the prerendered
   * HTML, from the platform's site profile with the icon as the logo fallback.
   */
  const SCRIPT = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
  const ldNodes = (html: string): Array<Record<string, any>> => {
    const scripts = [...html.matchAll(SCRIPT)];
    expect(scripts.length, 'one ld+json script per page').toBeLessThanOrEqual(1);
    return scripts.flatMap(([, json]) => {
      const parsed = JSON.parse(json!) as Record<string, any> | Array<Record<string, any>>;
      return Array.isArray(parsed) ? parsed : [parsed];
    });
  };
  const PRODUCTION = {
    ELDRA_BUILD_TARGET: 'production',
    ELDRA_SITE_URL: 'https://shop.example.test',
  };

  it('writes Organization and WebSite on home and a BreadcrumbList elsewhere in a production build', async () => {
    await generateWith(
      {
        siteProfile: {
          revision: 1,
          name: 'Fixture Shop Ltd',
          logoUrl: null,
          sameAs: ['https://social.example.test/fixture', 'http://insecure.example.test/x'],
          contact: { email: 'hello@shop.example.test', telephone: null },
        },
        siteIcons: { iconUrl: 'https://media.example.test/public/org/assets/icon' },
      },
      PRODUCTION
    );

    expect(gateway.requests).toBeDefined();
    const home = ldNodes(readFileSync(output('index.html'), 'utf8'));
    expect(home.map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
    expect(home[0]).toMatchObject({
      name: 'Fixture Shop Ltd',
      url: 'https://shop.example.test',
      // The icon's 512 px rendering stands in for a logo nobody uploaded.
      logo: 'https://media.example.test/public/org/assets/icon/icon-512',
      // A non-https profile link is dropped, not written.
      sameAs: ['https://social.example.test/fixture'],
      contactPoint: { email: 'hello@shop.example.test' },
    });
    expect(home[1].potentialAction.target.urlTemplate).toBe(
      'https://shop.example.test/search?q={search_term_string}'
    );

    const about = ldNodes(readFileSync(output('about/index.html'), 'utf8'));
    expect(about).toHaveLength(1);
    expect(about[0]).toMatchObject({ '@type': 'BreadcrumbList' });
    expect(about[0].itemListElement.map((item: { name: string }) => item.name)).toEqual([
      'Home',
      'About',
    ]);
    expect(about[0].itemListElement[1].item).toBe('https://shop.example.test/about');
  }, 360_000);

  it('still writes an Organization from the SEO site name when the profile read fails', async () => {
    await generateWith(
      {
        seo: {
          revision: 2,
          syntax: 1,
          site: {
            name: 'Fixture Shop',
            titlePattern: {},
            description: {},
            imageAssetId: null,
            imageUrl: null,
            twitterHandle: null,
          },
          templates: {},
        },
      },
      PRODUCTION
    );

    const [organization] = ldNodes(readFileSync(output('index.html'), 'utf8'));
    expect(organization).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Fixture Shop',
      url: 'https://shop.example.test',
    });
  }, 360_000);

  it('writes no structured data in a preview build, which is noindex', async () => {
    await generateWith({}, { ELDRA_SITE_URL: 'https://shop.example.test' });
    expect(readFileSync(output('index.html'), 'utf8')).not.toContain('application/ld+json');
    expect(readFileSync(output('about/index.html'), 'utf8')).not.toContain('application/ld+json');
  }, 360_000);

  it('honours the theme’s opt-out per kind and altogether', async () => {
    await generateWith({}, { ...PRODUCTION, ELDRA_TEST_LD_DISABLE: 'breadcrumb,website' });
    expect(ldNodes(readFileSync(output('index.html'), 'utf8')).map((n) => n['@type'])).toEqual([
      'Organization',
    ]);
    expect(readFileSync(output('about/index.html'), 'utf8')).not.toContain('application/ld+json');

    await generateWith({}, { ...PRODUCTION, ELDRA_TEST_LD_DISABLE: 'all' });
    expect(readFileSync(output('index.html'), 'utf8')).not.toContain('application/ld+json');
  }, 360_000);

  /**
   * WS-403/WS-409. A build proves it is a build with the organisation's read-only build token, in `X-Eldra-Build-Token`, so
   * the gateway can give its reads their own rate-limit bucket. The token is a secret: it must reach
   * the gateway from the server-side prerender and appear in nothing the build publishes.
   */
  it('sends ELDRA_BUILD_TOKEN as X-Eldra-Build-Token from the build and leaks it into no built file', async () => {
    const token = 'eldra_bld_Zk3p9QxW7mTn2vLc_a1b2c3d4';
    const { buildTokens } = await generateWith({}, { ELDRA_BUILD_TOKEN: token });

    expect(buildTokens.length).toBeGreaterThan(0);
    // Every gateway read the build made — the module's discovery reads and the runtime plugin's.
    expect(buildTokens.every((value) => value === token)).toBe(true);

    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
      );
    // The whole build: published files, the server bundle and the prerender bundle in `.nuxt`.
    const published = walk(output(''));
    expect(published.some((file) => file.endsWith('_payload.json'))).toBe(true);
    const everything = [
      ...published,
      ...walk(join(fixtureDir, '.output')),
      ...walk(join(fixtureDir, '.nuxt')),
    ];
    expect(everything.some((file) => file.includes(`${sep}.nuxt${sep}dist${sep}`))).toBe(true);
    for (const file of new Set(everything)) {
      const text = readFileSync(file, 'latin1');
      expect(text, file).not.toContain(token);
      expect(text, file).not.toContain('Zk3p9QxW7mTn2vLc');
    }
  }, 360_000);

  it('sends no X-Eldra-Build-Token when only ELDRA_DEPLOY_TOKEN is set (the deploy token never rides along)', async () => {
    const { buildTokens } = await generateWith(
      {},
      { ELDRA_DEPLOY_TOKEN: 'eldra_site_0b7e8c1a_s3cr3t-deploy-token', ELDRA_BUILD_TOKEN: '' }
    );
    expect(buildTokens.length).toBeGreaterThan(0);
    expect(buildTokens.every((value) => value === null)).toBe(true);
  }, 360_000);

  it('sends no X-Eldra-Build-Token when ELDRA_BUILD_TOKEN is not set', () => {
    expect(gateway.requests.length).toBeGreaterThan(0);
    expect(gateway.buildTokens.every((value) => value === null)).toBe(true);
  });

  /**
   * **WS-371: the published build carries no draft.** A custom domain serves the production
   * deployment, so the artifact a production `nuxi generate` writes must hold published content
   * only. Core answers the draft perspective only to `X-Preview-Token`; the mock does the same
   * (`drafts: true`), and the build runs with a preview token in its environment, the
   * misconfiguration a pipeline could make. The build must send no preview token, so neither the
   * changed draft heading nor the never-published page reaches any built file.
   */
  it('writes no draft content into a production build, even with a preview token in its environment', async () => {
    const probe = await startMockGateway({ drafts: true });
    try {
      // The mock does serve the draft to a preview token, so the assertions below can fail.
      const draftList = await fetch(`${probe.url}/cms/v1/schema/page/entry?pageSize=100`, {
        headers: {
          'x-org-id': '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          'x-preview-token': 'eldra_prv_probe',
        },
      }).then((response) => response.text());
      expect(draftList).toContain(DRAFT_MARKER);
    } finally {
      await new Promise<void>((resolve, reject) =>
        probe.server.close((error) => (error ? reject(error) : resolve()))
      );
    }

    const previewToken = 'eldra_prv_Lk2m8RfT4wQz';
    const { previewTokens } = await generateWith(
      { drafts: true },
      {
        ELDRA_BUILD_TARGET: '',
        ELDRA_SITE_URL: 'https://shop.example.test',
        ELDRA_PREVIEW_TOKEN: previewToken,
      }
    );

    expect(previewTokens.length).toBeGreaterThan(0);
    expect(previewTokens.every((value) => value === null)).toBe(true);
    expect(readFileSync(output('index.html'), 'utf8')).toContain('Generated heading');
    expect(existsSync(output('draft-only/index.html'))).toBe(false);

    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
      );
    const published = walk(output(''));
    expect(published.some((file) => file.endsWith('_payload.json'))).toBe(true);
    for (const file of published) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toContain(DRAFT_MARKER);
      expect(text, file).not.toContain('p-draft-only');
      expect(text, file).not.toContain(previewToken);
    }
  }, 360_000);
});

describe('theme-nuxt nuxi generate: currency pages', () => {
  const output = (path: string) => join(fixtureDir, '.output', 'public', path);
  const files = (dir: string): string[] =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        join(entry.parentPath, entry.name)
          .slice(dir.length + 1)
          .split(sep)
          .join('/')
      );

  it('writes the file the router reads, naming the copies', () => {
    expect(JSON.parse(readFileSync(output('.eldra/currency-pages.json'), 'utf8'))).toEqual({
      version: 1,
      defaultCurrency: 'ISK',
      currencies: ['EUR'],
      prefix: '/_c/',
    });
  });

  it('writes an HTML page and a payload in EUR for every page, every locale and code-owned page', () => {
    const plain = files(output(''))
      .filter((path) => !path.startsWith('_c/') && /(^|\/)(index\.html|_payload\.json)$/.test(path))
      .filter((path) => path !== '404/index.html' && !path.startsWith('200'))
      .sort();
    const copies = files(output('_c/EUR')).sort();
    expect(copies).toEqual(plain);
    expect(copies).toContain('articles/code-owned/index.html');
    expect(copies).toContain('en-US/about/_payload.json');
  });

  it('renders a copy at the visitor path, built in its own currency', () => {
    // Nuxt's inline payload: a devalue array, state keys `$s`-prefixed, values by index.
    const inline = (path: string): unknown[] => {
      const html = readFileSync(output(path), 'utf8');
      const json = /<script[^>]*id="__NUXT_DATA__"[^>]*>([^<]*)<\/script>/.exec(html)?.[1];
      return JSON.parse(json ?? '[]') as unknown[];
    };
    const at = (data: unknown[], key: string): unknown => {
      const holder = data.find(
        (value) => typeof value === 'object' && value !== null && key in value
      ) as Record<string, number> | undefined;
      return holder === undefined ? undefined : data[holder[key]!];
    };
    const copy = inline('_c/EUR/about/index.html');
    expect(at(copy, '$seldra-page-currency')).toBe('EUR');
    // The app rendered the visitor's path; only the payload file is named under the copy.
    expect(at(copy, 'path')).toBe('/about');
    expect(readFileSync(output('_c/EUR/about/index.html'), 'utf8')).toContain(
      'data-src="/_c/EUR/about/_payload.json'
    );
    expect(readFileSync(output('_c/EUR/about/_payload.json'), 'utf8')).toContain(
      '"eldra-page:\\u002Fabout"'
    );
    expect(at(inline('about/index.html'), '$seldra-page-currency')).toBeNull();
  });

  /**
   * Nuxt shares a `useAsyncData` key's answer between prerendered pages, and a copy's keys are the
   * default page's: a copy that read nothing of its own would be built from the default currency's
   * catalog answers. The copy renders its own data: Nuxt's shared prerender data is scoped to the
   * copy's currency, and the gateway read below it is answered by the build's read cache (one
   * network read per URL, test above), so what proves it is the copy's own rendered product.
   */
  it('reads a copy’s content itself, never from a default-currency page', () => {
    const copy = readFileSync(output('_c/EUR/products/merino-crew/index.html'), 'utf8');
    expect(copy).toContain('Merino crew');
    const json = /<script[^>]*id="__NUXT_DATA__"[^>]*>([^<]*)<\/script>/.exec(copy)?.[1];
    const data = JSON.parse(json ?? '[]') as unknown[];
    const holder = data.find(
      (value) => typeof value === 'object' && value !== null && '$seldra-page-currency' in value
    ) as Record<string, number> | undefined;
    expect(holder === undefined ? undefined : data[holder['$seldra-page-currency']!]).toBe('EUR');
  });

  it('keeps copies out of the sitemap', () => {
    for (const path of files(output('')).filter((path) => /^sitemap.*\.xml$/.test(path))) {
      expect(readFileSync(output(path), 'utf8')).not.toContain('/_c/');
    }
  });

  /**
   * **One prerender for every currency (WS-1943).** `ELDRA_CURRENCY_PAGES=router` builds every page
   * once, in the default currency: no `/_c/` copy at all, and the manifest tells the router to write
   * each page in the visitor's currency itself. Runs last: it replaces the output the tests above read.
   */
  it('with ELDRA_CURRENCY_PAGES=router builds each page once and says the router writes the rest', async () => {
    const scenarioGateway = await startMockGateway();
    try {
      rmSync(join(fixtureDir, '.nuxt'), { recursive: true, force: true });
      rmSync(join(fixtureDir, '.output'), { recursive: true, force: true });
      await execa(nuxi, ['generate'], {
        cwd: fixtureDir,
        env: {
          ELDRA_GATEWAY_URL: scenarioGateway.url,
          ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          ELDRA_BUILD_TARGET: 'preview',
          ELDRA_CURRENCY_PAGES: 'router',
        },
        timeout: 300_000,
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        scenarioGateway.server.close((error) => (error ? reject(error) : resolve()))
      );
    }
    expect(existsSync(output('_c'))).toBe(false);
    expect(existsSync(output('products/merino-crew/index.html'))).toBe(true);
    expect(JSON.parse(readFileSync(output('.eldra/currency-pages.json'), 'utf8'))).toEqual({
      version: 1,
      defaultCurrency: 'ISK',
      currencies: ['EUR'],
      prefix: '/_c/',
      copies: false,
    });
    // The app is told of no copies (`null`, serialised empty): its pages start in the currency the
    // router wrote them in.
    expect(readFileSync(output('about/index.html'), 'utf8')).toContain('currencyPages:""');
  }, 360_000);
});
