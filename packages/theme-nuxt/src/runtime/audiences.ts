import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Who may see a page (WS-1946): everyone (the default), signed-out visitors or signed-in ones, a
 * signed-in page optionally narrowed to business customers (`customerType: "COMPANY"`) and to
 * customers on chosen price lists. The value is the platform's, one shape wherever it is set: a
 * page's `audience` field, and a route template target's record when the record carries one.
 */
export interface PageAudience {
  audience: 'SIGNED_OUT' | 'SIGNED_IN';
  customerType?: 'COMPANY';
  priceListIds?: string[];
}

/**
 * `.eldra/audiences.json`: every prerendered address only some visitors may see, and who, so the
 * site's router can check the visitor before it serves the page or its `_payload.json`. An
 * address for everyone is left out; a build with none still writes the file, with no routes, so a
 * router can tell a build that has no protected pages from one built before audiences existed.
 *
 * ```json
 * { "version": 1, "routes": { "/members": { "audience": "SIGNED_IN", "customerType": "COMPANY" } } }
 * ```
 *
 * Route keys are the paths Nitro prerendered, exactly as requested (`/members`, `/en-US/members`).
 */
export interface AudiencesFile {
  version: 1;
  routes: Record<string, PageAudience>;
}

export const AUDIENCES_PATH = '.eldra/audiences.json';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_PRICE_LISTS = 50;
const KEYS = new Set(['audience', 'customerType', 'priceListIds']);

/** What `parsePageAudience` answers: everyone, a restricted audience, or a value it cannot read. */
export type AudienceReading =
  | { kind: 'everyone' }
  | { kind: 'restricted'; audience: PageAudience }
  | { kind: 'invalid' };

/**
 * Reads a record's audience. Absent or `null` is everyone. Anything that is not exactly the
 * platform's shape is `invalid`, which the build treats as a page nobody may be shown: it leaves
 * the address out rather than publish a page whose audience it cannot honour.
 */
export function parsePageAudience(value: unknown): AudienceReading {
  if (value === undefined || value === null) return { kind: 'everyone' };
  if (typeof value !== 'object' || Array.isArray(value)) return { kind: 'invalid' };
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !KEYS.has(key))) return { kind: 'invalid' };
  const { audience, customerType, priceListIds } = record;
  if (audience !== 'EVERYONE' && audience !== 'SIGNED_OUT' && audience !== 'SIGNED_IN') {
    return { kind: 'invalid' };
  }
  if (customerType !== undefined && customerType !== null && customerType !== 'COMPANY') {
    return { kind: 'invalid' };
  }
  let lists: string[] = [];
  if (priceListIds !== undefined && priceListIds !== null) {
    if (
      !Array.isArray(priceListIds) ||
      priceListIds.length > MAX_PRICE_LISTS ||
      !priceListIds.every((id) => typeof id === 'string' && UUID.test(id)) ||
      new Set(priceListIds).size !== priceListIds.length
    ) {
      return { kind: 'invalid' };
    }
    lists = [...(priceListIds as string[])].sort();
  }
  const narrowed = customerType === 'COMPANY' || lists.length > 0;
  if (audience !== 'SIGNED_IN' && narrowed) return { kind: 'invalid' };
  if (audience === 'EVERYONE') return { kind: 'everyone' };
  return {
    kind: 'restricted',
    audience: {
      audience,
      ...(customerType === 'COMPANY' ? { customerType: 'COMPANY' as const } : {}),
      ...(lists.length > 0 ? { priceListIds: lists } : {}),
    },
  };
}

/** Collects the restricted addresses of one build and writes them for the router. */
export function createAudiencesCollector(): {
  add: (path: string, audience: PageAudience) => void;
  has: (path: string) => boolean;
  clear: () => void;
  toJSON: () => AudiencesFile;
  write: (publicDir: string) => void;
} {
  const routes = new Map<string, PageAudience>();
  const toJSON = (): AudiencesFile => ({
    version: 1,
    routes: Object.fromEntries([...routes].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
  });
  return {
    add: (path, audience) => {
      routes.set(path, audience);
    },
    has: (path) => routes.has(path),
    clear: () => routes.clear(),
    toJSON,
    write(publicDir) {
      mkdirSync(join(publicDir, '.eldra'), { recursive: true });
      writeFileSync(join(publicDir, AUDIENCES_PATH), `${JSON.stringify(toJSON())}\n`);
    },
  };
}
