import { describe, expect, it } from 'vitest';
import { createEldraClient, isSiteScopedRoute } from '../client';
import type { EldraClientOptions, EldraHttpRequest } from '../types';
import { stubHttpClient } from './support';

const SITE = '0b7c1f3e-5a2d-4c8e-9f10-2a3b4c5d6e7f';

function recordingClient(options: Partial<EldraClientOptions> = {}) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://api.example.test/api',
    orgId: 'org-123',
    ...options,
    httpClient: stubHttpClient(async (request) => {
      requests.push(request);
      return {};
    }),
  });
  const siteIds = () => requests.map((request) => new URL(request.url).searchParams.get('siteId'));
  return { client, requests, siteIds };
}

/** Every route the web contract declares `siteId` on that the SDK reads (6.28.0, 6.67.0, 6.68.0). */
async function readEverySiteScopedRoute(
  client: ReturnType<typeof createEldraClient>
): Promise<void> {
  await client.cms.list('route-template', { locale: 'is-IS' });
  await client.cms.get('page', 'entry-1');
  await client.cms.getEntryByUniqueField('page', 'slug', 'about');
  await client.forms.get('contact');
  await client.forms.submit('contact', {
    values: { email: 'a@example.test' },
    locale: 'is-IS',
    pagePath: '/contact',
  });
  for (const path of [
    '/site/v1/theme-messages',
    '/site/v1/design-tokens',
    '/site/v1/site-icons',
    '/site/v1/seo',
    '/site/v1/crawl',
    '/site/v1/site-profile',
    '/site/v1/redirects',
  ]) {
    await client.request({ path });
  }
  await client.catalog.listProducts();
  await client.catalog.getProduct('linen-shirt');
  await client.catalog.listCollectionProducts('summer');
  await client.catalog.listFilterFields();
  await client.catalog.search('shirt');
  await client.account.favourites();
  await client.request({ path: '/cms/v1/entry/entry-1/list/items' });
  await client.cms.resolveEntryList({ schemas: ['post'] } as never);
}

describe('siteId', () => {
  it('is sent on every read the contract takes it on, when the client names a site', async () => {
    const { client, requests, siteIds } = recordingClient({ siteId: SITE });

    await readEverySiteScopedRoute(client);

    expect(requests).toHaveLength(20);
    expect(siteIds()).toEqual(Array.from({ length: 20 }, () => SITE));
    expect(requests[0]!.url).toBe(
      `https://api.example.test/api/cms/v1/schema/route-template/entry?locale=is-IS&siteId=${SITE}`
    );
  });

  it('is never sent on a route that does not declare it', async () => {
    const { client, requests, siteIds } = recordingClient({ siteId: SITE });

    await client.catalog.listCategories();
    await client.catalog.getCollection('summer');
    await client.forms.confirm('token-1');
    await client.forms.unsubscribe('token-2');
    await client.account.deleteFavourite('product-1');
    await client.request({ path: '/cms/v1/typescript-definitions' });
    await client.request({ path: '/site/v1/forms/contact/submissions' }); // a GET: not the submit
    await client.request({ path: '/site/v1/seo', method: 'POST' });

    expect(requests).toHaveLength(8);
    expect(siteIds()).toEqual(Array.from({ length: 8 }, () => null));
  });

  it('sends nothing when the client names no site', async () => {
    const { client, requests } = recordingClient();

    await readEverySiteScopedRoute(client);

    for (const request of requests) expect(request.url).not.toContain('siteId');
    expect(requests[0]!.url).toBe(
      'https://api.example.test/api/cms/v1/schema/route-template/entry?locale=is-IS'
    );
  });

  it('reads ELDRA_SITE_ID from env, and ignores a blank one', async () => {
    const fromEnv = recordingClient({ env: { ELDRA_SITE_ID: SITE } });
    await fromEnv.client.forms.get('contact');
    expect(fromEnv.siteIds()).toEqual([SITE]);

    const blank = recordingClient({ env: { ELDRA_SITE_ID: '  ' }, siteId: () => undefined });
    await blank.client.forms.get('contact');
    expect(blank.siteIds()).toEqual([null]);
  });

  it("lets a call's own siteId win over the client's", async () => {
    const { client, siteIds } = recordingClient({ siteId: SITE });

    await client.cms.list('page', { siteId: 'other-site' });

    expect(siteIds()).toEqual(['other-site']);
  });

  it('matches routes on method and path', () => {
    expect(isSiteScopedRoute('get', '/cms/v1/schema/page/entry')).toBe(true);
    expect(isSiteScopedRoute('GET', 'cms/v1/schema/page/entry/unique/slug/a')).toBe(true);
    expect(isSiteScopedRoute('GET', '/cms/v1/entry/abc/list/items')).toBe(true);
    expect(isSiteScopedRoute('GET', '/cms/v1/entry-list/resolve')).toBe(false);
    expect(isSiteScopedRoute('POST', '/cms/v1/entry-list/resolve')).toBe(true);
    expect(isSiteScopedRoute('GET', '/catalog/v1/products/linen-shirt')).toBe(true);
    expect(isSiteScopedRoute('GET', '/catalog/v1/products/linen-shirt/stock')).toBe(false);
    expect(isSiteScopedRoute('GET', '/catalog/v1/collections/summer')).toBe(false);
    expect(isSiteScopedRoute('PUT', '/account/v1/favourites')).toBe(false);
    expect(isSiteScopedRoute('POST', '/site/v1/forms/subscriptions/confirm')).toBe(false);
    expect(isSiteScopedRoute('GET', '/site/v1/preview-session')).toBe(false);
  });

  it('ignores surrounding slashes and stays fast on a long run of them', () => {
    expect(isSiteScopedRoute('GET', '//site/v1/seo/')).toBe(true);
    const started = performance.now();
    expect(isSiteScopedRoute('GET', `site/v1/seo${'/'.repeat(100_000)}x`)).toBe(false);
    expect(isSiteScopedRoute('GET', `${'/'.repeat(100_000)}x`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
