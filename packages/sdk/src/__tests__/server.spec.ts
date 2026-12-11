import { createHash, createHmac } from 'node:crypto';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createEldraGatewayProxy,
  routerSigningString,
  type EldraGatewayProxyOptions,
} from '../server';

// The router's test vector (site-deploy-worker test/gateway-proxy.test.ts, customer-accounts CONTRACTS.md "Router to
// web-gateway"), which web-gateway's verifier is tested against too. The secret is the 32 bytes 0x00..0x1f.
const ROUTER_SECRET = Buffer.from([...Array(32).keys()]);
// A storefront server key, and its kid and HMAC key by the formula of web-studio-core serverkey.Derive (tested there
// with TestDeriveIsTheDocumentedFormula).
const KEY = 'eldra_ssk_KNXFnb8mVBso2UpLQjYcvNS8690SE50IKZ5dzkuzVK2_1BSF95';
const derived = (context: string) => createHash('sha256').update(`${context}\0${KEY}`).digest();
const KID = `ssk_${derived('eldra/storefront-server-key/kid/v1').toString('hex').slice(0, 32)}`;
const SECRET = derived('eldra/storefront-server-key/hmac/v1');
const VECTOR = {
  ts: '1765400000',
  host: 'shop.example.is',
  org: '123e4567-e89b-42d3-a456-426614174000',
  ip: '203.0.113.7',
};
const VECTOR_POST_TAG = 'g09wIgQ1CgRuK-D13vufryVtaBPIHyu0ul4pqr464mM';
const GATEWAY = 'https://origin-web.test';
const SESSION = 'S'.repeat(43);

type Sent = { url: string; init: RequestInit; headers: Headers };

function gateway(answer: () => Response = () => Response.json({ ok: true })) {
  const sent: Sent[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ url: String(input), init: init ?? {}, headers: new Headers(init?.headers) });
    return answer();
  });
  return { sent, fetch: fetch as unknown as typeof globalThis.fetch };
}

function proxy(fetch: typeof globalThis.fetch, options: Partial<EldraGatewayProxyOptions> = {}) {
  return createEldraGatewayProxy({
    gatewayOrigin: GATEWAY,
    orgId: VECTOR.org,
    key: KEY,
    fetch,
    now: () => Number(VECTOR.ts) * 1000,
    ...options,
  });
}

