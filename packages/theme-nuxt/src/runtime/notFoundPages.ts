import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { localePathFor, type EldraLocaleRouting } from './locales';

/** The path a theme prerenders its not-found page at (`nitro.prerender.routes`). */
export const NOT_FOUND_PATH = '/404';

/** The part of a Nuxt page this reads. */
export interface PageRoute {
  path: string;
  children?: readonly PageRoute[];
  alias?: string | readonly string[];
}

/** Whether one of a theme's pages answers a path, by the patterns Nuxt makes of their file names. */
export function matchesPage(path: string, pages: readonly PageRoute[], parent = ''): boolean {
  return pages.some((page) =>
    [page.path, ...[page.alias ?? []].flat()].some((own) => {
      const full = own.startsWith('/') ? own : `${parent}/${own}`.replace(/\/+$/, '');
      return (
        patternOf(full).test(path) ||
        (page.children !== undefined && matchesPage(path, page.children, full))
      );
    })
  );
}

const PARAM = /:\w+(\((?:[^()]|\([^()]*\))*\))?([*+?]?)/g;

function patternOf(route: string): RegExp {
  const parts = route.split(/\/(?![^(]*\))/).filter((part) => part !== '');
  const source = parts.map((part) => {
    const whole = new RegExp(`^${PARAM.source}$`).exec(part);
    const one = (custom: string | undefined) => `(?:${custom?.slice(1, -1) || '[^/]+?'})`;
    if (whole !== null) {
      const param = one(whole[1]);
      if (whole[2] === '*') return `(?:/${param}(?:/${param})*)?`;
      if (whole[2] === '+') return `/${param}(?:/${param})*`;
      return whole[2] === '?' ? `(?:/${param})?` : `/${param}`;
    }
    let at = 0;
    let out = '/';
    for (const found of part.matchAll(PARAM)) {
      out += literal(part.slice(at, found.index)) + one(found[1]) + (found[2] === '?' ? '?' : '');
      at = found.index + found[0].length;
    }
    return out + literal(part.slice(at));
  });
  return new RegExp(`^${source.join('')}/?$`, 'i');
}

const literal = (text: string) => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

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
