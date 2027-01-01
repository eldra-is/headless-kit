import { starterSeeds } from '../../app/templates';

/** Every value in `value` that is a path on the site itself, with where it stands. */
function sitePaths(value: unknown, at: string): Array<{ at: string; path: string }> {
  if (typeof value === 'string') return /^\/[^/\s]|^\/$/.test(value) ? [{ at, path: value }] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, member]) => sitePaths(member, `${at}.${key}`));
}

const textsOf = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(textsOf) : [];
};

const sources = import.meta.glob<string>('../../blocks/*/Block.vue', {
  eager: true,
  query: '?raw',
  import: 'default',
});
/** The ids a block writes itself. */
const idsIn = (apiId: string): string[] =>
  [...(sources[`../../blocks/${apiId}/Block.vue`] ?? '').matchAll(/\sid="([^"]+)"/g)].map(
    ([, id]) => id!
  );

/** Each page a new site has, with what can follow "#" in a link to it: the ids its blocks write, and
 * whatever their fields hold, as one of them may be the id. */
const pages = new Map(
  starterSeeds().map(({ blocks, ...seed }) => [
    'page' in seed ? `/${seed.page.slug}` : seed.routePattern,
    new Set([
      ...textsOf(blocks),
      ...blocks.flatMap((block) => ('apiId' in block ? idsIn(block.apiId) : [])),
    ]),
  ])
);

/** The links in `value` that lead to no page the theme seeds, or to no part of it. A product, a
 * collection and a category are the shop's own, so a link to one is dead on a new site too. */
export const deadLinks = (value: unknown, at: string) =>
  sitePaths(value, at).filter(({ path }) => {
    const { pathname, hash } = new URL(path, 'https://site.example');
    const page = pages.get(pathname);
    return page === undefined || (hash !== '' && !page.has(hash.slice(1)));
  });
