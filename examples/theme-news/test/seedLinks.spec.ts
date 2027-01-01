import { describe, expect, it } from 'vitest';
import { starterSeeds, starterTemplateRoles } from '../app/templates';
import { deadLinks } from './support/deadLinks';

const seeds = starterSeeds();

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

  it('sees a link wherever it stands, and a part of a page that is not there', () => {
    expect(
      deadLinks([{ marks: [{ attrs: { href: '/pages/privacy' } }] }, '/?q=mug', '/#no-part'], 'x')
    ).toEqual([
      { at: 'x.0.marks.0.attrs.href', path: '/pages/privacy' },
      { at: 'x.2', path: '/#no-part' },
    ]);
  });
});
