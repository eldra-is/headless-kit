import { describe, expect, it } from 'vitest';
import { starterSeeds, starterTemplateRoles } from '../app/templates';

/** Every value in `value` that is a path on the site itself, with where it stands. */
function sitePaths(value: unknown, at: string): Array<{ at: string; path: string }> {
  if (typeof value === 'string') return /^\/(?!\/)/.test(value) ? [{ at, path: value }] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, member]) => sitePaths(member, `${at}.${key}`));
}

const seeds = starterSeeds();
const pages = new Set([
  '/',
  ...seeds.flatMap((seed) => ('page' in seed ? `/${seed.page.slug}` : [])),
]);

/** The links in `value` that lead to no page the theme seeds. A product, a collection and a
 * category are the shop's own, so a link to one is dead on a new site too. */
const deadLinks = (value: unknown, at: string) =>
  sitePaths(value, at).filter(({ path }) => !pages.has(path.replace(/[?#].*$/, '')));

describe('the links a new site starts with', () => {
  it.each(seeds.map((seed) => ['page' in seed ? `/${seed.page.slug}` : seed.routePattern, seed]))(
    '%s links only to pages the theme seeds',
    (name, seed) => {
      expect(deadLinks((seed as (typeof seeds)[number]).blocks, String(name))).toEqual([]);
    }
  );

  it('the header and footer link only to pages the theme seeds', () => {
    expect(deadLinks(starterTemplateRoles(), 'roles')).toEqual([]);
  });

  it('sees a link wherever it stands, and the front page has some', () => {
    const home = seeds.find((seed) => 'routePattern' in seed && seed.routePattern === '/')!;
    expect(sitePaths(home.blocks, '/').map(({ path }) => path)).toEqual(['/products', '/search']);
    expect(
      deadLinks([{ marks: [{ attrs: { href: '/pages/privacy' } }] }, '/search?q=mug'], 'x')
    ).toEqual([{ at: 'x.0.marks.0.attrs.href', path: '/pages/privacy' }]);
  });
});
