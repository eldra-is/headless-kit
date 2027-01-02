import { describe, expect, it, vi } from 'vitest';
import { createEldraClient } from '../client';

const GATEWAY = 'https://gw.example.test/api';
const SITE = '0b7c1f3e-5a2d-4c8e-9f10-2a3b4c5d6e7f';

function recording(siteId?: string) {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify({ id: 'e1', data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json', 'eldra-preview': 'draft' },
      })
  );
  const client = createEldraClient({
    gatewayUrl: GATEWAY,
    orgId: 'org-1',
    siteId,
    fetch: fetchMock as unknown as typeof fetch,
    retry: { attempts: 1 },
  });
  const urls = () => fetchMock.mock.calls.map((call) => new URL(String((call as unknown[])[0])));
  return { client, urls };
}

async function readAll(client: ReturnType<typeof createEldraClient>): Promise<void> {
  await client.getEntries('route-template', { locale: 'is-IS' });
  await client.getEntry('page', 'e1');
  await client.getEntryByUniqueField('page', 'slug', 'about');
  await client.getSiteSetting!('/site/v1/design-tokens');
  await client.getSiteSetting!('/site/v1/theme-messages');
}

describe('createEldraClient siteId', () => {
  it('sends siteId on the CMS reads by schema and the site settings', async () => {
    const { client, urls } = recording(SITE);

    await readAll(client);

    expect(urls().map((url) => url.searchParams.get('siteId'))).toEqual([
      SITE,
      SITE,
      SITE,
      SITE,
      SITE,
    ]);
    expect(urls()[0]!.toString()).toBe(
      `${GATEWAY}/cms/v1/schema/route-template/entry?locale=is-IS&siteId=${SITE}`
    );
  });

  it('sends it on the reads that leave out what the site does not show', async () => {
    const { client, urls } = recording(SITE);

    await client.catalog.listProducts();
    await client.catalog.getProduct('linen-shirt');
    await client.resolveEntryListField('e1', 'items');
    await client.resolveEntryList({ schemas: ['post'] });

    expect(urls().map((url) => url.searchParams.get('siteId'))).toEqual([SITE, SITE, SITE, SITE]);
  });

  it('never sends it on a read the contract does not take it on', async () => {
    const { client, urls } = recording(SITE);

    await client.catalog.listCategories!();
    await client.catalog.listCollections();
    await client.catalog.getCollection('summer');
    await client.getTypeScriptDefinitions();

    expect(urls().map((url) => url.searchParams.has('siteId'))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('sends nothing without a site, or with a blank one', async () => {
    for (const siteId of [undefined, '', '  ']) {
      const { client, urls } = recording(siteId);
      await readAll(client);
      expect(urls().every((url) => !url.searchParams.has('siteId'))).toBe(true);
    }
  });

  it('keeps siteId on the reads a draft preview session sends through its proxy', async () => {
    const { client, urls } = recording(SITE);
    client.enableSessionPreview!({ proxyBase: `${location.origin}/__eldra/gateway` });

    await client.getEntries('page');

    expect(urls()[0]!.toString()).toBe(
      `${location.origin}/__eldra/gateway/cms/v1/schema/page/entry?siteId=${SITE}`
    );
  });
});
