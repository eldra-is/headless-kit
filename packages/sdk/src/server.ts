/**
 * The site router's account and API proxy, for a storefront you host yourself (WS-1931). On a site
 * Eldra serves, the router passes `/_eldra/account/*` and `/_eldra/api/*` on the shop's own host to
 * web-gateway and signs each request for the shop's organisation. A storefront with its own server
 * mounts this handler on the same paths instead and signs with a storefront server key Studio
 * issues, so the session cookie stays first-party and `/_eldra/api` is same-origin, exactly as on a
 * router-hosted site. Web standards only: Cloudflare Workers, Node 20+, Deno, Bun.
 *
 * The cookie names, the header allowlist and the signing string are the router's
 * (`eldra-router.v1`), and web-gateway checks a router's signature and a storefront server key's
 * the same way. See docs/business-login.md.
 */
export interface EldraGatewayProxyOptions {
  /**
   * web-gateway's own origin, `https://origin-web.eldra.app` in production: no path, no
   * credentials, `https:` (`http:` only for `localhost` or `127.0.0.1`). Never the public API host
   * (`web.eldra.app`), whose proxy passes no cookie and no router headers.
   */
  gatewayOrigin: string;
  /** The organisation's UUID, lowercase. */
  orgId: string;
  /** The storefront server key, `eldra_ssk_…` as Studio shows it once. A server secret. */
  key: string;
  /**
   * The visitor's address, for web-gateway's per-address limits. Default: `CF-Connecting-IP`,
   * which only Cloudflare sets reliably; elsewhere a visitor can send it, so give your platform's
   * own answer. A value that is not an IP address is sent as none.
   */
  clientIp?: (request: Request) => string | undefined;
  fetch?: typeof fetch;
  /** Unix milliseconds (tests). */
  now?: () => number;
}

/** A request on `/_eldra/account/*` or `/_eldra/api/*` answered by web-gateway; `null` for any other path. */
export type EldraGatewayProxy = (request: Request) => Promise<Response | null>;

// Not imported from ./session, which would load the whole client with this entry.
const ACCOUNT_PATH = '/_eldra/account';
const API_PATH = '/_eldra/api';
const SIGNATURE_CONTEXT = 'eldra-router.v1';
const GATEWAY_API_BASE = '/api';
const COOKIES = ['__Host-eldra_session', '__Host-eldra_pc'];
// Every Eldra token is eldra_<kind>_<43 base62>_<6 base62 CRC32 of the rest> (web-studio-core pkg/eldratoken).
const KEY = /^eldra_ssk_[0-9A-Za-z]{43}_([0-9A-Za-z]{6})$/;
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
// The kid and the HMAC key are derived from the token as identity-service derives them (serverkey.Derive).
const KID_CONTEXT = 'eldra/storefront-server-key/kid/v1';
const SECRET_CONTEXT = 'eldra/storefront-server-key/hmac/v1';
const ORG_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// What a browser's request may carry to web-gateway; everything else (Authorization, X-Customer-Id,
// X-Org-Id, CF-Connecting-IP, any X-Eldra-Router-*) is dropped. The router's list, unchanged.
const REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'cache-control',
  'content-type',
  'if-none-match',
  'idempotency-key',
  'origin',
  'sec-fetch-dest',
  'sec-fetch-mode',
  'sec-fetch-site',
  'traceparent',
  'user-agent',
  'x-cart-token',
  'x-order-token',
  'access-control-request-headers',
  'access-control-request-method',
];

// Hop-by-hop, plus the two every server-side fetch invalidates by decoding the body for us.
const DROPPED_RESPONSE_HEADERS = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
  'set-cookie',
];

const NULL_BODY_STATUSES = [101, 204, 205, 304];

const encoder = new TextEncoder();

/** What a router or a storefront server signs, byte for byte as web-gateway checks it. */
export function routerSigningString(
  ts: string,
  host: string,
  orgId: string,
  clientIp: string,
  method: string,
  upstreamPathWithQuery: string
): string {
  return `${SIGNATURE_CONTEXT}\n${ts}\n${host}\n${orgId}\n${clientIp}\n${method.toUpperCase()}\n${upstreamPathWithQuery}`;
}

/**
 * A handler for `/_eldra/account/*` and `/_eldra/api/*`: mount it before your own routes and fall
 * through when it answers `null`. Throws when an option is unusable, never naming the key.
 */
