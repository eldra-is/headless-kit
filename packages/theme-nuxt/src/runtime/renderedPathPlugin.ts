import { defineNuxtPlugin } from 'nuxt/app';

/**
 * A prerendered page hydrates at the path it was rendered for (WS-1720).
 *
 * The build writes `/about` as `about/index.html`, and a static host (the site's router, a preview
 * host) answers `/about` with a redirect to `/about/`. Nuxt's router starts at the address bar's
 * path when it differs from the rendered one only by that slash (`createCurrentLocation`), and a
 * catch-all page then has other params in the browser than on the server (`['about', '']` against
 * `['about']`): every link to the page itself was exact-active on the server and not in the
 * browser, so its `router-link-exact-active` class and `aria-current` failed to hydrate, and every
 * such page logged "Hydration completed but contains mismatches.". So, before the router reads the
 * address, the trailing slash the host added is taken off it again (`history.replaceState`, no
 * navigation): the address is the one every link on the site points at.
 *
 * Only for a prerendered page whose address differs from its rendered path by a trailing slash. A
 * draft preview session is treated the same, so the builder shows what Publish puts live; the one
 * address a session rewrites itself (a draft-only page on the not-found document,
 * `previewSessionRoute.ts`, which runs first) is written there without the slash, and this then
 * takes the slash off the address too. Ordered between Nuxt's payload revival (`order: -30`) and
 * its router (`enforce: 'pre'`, -20).
 */
export default defineNuxtPlugin({
  name: 'eldra-rendered-path',
  // After `previewSessionRoute.ts` (-25), so a draft-only page's path is already in the payload.
  order: -24,
  setup(nuxtApp) {
    if (import.meta.server || typeof window === 'undefined') return;
    if (!nuxtApp.payload.prerenderedAt) return;
    const address = renderedAddress(
      nuxtApp.payload.path,
      window.location,
      nuxtApp.$config.app.baseURL
    );
    if (address === undefined) return;
    try {
      window.history.replaceState(window.history.state, '', address);
    } catch {
      // A sandboxed document may refuse it; the page still works, with the mismatch.
    }
  },
});

/**
 * The address to show instead of `location` when it is the rendered path (`rendered`, without
 * `baseURL`) plus a trailing slash a host added, query and hash kept; else `undefined`.
 */
export function renderedAddress(
  rendered: unknown,
  location: { pathname: string; search: string; hash: string },
  baseURL = '/'
): string | undefined {
  if (typeof rendered !== 'string' || rendered === '') return undefined;
  // A hash-mode router reads the path from the hash, not the address bar's path.
  if (baseURL.includes('#')) return undefined;
  const renderedPath = rendered.split('?')[0] ?? rendered;
  if (renderedPath === '/' || renderedPath.endsWith('/')) return undefined;
  const prefix = baseURL.replace(/\/+$/, '');
  if (location.pathname !== `${prefix}${renderedPath}/`) return undefined;
  return `${prefix}${renderedPath}${location.search}${location.hash}`;
}