function nodeSignature(signing: string, secret: Buffer = SECRET): string {
  return createHmac('sha256', secret).update(signing).digest('base64url');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the signature', () => {
  it('is the router contract string, HMAC-SHA-256 as node:crypto computes it', () => {
    const claim = routerSigningString(
      VECTOR.ts,
      VECTOR.host,
      VECTOR.org,
      VECTOR.ip,
      'post',
      '/_eldra/account/claim'
    );
    expect(claim).toBe(
      'eldra-router.v1\n1765400000\nshop.example.is\n123e4567-e89b-42d3-a456-426614174000\n203.0.113.7\nPOST\n/_eldra/account/claim'
    );
    expect(nodeSignature(claim, ROUTER_SECRET)).toBe(VECTOR_POST_TAG);
  });

  it('sends the vector with the key id, the signed headers and nothing the visitor sent in their place', async () => {
    const { sent, fetch } = gateway(() => new Response(null, { status: 204 }));
    const response = await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/account/claim', {
        method: 'POST',
        headers: {
          'cf-connecting-ip': VECTOR.ip,
          'x-eldra-router-client-ip': '10.0.0.1',
          'x-eldra-router-org': '999e4567-e89b-42d3-a456-426614174000',
          'x-eldra-router-sig': 'ssk_x:forged',
          'X-Eldra-Router-Host': 'evil.example',
          'x-eldra-router-ts': '1',
        },
      })
    );
    expect(response?.status).toBe(204);
    const [request] = sent;
    expect(request!.url).toBe(`${GATEWAY}/_eldra/account/claim`);
    expect(request!.headers.get('x-eldra-router-sig')).toBe(
      `${KID}:${nodeSignature(routerSigningString(VECTOR.ts, VECTOR.host, VECTOR.org, VECTOR.ip, 'POST', '/_eldra/account/claim'))}`
    );
    expect(request!.headers.get('x-eldra-router-ts')).toBe(VECTOR.ts);
    expect(request!.headers.get('x-eldra-router-host')).toBe(VECTOR.host);
    expect(request!.headers.get('x-eldra-router-org')).toBe(VECTOR.org);
    expect(request!.headers.get('x-eldra-router-client-ip')).toBe(VECTOR.ip);
    expect(request!.headers.get('cf-connecting-ip')).toBeNull();
  });

  it('signs the API request-target web-gateway receives', async () => {
    const { sent, fetch } = gateway();
    await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/api/catalog/v1/products?limit=2&q=oat', {
        headers: { 'cf-connecting-ip': VECTOR.ip },
      })
    );
    expect(sent[0]!.url).toBe(`${GATEWAY}/api/catalog/v1/products?limit=2&q=oat`);
    expect(sent[0]!.headers.get('x-eldra-router-sig')).toBe(
      `${KID}:${nodeSignature(routerSigningString(VECTOR.ts, VECTOR.host, VECTOR.org, VECTOR.ip, 'GET', '/api/catalog/v1/products?limit=2&q=oat'))}`
    );
  });

  it('signs the hostname alone, lowercased, without the port', async () => {
    const { sent, fetch } = gateway();
    await proxy(fetch)(new Request('https://Shop.Example.IS:8443/_eldra/api/a'));
    expect(sent[0]!.headers.get('x-eldra-router-host')).toBe('shop.example.is');
    expect(sent[0]!.headers.get('x-eldra-router-sig')).toBe(
      `${KID}:${nodeSignature(routerSigningString(VECTOR.ts, 'shop.example.is', VECTOR.org, '', 'GET', '/api/a'))}`
    );
  });

  it('signs and sends an empty address for anything that is not one', async () => {
    for (const ip of [
      undefined,
      'not an ip',
      '1.2.3.4, 5.6.7.8',
      'abc',
      '1.2.3.04',
      '256.1.1.1',
      '1::2::3',
    ]) {
      const { sent, fetch } = gateway();
      await proxy(fetch)(
        new Request('https://shop.example.is/_eldra/api/a', {
          headers: ip === undefined ? {} : { 'cf-connecting-ip': ip },
        })
      );
      expect(sent[0]!.headers.get('x-eldra-router-client-ip'), String(ip)).toBe('');
      expect(sent[0]!.headers.get('x-eldra-router-sig'), String(ip)).toBe(
        `${KID}:${nodeSignature(routerSigningString(VECTOR.ts, VECTOR.host, VECTOR.org, '', 'GET', '/api/a'))}`
      );
    }
  });

  it('takes the address from clientIp when given, IPv6 included', async () => {
    for (const ip of ['2001:db8::1', '::ffff:192.0.2.1', '192.0.2.1']) {
      const { sent, fetch } = gateway();
      await proxy(fetch, { clientIp: () => ip })(
        new Request('https://shop.example.is/_eldra/api/a', {
          headers: { 'cf-connecting-ip': '203.0.113.9' },
        })
      );
      expect(sent[0]!.headers.get('x-eldra-router-client-ip')).toBe(ip);
    }
  });

  it('imports the key once', async () => {
    const importKey = vi.spyOn(crypto.subtle, 'importKey');
    const { fetch } = gateway();
    const handler = proxy(fetch);
    await handler(new Request('https://shop.example.is/_eldra/api/a'));
    await handler(new Request('https://shop.example.is/_eldra/api/b'));
    expect(importKey).toHaveBeenCalledTimes(1);
  });
});

describe('paths', () => {
  it('maps the two prefixes and keeps the query', async () => {
    const cases: [string, string][] = [
      ['/_eldra/account/login?returnTo=%2Fa', '/_eldra/account/login?returnTo=%2Fa'],
      ['/_eldra/account', '/_eldra/account'],
      ['/_eldra/api/catalog/v1/products?q=1', '/api/catalog/v1/products?q=1'],
      ['/_eldra/api', '/api/'],
      ['/_eldra/api/a?', '/api/a'],
    ];
    for (const [visitor, upstream] of cases) {
      const { sent, fetch } = gateway();
      await proxy(fetch)(new Request(`https://shop.example.is${visitor}`));
      expect(sent[0]!.url, visitor).toBe(`${GATEWAY}${upstream}`);
    }
  });

  it('answers null for every other path, and sends nothing', async () => {
    const { sent, fetch } = gateway();
    const handler = proxy(fetch);
    for (const other of [
      '/',
      '/_eldra/accounts',
      '/_eldra/apix',
      '/_eldra/live/a',
      '/api/cart',
      '/products/a',
    ]) {
      expect(await handler(new Request(`https://shop.example.is${other}`)), other).toBeNull();
    }
    expect(sent).toHaveLength(0);
  });
});

