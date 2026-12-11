// Customer accounts on a storefront you host yourself: the site's own server answers /_eldra/account/* and
// /_eldra/api/* the way Eldra's site router does, signed with the shop's storefront server key. Shaped as a
// Cloudflare Worker; any runtime that hands you a Web `Request` mounts `handle` the same way. See
// docs/business-login.md.
import { createEldraGatewayProxy, type EldraGatewayProxy } from '@eldrajs/sdk/server';

export interface Env {
  /** web-gateway's own host, never the public API host. */
  ELDRA_GATEWAY_ORIGIN: string;
  ELDRA_ORG_ID: string;
  /** A secret (`wrangler secret put ELDRA_STOREFRONT_SERVER_KEY`), never a plain variable. */
  ELDRA_STOREFRONT_SERVER_KEY: string;
}

let proxy: EldraGatewayProxy | undefined;

export async function handle(request: Request, env: Env): Promise<Response> {
  proxy ??= createEldraGatewayProxy({
    gatewayOrigin: env.ELDRA_GATEWAY_ORIGIN,
    orgId: env.ELDRA_ORG_ID,
    key: env.ELDRA_STOREFRONT_SERVER_KEY,
  });
  return (await proxy(request)) ?? renderSite(request);
}

export default { fetch: handle };

// Your own pages, static assets or framework handler.
async function renderSite(_request: Request): Promise<Response> {
  return new Response('Not found', { status: 404 });
}

// Off Cloudflare, `CF-Connecting-IP` is whatever the visitor sends. Give the proxy the address your platform saw,
// as here behind a proxy that overwrites X-Real-IP on every request, or none.
export function nodeProxy(env: Env): EldraGatewayProxy {
  return createEldraGatewayProxy({
    gatewayOrigin: env.ELDRA_GATEWAY_ORIGIN,
    orgId: env.ELDRA_ORG_ID,
    key: env.ELDRA_STOREFRONT_SERVER_KEY,
    clientIp: (request) => request.headers.get('x-real-ip') ?? undefined,
  });
}
