import { describe, expect, it } from 'vitest';
import type { EntryDoc } from '../clientTypes';
import { selectPublishedPages } from '../publishedPages';

const block = (schemaApiId: string, data: Record<string, unknown>) => ({
  id: `b-${schemaApiId}`,
  schemaApiId,
  data,
});
const page = (
  slug: string,
  publishedAt: string | null,
  blocks: unknown[],
  data: Record<string, unknown> = {}
): EntryDoc => ({ id: `p-${slug}`, publishedAt, data: { slug, title: slug, blocks, ...data } });

const body = { type: 'doc', content: [] };
const PAGES = [
  page('home', '2026-05-01T00:00:00Z', [block('hero', { heading: 'Welcome' })]),
  page('old', '2026-01-01T00:00:00Z', [
    block('navigation', {}),
    block('news:article', { title: 'Old', section: { value: 'sport', label: 'Sport' }, body }),
  ]),
  page('new', '2026-03-01T00:00:00Z', [block('article', { title: 'New', section: 'culture' })]),
  // Edited last, and dated by its author long before.
  page('dated', '2026-06-01T00:00:00Z', [
    block('article', { title: 'Dated', publishedAt: '2026-02-01T09:00:00Z', section: 'sport' }),
  ]),
];
const list = (query: object, context = {}) =>
  selectPublishedPages(PAGES, { block: 'article', ...query }, { themeId: 'news', ...context });

describe('selectPublishedPages', () => {
  it('lists the pages that hold the block, newest first by the date the author gave', () => {
    const { items, total } = list({});
    expect(total).toBe(3);
    expect(items.map(({ path, publishedAt }) => [path, publishedAt])).toEqual([
      ['/new', '2026-03-01T00:00:00Z'],
      ['/dated', '2026-02-01T09:00:00Z'],
      ['/old', '2026-01-01T00:00:00Z'],
    ]);
  });

  it("leaves the block's rich text out unless it is asked for, and answers only the fields asked for", () => {
    expect(list({}).items[2]!.data).not.toHaveProperty('body');
    expect(list({ fields: ['title', 'body'] }).items[2]!.data).toEqual({ title: 'Old', body });
  });

  it('filters by a field, a select as its option, and cuts after counting', () => {
    const sport = list({ where: { section: 'sport' }, limit: 1, offset: 1 });
    expect(sport).toMatchObject({ total: 2, items: [{ path: '/old' }] });
    expect(list({ where: { section: ['sport', 'culture'] } }).total).toBe(3);
    expect(list({ where: { section: 'weather' } }).total).toBe(0);
  });

  it('leaves out the page it stands on', () => {
    expect(list({ excludeCurrent: true }, { currentPath: '/new' }).total).toBe(2);
    expect(list({}, { currentPath: '/new' }).total).toBe(3);
  });

  it('never lists a page that only some visitors may see, or whose audience it cannot read', () => {
    const restricted = [
      page('members', null, [block('article', {})], { audience: { audience: 'SIGNED_IN' } }),
      page('odd', null, [block('article', {})], { audience: 'everyone?' }),
      page('open', null, [block('article', {})], { audience: { audience: 'EVERYONE' } }),
    ];
    const { items } = selectPublishedPages(restricted, { block: 'article' });
    expect(items.map(({ path }) => path)).toEqual(['/open']);
  });

  it("builds a child's path from every page of the site, and puts an undated page last", () => {
    const parent = page('news', null, []);
    const child = page('goal', null, [block('article', {})], { parent: { id: 'p-news' } });
    const { items } = selectPublishedPages(
      [child, ...PAGES],
      { block: 'article' },
      { allPages: [parent, child], themeId: 'news' }
    );
    expect(items.at(-1)).toMatchObject({ path: '/news/goal', publishedAt: null });
  });
});