describe('what goes up', () => {
  it('sends only the allowlisted headers and the two cookies', async () => {
    const { sent, fetch } = gateway();
    const allowed = {
      accept: 'application/json',
      'accept-language': 'is',
      'cache-control': 'no-cache',
      'content-type': 'application/json',
      'if-none-match': '"e"',
      'idempotency-key': 'i',
      origin: 'https://shop.example.is',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      'user-agent': 'test',
      'x-cart-token': 'c',
      'x-order-token': 'o',
      'access-control-request-headers': 'content-type',
      'access-control-request-method': 'POST',
    };
    await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/account/session', {
        headers: {
          ...allowed,
          cookie: `visitor=1; __Host-eldra_session=${SESSION}; eldra_currency=EUR; __Host-eldra_pc=abc; __Host-eldra_session=second`,
          authorization: 'Bearer t',
          'x-customer-id': 'c',
          'x-org-id': '999e4567-e89b-42d3-a456-426614174000',
          'x-forwarded-for': '10.0.0.1',
          'x-eldra-verified-router-host': 'evil.example',
          host: 'evil.example',
        },
      })
    );
    const headers = Object.fromEntries(sent[0]!.headers);
    const signed = Object.keys(headers).filter((name) => name.startsWith('x-eldra-router-'));
    expect(signed.sort()).toEqual([
      'x-eldra-router-client-ip',
      'x-eldra-router-host',
      'x-eldra-router-org',
      'x-eldra-router-sig',
      'x-eldra-router-ts',
    ]);
    for (const name of signed) delete headers[name];
    expect(headers).toEqual({
      ...allowed,
      cookie: `__Host-eldra_session=${SESSION}; __Host-eldra_pc=abc`,
    });
    expect(sent[0]!.init.redirect).toBe('manual');
  });

  it('sends no cookie header when neither cookie is there', async () => {
    const { sent, fetch } = gateway();
    await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/api/a', {
        headers: { cookie: 'a=1; eldra_session=s' },
      })
    );
    expect(sent[0]!.headers.get('cookie')).toBeNull();
  });

  it('streams the body with the method, and sends none on GET', async () => {
    const { sent, fetch } = gateway(() => new Response('{}', { status: 201 }));
    const handler = proxy(fetch);
    const response = await handler(
      new Request('https://shop.example.is/_eldra/api/shopping-cart/v1/cart?locale=is', {
        method: 'POST',
        body: '{"currency":"ISK"}',
        headers: { 'content-type': 'application/json' },
      })
    );
    expect(response?.status).toBe(201);
    expect(sent[0]!.init.method).toBe('POST');
    expect(await new Response(sent[0]!.init.body).text()).toBe('{"currency":"ISK"}');
    for (const method of ['PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      await handler(new Request('https://shop.example.is/_eldra/api/x', { method }));
    }
    await handler(new Request('https://shop.example.is/_eldra/api/x'));
    expect(sent.map((entry) => entry.init.method)).toEqual([
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
      'GET',
    ]);
    expect(sent[5]!.init.body).toBeUndefined();
  });
});

describe('what comes back', () => {
  it('passes status, body, Location and headers, with only the two cookies set', async () => {
    const { fetch } = gateway(() => {
      const headers = new Headers({
        location: 'https://shop.example.is/account',
        'cache-control': 'no-store',
        'x-request-id': 'r',
        connection: 'keep-alive',
        'content-encoding': 'gzip',
        'content-length': '9',
      });
      headers.append(
        'set-cookie',
        '__Host-eldra_session=n; Path=/; Secure; HttpOnly; SameSite=Lax'
      );
      headers.append('set-cookie', 'tracker=1; Path=/');
      headers.append('set-cookie', '__Host-eldra_pc=c; Path=/; Secure; SameSite=Lax; Max-Age=300');
      headers.append('set-cookie', '__Host-eldra_session_other=1');
      return new Response('signed in', { status: 302, statusText: 'Found', headers });
    });
    const response = (await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/account/callback?code=x')
    ))!;
    expect(response.status).toBe(302);
    expect(response.statusText).toBe('Found');
    expect(await response.text()).toBe('signed in');
    expect(response.headers.get('location')).toBe('https://shop.example.is/account');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toBe('r');
    expect(response.headers.get('connection')).toBeNull();
    expect(response.headers.get('content-encoding')).toBeNull();
    expect(response.headers.get('content-length')).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([
      '__Host-eldra_session=n; Path=/; Secure; HttpOnly; SameSite=Lax',
      '__Host-eldra_pc=c; Path=/; Secure; SameSite=Lax; Max-Age=300',
    ]);
  });

  it('answers HEAD and 204 with no body', async () => {
    const { fetch } = gateway(() => new Response('x', { status: 200 }));
    const head = (await proxy(fetch)(
      new Request('https://shop.example.is/_eldra/api/a', { method: 'HEAD' })
    ))!;
    expect(head.body).toBeNull();
    const none = gateway(() => new Response(null, { status: 204 }));
    expect(
      (await proxy(none.fetch)(new Request('https://shop.example.is/_eldra/api/a')))!.status
    ).toBe(204);
  });

  it('answers 502 ROUTER_GATEWAY_UNAVAILABLE when web-gateway cannot be reached', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof globalThis.fetch;
    const response = (await proxy(fetch)(new Request('https://shop.example.is/_eldra/api/a')))!;
    expect(response.status).toBe(502);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ errorId: 'ROUTER_GATEWAY_UNAVAILABLE' });
  });
});

