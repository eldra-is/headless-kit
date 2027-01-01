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

  it('leaves out the values it is told to, and keeps a page that has none', () => {
    const pages = [...PAGES, page('plain', '2025-01-01T00:00:00Z', [block('article', {})])];
    const { items } = selectPublishedPages(
      pages,
      { block: 'article', whereNot: { section: ['sport', 'weather'] } },
      { themeId: 'news' }
    );
    expect(items.map(({ path }) => path)).toEqual(['/new', '/plain']);
  });

  it('lists only pages with a picture in a field', () => {
    const image = { assetId: 'a', url: 'https://media.test/a' };
    const pages = [
      page('with', null, [block('article', { image })]),
      page('among', null, [block('article', { image: [image] })]),
      page('without', null, [block('article', { image: null })]),
      page('gone', null, [block('article', { image: { assetId: 'b' } })]),
    ];
    const { items, total } = selectPublishedPages(pages, {
      block: 'article',
      withPicture: 'image',
    });
    expect(total).toBe(2);
    expect(items.map(({ path }) => path)).toEqual(['/among', '/with']);
  });

  it("follows the merchant's own order, and lists the rest after it, newest first", () => {
    const at = (slug: string, date: string, order?: unknown) =>
      page(slug, date, [block('room', { order })]);
    const pages = [
      at('late', '2026-03-01T00:00:00Z'),
      at('later', '2026-04-01T00:00:00Z', ''),
      at('second', '2026-05-01T00:00:00Z', 2),
      at('first', '2026-01-01T00:00:00Z', 0),
      at('tie', '2026-06-01T00:00:00Z', 2),
    ];
    const { items } = selectPublishedPages(pages, { block: 'room', orderBy: 'order' });
    expect(items.map(({ path }) => path)).toEqual(['/first', '/tie', '/second', '/later', '/late']);
    expect(items[0]!.data).toEqual({ order: 0 });
    expect(
      selectPublishedPages(pages, { block: 'room', orderBy: 'order', fields: [] }).items[0]
    ).toMatchObject({ path: '/first', data: {} });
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
