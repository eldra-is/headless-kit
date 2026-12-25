import type { EldraClient } from '@eldrajs/sdk';

/**
 * The slice of an `@eldrajs/sdk` client this read needs; a whole `EldraClient` satisfies it. The
 * document is no typed method's, so the client's generic `request` carries it.
 */
export interface ContractVersionReader {
  request: EldraClient['request'];
}

/** How long the build waits for the answer; see `READ_TIMEOUT_MS` in `./designTokens.ts`. */
export const READ_TIMEOUT_MS = 10_000;

/**
 * The web contract version of the platform the site is built against, for
 * `runtimeConfig.public.eldra.contractVersion`: `info.version` of the OpenAPI document the gateway
 * publishes (`/public/openapi.json`, the one `@eldrajs/sdk/vite` generates types from), or `null`.
 *
 * It lets a theme tell "this platform says no" from "this platform is too old to say", and stop
 * carrying what it did for the older one. The platform only moves forward, so a built site knows a
 * version its platform is at **or past**. Read at build and never in the browser: the document is
 * some 300 kB.
 *
 * Fails to `null` without a warning: the site loses nothing by it, as a theme takes `null` for an
 * older platform.
 */
export async function readContractVersion(
  reader: ContractVersionReader | null
): Promise<string | null> {
  if (reader === null) return null;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error(`timed out after ${READ_TIMEOUT_MS}ms`)),
    READ_TIMEOUT_MS
  );
  try {
    const document = await reader.request<{ info?: { version?: unknown } } | null>({
      path: '/public/openapi.json',
      signal: controller.signal,
    });
    const version = document?.info?.version;
    return typeof version === 'string' && /^\d+\.\d+\.\d+/.test(version) ? version : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
