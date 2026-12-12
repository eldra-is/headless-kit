import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPrerenderReadCache,
  createPrerenderReadCache,
  prerenderReadCacheStats,
  readCacheKey,
} from '../src/runtime/prerenderReadCache';

const GATEWAY = 'https://gw.example/api';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => clearPrerenderReadCache());

describe('readCacheKey', () => {
  it('keys a public GET by URL and the headers that decide the answer, not the build token', () => {
    const a = readCacheKey(GATEWAY, `${GATEWAY}/catalog/v1/products/x`, {
      headers: { 'X-Org-Id': 'org', 'X-Eldra-Build-Token': 'one' },
    });
    const b = readCacheKey(GATEWAY, `${GATEWAY}/catalog/v1/products/x`, {
      headers: { 'X-Org-Id': 'org', 'X-Eldra-Build-Token': 'two' },
    });
    expect(a).not.toBeNull();
    expect(a).toBe(b);
    expect(a).not.toContain('one');
    expect(
      readCacheKey(GATEWAY, `${GATEWAY}/catalog/v1/products/x`, {
        headers: { 'X-Org-Id': 'other' },
      })
    ).not.toBe(a);
  });

  it.each([
    ['a preview token', { headers: { 'X-Preview-Token': 't' } }],
    ['a cart token', { headers: { 'X-Cart-Token': 't' } }],
    ['an order token', { headers: { 'X-Order-Token': 't' } }],
    ['Authorization', { headers: { Authorization: 'Bearer t' } }],
    ['a cookie', { headers: { Cookie: 'eldra_session=t' } }],
    ['credentials: include', { credentials: 'include' as const }],
    ['no-store', { cache: 'no-store' as const }],
    ['a write', { method: 'POST', body: '{}' }],
    ['a DELETE', { method: 'DELETE' }],
  ])('passes through a read with %s', (_name, init) => {
    expect(
      readCacheKey(GATEWAY, `${GATEWAY}/catalog/v1/products/x`, init as RequestInit)
    ).toBeNull();
  });

  it('passes through anything that is not the gateway', () => {
    expect(readCacheKey(GATEWAY, 'https://gw.example/apix/products')).toBeNull();
    expect(readCacheKey(GATEWAY, 'https://other.example/api/products')).toBeNull();
    expect(readCacheKey(GATEWAY, '/_eldra/api/catalog/v1/products/x')).toBeNull();
    expect(readCacheKey('', `${GATEWAY}/catalog/v1/products/x`)).toBeNull();
  });

  it('keys the stock read, a POST, by its body', () => {
    const path = `${GATEWAY}/inventory/v1/stock/availability`;
    const a = readCacheKey(GATEWAY, path, { method: 'POST', body: '{"items":[1]}' });
    const b = readCacheKey(GATEWAY, path, { method: 'POST', body: '{"items":[2]}' });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a).not.toBe(b);
  });
});

describe('createPrerenderReadCache', () => {
  it('reads an identical URL once, in flight and after, each caller getting its own body', async () => {
    const doFetch = vi.fn(async () => json({ slug: 'x' }));
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    const url = `${GATEWAY}/catalog/v1/products/x`;
    const [a, b] = await Promise.all([cached(url), cached(url)]);
    const c = await cached(url);
    expect(doFetch).toHaveBeenCalledTimes(1);
    for (const response of [a, b, c]) {
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ slug: 'x' });
    }
    expect(prerenderReadCacheStats()).toMatchObject({ fetched: 1, hits: 2 });
  });

  it('keeps a 404, which is an answer', async () => {
    const doFetch = vi.fn(async () => json({ code: 'NOT_FOUND' }, 404));
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    await cached(`${GATEWAY}/catalog/v1/products/gone`);
    const again = await cached(`${GATEWAY}/catalog/v1/products/gone`);
    expect(again.status).toBe(404);
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it('never keeps a 429 or a 5xx: the next read asks again', async () => {
    const doFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '1' } }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(json({ ok: true }));
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    const url = `${GATEWAY}/catalog/v1/categories`;
    expect((await cached(url)).status).toBe(429);
    expect((await cached(url)).status).toBe(503);
    expect((await cached(url)).status).toBe(200);
    expect((await cached(url)).status).toBe(200);
    expect(doFetch).toHaveBeenCalledTimes(3);
  });

  it('drops a failed read so the next caller tries again', async () => {
    const doFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(json({ ok: true }));
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    const url = `${GATEWAY}/catalog/v1/categories`;
    await expect(cached(url)).rejects.toThrow('fetch failed');
    expect((await cached(url)).status).toBe(200);
  });

  it('sends a read with a token to the network every time, with its own init', async () => {
    const doFetch = vi.fn(async () => json({}));
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    const init = { headers: { 'X-Preview-Token': 'secret' } };
    await cached(`${GATEWAY}/cms/v1/page`, init);
    await cached(`${GATEWAY}/cms/v1/page`, init);
    expect(doFetch).toHaveBeenCalledTimes(2);
    expect(doFetch).toHaveBeenLastCalledWith(`${GATEWAY}/cms/v1/page`, init);
    expect(prerenderReadCacheStats()).toMatchObject({ fetched: 0, hits: 0, passed: 2 });
  });

  it('lets one caller abandon a shared read without failing the others', async () => {
    let release: (response: Response) => void = () => {};
    const doFetch = vi.fn(
      () => new Promise<Response>((resolve) => (release = resolve))
    ) as unknown as typeof fetch;
    const cached = createPrerenderReadCache(GATEWAY, doFetch);
    const url = `${GATEWAY}/catalog/v1/products/x`;
    const controller = new AbortController();
    const leaving = cached(url, { signal: controller.signal });
    const staying = cached(url);
    controller.abort();
    await expect(leaving).rejects.toBeDefined();
    release(json({ slug: 'x' }));
    expect(await (await staying).json()).toEqual({ slug: 'x' });
    // The shared read is made without any caller's signal.
    expect((doFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[1]).not.toHaveProperty(
      'signal'
    );
  });
});
