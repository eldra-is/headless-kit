import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { localePathFor, type EldraLocaleRouting } from './locales';

/** The path a theme prerenders its not-found page at (`nitro.prerender.routes`). */
export const NOT_FOUND_PATH = '/404';

/**
 * Puts each other language's prerendered not-found page (`is-IS/404/index.html`) at `is-IS/404.html`:
 * a host that answers an address it does not have with the nearest `404.html` above it, as Cloudflare
 * does, then answers `/is-IS/…` in that language. The first language's own `404.html` is the theme's.
 */
export function writeNotFoundPages(publicDir: string, routing: EldraLocaleRouting): void {
  for (const locale of routing.prefixed) {
    const path = localePathFor(NOT_FOUND_PATH, locale, routing);
    const page = join(publicDir, path, 'index.html');
    if (existsSync(page)) copyFileSync(page, join(publicDir, `${path}.html`));
  }
}
