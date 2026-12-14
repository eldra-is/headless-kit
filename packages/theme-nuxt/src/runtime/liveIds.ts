import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { collectLiveIds, type LiveIds } from '@eldrajs/sdk/live';

/**
 * `.eldra/live-ids.json`: for every prerendered page, the catalogue records whose live values it
 * renders (`data-eldra-live`, `@eldrajs/sdk/live`), so a router can read the current values of
 * exactly those records before it rewrites the page. A page that marks nothing is left out.
 *
 * ```json
 * { "version": 1, "routes": { "/products/oat": { "product": ["p1"], "variant": ["v1"] } } }
 * ```
 *
 * A page with a listing also names its list (`"list": ["/catalog/v1/products/list?…"]`, WS-2046), so the
 * router can ask the edge for that list's price range in the visitor's currency.
 *
 * Route keys are the paths Nitro prerendered, exactly as requested (`/`, `/en-US/products/oat`).
 */
export interface LiveIdsFile {
  version: 1;
  routes: Record<string, LiveIds>;
}

export const LIVE_IDS_PATH = '.eldra/live-ids.json';

/** The slice of Nitro's prerendered route this reads. */
export interface PrerenderedRoute {
  route: string;
  contents?: string;
  contentType?: string;
  error?: unknown;
  skip?: boolean;
}

/** Collects the live ids of each prerendered HTML page, for one build. */
export function createLiveIdsCollector(): {
  add: (route: PrerenderedRoute) => void;
  clear: () => void;
  toJSON: () => LiveIdsFile;
  write: (publicDir: string) => void;
} {
  const routes = new Map<string, LiveIds>();
  const toJSON = (): LiveIdsFile => ({
    version: 1,
    routes: Object.fromEntries([...routes].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
  });
  return {
    add(route) {
      if (route.error || route.skip || typeof route.contents !== 'string') return;
      if (route.contentType !== undefined && !route.contentType.startsWith('text/html')) return;
      const ids = collectLiveIds(route.contents);
      if (ids.product.length === 0 && ids.variant.length === 0 && ids.list === undefined)
        routes.delete(route.route);
      else routes.set(route.route, ids);
    },
    clear: () => routes.clear(),
    toJSON,
    write(publicDir) {
      mkdirSync(join(publicDir, '.eldra'), { recursive: true });
      writeFileSync(join(publicDir, LIVE_IDS_PATH), `${JSON.stringify(toJSON())}\n`);
    },
  };
}
