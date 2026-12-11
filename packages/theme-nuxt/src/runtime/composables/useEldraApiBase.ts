import { useRuntimeConfig } from 'nuxt/app';
import { resolveApiBase, type EldraApiBase } from '../apiBase';

/**
 * Where this page's gateway clients send their requests (`../apiBase.ts`): the site's own
 * `/_eldra/api` in a browser on a site Eldra's router serves, so the session cookie goes along,
 * else the configured gateway URL. `accounts` says whether the sign-in routes (`/_eldra/account/*`)
 * exist here. Read it once, in a plugin or `setup()`.
 */
export function useEldraApiBase(): EldraApiBase {
  const config = useRuntimeConfig().public as {
    eldra?: { gatewayUrl?: string; sameOriginApi?: boolean };
    eldraSeo?: { isPreview?: boolean };
  };
  return resolveApiBase({
    gatewayUrl: config.eldra?.gatewayUrl ?? '',
    sameOriginApi: config.eldra?.sameOriginApi === true,
    preview: config.eldraSeo?.isPreview !== false,
    location: import.meta.client ? window.location : undefined,
  });
}