export function createEldraGatewayProxy(options: EldraGatewayProxyOptions): EldraGatewayProxy {
  const origin = gatewayOrigin(options.gatewayOrigin);
  if (!origin) {
    throw new Error(
      'createEldraGatewayProxy: gatewayOrigin must be an https origin with no path, such as https://origin-web.eldra.app'
    );
  }
  if (
    typeof options.orgId !== 'string' ||
    !ORG_ID.test(options.orgId) ||
    /^[0-]+$/.test(options.orgId)
  ) {
    throw new Error("createEldraGatewayProxy: orgId must be the organisation's UUID, lowercase");
  }
  const token = typeof options.key === 'string' ? options.key.trim() : '';
  const match = KEY.exec(token);
  if (!match || checksum(token.slice(0, -match[1]!.length - 1)) !== match[1]) {
    throw new Error(
      'createEldraGatewayProxy: key must be a storefront server key, eldra_ssk_…, as Studio shows it'
    );
  }
  const orgId = options.orgId;
  const send = options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const clientIpOf =
    options.clientIp ??
    ((request: Request) => request.headers.get('cf-connecting-ip') ?? undefined);
  // Only a settled key is kept: a Worker must not await a promise another request started.
  let signer: { kid: string; key: CryptoKey } | undefined;

  return async (request) => {
    const visitor = new URL(request.url);
    const path = gatewayPathFor(visitor.pathname, visitor.search);
    if (path === null) return null;
    const upstream = new URL(`${origin}${path}`);
    if (upstream.search === '') upstream.search = '';
    const upstreamPath = `${upstream.pathname}${upstream.search}`;

    const headers = new Headers();
    for (const name of REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    const cookie = gatewayCookie(request.headers.get('cookie'));
    if (cookie) headers.set('cookie', cookie);

    const method = request.method.toUpperCase();
    const ts = String(Math.floor(now() / 1000));
    const host = visitor.hostname.toLowerCase();
    const clientIp = ipAddress(clientIpOf(request));
    signer ??= await deriveSigner(token);
    const mac = await crypto.subtle.sign(
      'HMAC',
      signer.key,
      encoder.encode(routerSigningString(ts, host, orgId, clientIp, method, upstreamPath))
    );
    headers.set('x-eldra-router-org', orgId);
    headers.set('x-eldra-router-host', host);
    headers.set('x-eldra-router-ts', ts);
    headers.set('x-eldra-router-client-ip', clientIp);
    headers.set('x-eldra-router-sig', `${signer.kid}:${base64url(new Uint8Array(mac))}`);

    const hasBody = method !== 'GET' && method !== 'HEAD' && request.body !== null;
    let response: Response;
    try {
      // No `cache` member: Workers before the 2024-11-11 compatibility date throw on it.
      response = await send(upstream.toString(), {
        method,
        headers,
        redirect: 'manual',
        ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
      } as RequestInit);
    } catch {
      return unavailable();
    }
    const outgoing = new Headers();
    response.headers.forEach((value, name) => {
      if (!DROPPED_RESPONSE_HEADERS.includes(name.toLowerCase())) outgoing.set(name, value);
    });
    for (const value of gatewaySetCookies(response.headers)) outgoing.append('set-cookie', value);
    const empty = method === 'HEAD' || NULL_BODY_STATUSES.includes(response.status);
    return new Response(empty ? null : response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: outgoing,
    });
  };
}

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function gatewayPathFor(pathname: string, search: string): string | null {
  if (under(pathname, API_PATH)) {
    return `${GATEWAY_API_BASE}${pathname.slice(API_PATH.length) || '/'}${search}`;
  }
  return under(pathname, ACCOUNT_PATH) ? `${pathname}${search}` : null;
}

function gatewayOrigin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) ||
      url.username ||
      url.password ||
      url.origin !== raw.replace(/\/$/, '')
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

// web-gateway refuses the whole request when the signed address does not parse, so anything else is sent as none.
function ipAddress(value: string | undefined): string {
  const ip = value?.trim() ?? '';
  if (IPV4.test(ip)) return ip;
  if (!ip.includes(':') || !/^[0-9A-Fa-f:.]{2,45}$/.test(ip)) return '';
  try {
    new URL(`http://[${ip}]/`);
    return ip;
  } catch {
    return '';
  }
}

function gatewayCookie(header: string | null): string | null {
  if (!header) return null;
  const kept: string[] = [];
  const seen = new Set<string>();
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    if (!COOKIES.includes(name) || seen.has(name)) continue;
    seen.add(name);
    kept.push(`${name}=${part.slice(index + 1).trim()}`);
  }
  return kept.length ? kept.join('; ') : null;
}

function gatewaySetCookies(headers: Headers): string[] {
  const all = headers as Headers & {
    getSetCookie?: () => string[];
    getAll?: (name: string) => string[];
  };
  const cookies =
    typeof all.getSetCookie === 'function'
      ? all.getSetCookie()
      : typeof all.getAll === 'function'
        ? all.getAll('set-cookie')
        : [headers.get('set-cookie')].filter((value): value is string => value !== null);
  return cookies.filter((cookie) => {
    const index = cookie.indexOf('=');
    return index > 0 && COOKIES.includes(cookie.slice(0, index).trim());
  });
}

function unavailable(): Response {
  return new Response(
    JSON.stringify({
      status: 502,
      title: 'Bad Gateway',
      detail: 'The account service could not be reached.',
      errorId: 'ROUTER_GATEWAY_UNAVAILABLE',
    }),
    {
      status: 502,
      headers: {
        'content-type': 'application/problem+json',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    }
  );
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function sha256(context: string, token: string): Promise<Uint8Array> {
  return new Uint8Array(
    await crypto.subtle.digest('SHA-256', encoder.encode(`${context}\0${token}`))
  );
}

async function deriveSigner(token: string): Promise<{ kid: string; key: CryptoKey }> {
  const kid = Array.from(await sha256(KID_CONTEXT, token), (byte) =>
    byte.toString(16).padStart(2, '0')
  )
    .join('')
    .slice(0, 32);
  const key = await crypto.subtle.importKey(
    'raw',
    (await sha256(SECRET_CONTEXT, token)) as Uint8Array<ArrayBuffer>,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return { kid: `ssk_${kid}`, key };
}

let crcTable: Uint32Array | undefined;

// CRC32 (IEEE) in six base62 digits, as pkg/eldratoken writes a token's checksum.
function checksum(body: string): string {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of encoder.encode(body)) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  let rest = (crc ^ 0xffffffff) >>> 0;
  let out = '';
  for (let i = 0; i < 6; i++) {
    out = BASE62[rest % 62] + out;
    rest = Math.floor(rest / 62);
  }
  return out;
}
