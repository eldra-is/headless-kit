/**
 * **The same-origin API.** A site served by Eldra's site router (a static deploy through
 * `eldra-theme deploy`, or Eldra's own builds) reaches the web gateway through its own host: the
 * router passes `/_eldra/api/<rest>` to the gateway's `/api/<rest>`, with the visitor's session
 * cookie and the host's verified organisation. A browser read through it is therefore signed in
 * when the shopper is, and needs no CORS. The preview router passes `/_eldra/api` too, but not the
 * sign-in routes (`/_eldra/account/*`): a preview has no sign-in.
 *
 * The build (prerender) always reads the gateway directly: the router is only in front of the
 * deployed site.
 */
export const SAME_ORIGIN_API_PATH = '/_eldra/api';

/** `ELDRA_SAME_ORIGIN_API`: `on`/`true`/`1` or `off`/`false`/`0`; anything else is unset. */
export function parseSameOriginApiEnv(value: string | undefined): boolean | undefined {
  const normalized = (value ?? '').trim().toLowerCase();
  if (['on', 'true', '1', 'yes'].includes(normalized)) return true;
  if (['off', 'false', '0', 'no'].includes(normalized)) return false;
  return undefined;
}

/**
 * The module's decision, at build time: the `sameOriginApi` option, else `ELDRA_SAME_ORIGIN_API`,
 * else **off**. Off is the default until every platform a theme deploys to serves `/_eldra/api`:
 * turning it on where no router answers there would break every browser read of a deployed site.
 */
export function resolveSameOriginApi(input: {
  option: boolean | undefined;
  env: Record<string, string | undefined>;
}): boolean {
  return input.option ?? parseSameOriginApiEnv(input.env.ELDRA_SAME_ORIGIN_API) ?? false;
}

/** A developer's machine: no router serves it, so a local `nuxi generate` keeps reading the gateway. */
export function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === '::1'
  );
}

export interface EldraApiBase {
  /** Where a gateway client in this context sends its requests: absolute, with the `/api` prefix. */
  apiBase: string;
  /** True in a browser on a site the router serves: requests carry the session cookie. */
  sameOrigin: boolean;
  /** True where `/_eldra/account/*` exists: same-origin, and not a preview build. */
  accounts: boolean;
}

/**
 * The API base for the current context. Same-origin only in a browser, only when the build turned
 * it on, and never on a loopback host; everything else, the build's prerender included, keeps the
 * configured gateway URL.
 */
export function resolveApiBase(input: {
  gatewayUrl: string;
  sameOriginApi: boolean;
  preview: boolean;
  location: { origin: string; hostname: string } | undefined;
}): EldraApiBase {
  const { location } = input;
  if (
    !input.sameOriginApi ||
    location === undefined ||
    !/^https?:\/\//.test(location.origin) ||
    isLoopbackHost(location.hostname)
  ) {
    return { apiBase: input.gatewayUrl, sameOrigin: false, accounts: false };
  }
  return {
    apiBase: `${location.origin}${SAME_ORIGIN_API_PATH}`,
    sameOrigin: true,
    accounts: !input.preview,
  };
}