describe('options', () => {
  it('accepts the key as Studio shows it, or with a trailing newline', () => {
    const { fetch } = gateway();
    for (const key of [KEY, `${KEY}\n`, ` ${KEY} `]) {
      expect(() => proxy(fetch, { key })).not.toThrow();
    }
    expect(() => proxy(fetch, { gatewayOrigin: 'http://localhost:8080' })).not.toThrow();
    expect(() => proxy(fetch, { gatewayOrigin: 'http://127.0.0.1:8080/' })).not.toThrow();
  });

  it('refuses an unusable gateway origin', () => {
    const { fetch } = gateway();
    for (const gatewayOrigin of [
      '',
      'origin-web.eldra.app',
      'http://origin-web.eldra.app',
      'https://origin-web.eldra.app/api',
      'https://origin-web.eldra.app?x=1',
      'https://user:pass@origin-web.eldra.app',
      'ftp://origin-web.eldra.app',
    ]) {
      expect(() => proxy(fetch, { gatewayOrigin }), gatewayOrigin).toThrow(/gatewayOrigin/);
    }
  });

  it('refuses an organisation that is not a lowercase UUID', () => {
    const { fetch } = gateway();
    for (const orgId of [
      '',
      'shop',
      VECTOR.org.toUpperCase(),
      '00000000-0000-0000-0000-000000000000',
      `${VECTOR.org} `,
    ]) {
      expect(() => proxy(fetch, { orgId }), orgId).toThrow(/orgId/);
    }
  });

  it('refuses a malformed or short key without naming it', () => {
    const { fetch } = gateway();
    const flipped = `${KEY.slice(0, 20)}${KEY[20] === 'A' ? 'B' : 'A'}${KEY.slice(21)}`;
    for (const key of [
      '',
      KEY.slice(10),
      KEY.replace('eldra_ssk_', 'eldra_bld_'),
      KEY.replace('eldra_ssk_', 'ELDRA_ssk_'),
      flipped,
      `${KEY.slice(0, -1)}0`,
      `${KID}:${SECRET.toString('base64url')}`,
      `${KEY},${KEY}`,
    ]) {
      let message = '';
      try {
        proxy(fetch, { key });
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message, key).toMatch(/storefront server key/);
      expect(message).not.toContain(KEY.slice(10, 53));
    }
  });
});

describe("with the runtime's own fetch", () => {
  it('streams a body up, keeps a redirect, and hands back a decoded body without its encoding', async () => {
    const received: {
      method?: string;
      url?: string;
      headers?: IncomingHttpHeaders;
      body?: string;
    } = {};
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        Object.assign(received, {
          method: req.method,
          url: req.url,
          headers: req.headers,
          body: Buffer.concat(chunks).toString(),
        });
        if (req.url?.startsWith('/_eldra/account')) {
          res.writeHead(302, { location: 'https://login.example/auth' }).end();
          return;
        }
        res
          .writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip' })
          .end(gzipSync('{"ok":true}'));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    try {
      const handler = createEldraGatewayProxy({
        gatewayOrigin: `http://127.0.0.1:${port}`,
        orgId: VECTOR.org,
        key: KEY,
      });
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"currency":'));
          controller.enqueue(new TextEncoder().encode('"ISK"}'));
          controller.close();
        },
      });
      const posted = (await handler(
        new Request('https://shop.example.is/_eldra/api/cart?x=1', {
          method: 'POST',
          body,
          headers: { 'content-type': 'application/json' },
          duplex: 'half',
        } as RequestInit)
      ))!;
      expect(received).toMatchObject({
        method: 'POST',
        url: '/api/cart?x=1',
        body: '{"currency":"ISK"}',
      });
      expect(received.headers?.['x-eldra-router-sig']).toMatch(
        /^ssk_[0-9a-f]{32}:[A-Za-z0-9_-]{43}$/
      );
      expect(posted.headers.get('content-encoding')).toBeNull();
      expect(await posted.json()).toEqual({ ok: true });

      const login = (await handler(
        new Request('https://shop.example.is/_eldra/account/login?returnTo=%2Fa')
      ))!;
      expect(received.url).toBe('/_eldra/account/login?returnTo=%2Fa');
      expect(login.status).toBe(302);
      expect(login.headers.get('location')).toBe('https://login.example/auth');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
