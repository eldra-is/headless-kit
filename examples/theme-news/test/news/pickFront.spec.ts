import { describe, expect, it } from 'vitest';
import { pickFront, type FrontPage, type FrontStories } from '../../app/news/pickFront';
import type { Story } from '../../app/news/story';

const picture = { assetId: 'x', url: '/x.webp' } as EldraMedia;
/** `age` is how many hours old it is. */
const story = (id: string, age: number, more: Partial<Story> = {}): Story => ({
  id,
  path: `/${id}`,
  headline: id,
  standfirst: '',
  section: 'town',
  front: 'normal',
  image: picture,
  author: '',
  publishedAt: new Date(Date.UTC(2027, 0, 14) - age * 3_600_000).toISOString(),
  ...more,
});

/** What the front page reads of a site with these articles, newest first. */
const site = (stories: Story[]): FrontStories => ({
  lead: stories.filter(({ front }) => front === 'lead').slice(0, 1),
  news: stories.filter(({ section }) => section !== 'people' && section !== 'opinion').slice(0, 24),
  people: stories.filter(({ section }) => section === 'people').slice(0, 6),
  opinion: stories.filter(({ section }) => section === 'opinion').slice(0, 4),
});
const everyone = ({ lead, few, tiles, latest, people, large, opinion }: FrontPage): string[] =>
  [...(lead ? [lead] : []), ...few, ...tiles, ...latest, ...people, ...large, ...opinion].map(
    ({ id }) => id
  );
const ids = (stories: readonly Story[]) => stories.map(({ id }) => id);

/** 30 articles: every fifth an interview, every sixth an opinion without a picture, the rest news. */
const many = Array.from({ length: 30 }, (_, at) =>
  at % 5 === 4
    ? story(`person-${at}`, at, { section: 'people' })
    : at % 6 === 5
      ? story(`view-${at}`, at, { section: 'opinion', image: null })
      : story(`news-${at}`, at, at % 3 === 0 ? { image: null } : {})
);

describe('the front page chooses its stories', () => {
  it('has nothing to show of a site with no article', () => {
    expect(everyone(pickFront(site([])))).toEqual([]);
    expect(pickFront(site([])).lead).toBeNull();
  });

  it.each([1, 3, 5])('shows all %i of a small site, the newest first', (count) => {
    const page = pickFront(site(many.slice(0, count)));
    expect(everyone(page).toSorted()).toEqual(ids(many.slice(0, count)).toSorted());
    expect(page.few).toHaveLength(count - 1);
    expect(ids(page.few)).toEqual(ids(many.slice(0, count)).filter((id) => id !== page.lead!.id));
  });

  it('has its parts from six articles on', () => {
    const page = pickFront(site(many.slice(0, 6)));
    expect(page.few).toEqual([]);
    expect(page.tiles).toHaveLength(2);
    expect(page.opinion).toHaveLength(1);
  });

  it.each([6, 30])('shows no story twice of %i', (count) => {
    const shown = everyone(pickFront(site(many.slice(0, count))));
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('fills every part of a whole front page', () => {
    const { tiles, latest, people, large, opinion } = pickFront(site(many));
    expect([tiles, latest, people, large, opinion].map(({ length }) => length)).toEqual([
      2, 3, 4, 2, 2,
    ]);
    expect([...tiles, ...people, ...large].every(({ image }) => image !== null)).toBe(true);
  });

  it('takes the next story for the lead when there is none of the kind before it', () => {
    const made = story('made', 900, { front: 'lead' });
    const bare = story('bare', 1, { image: null });
    const view = story('view', 0, { section: 'opinion', image: null });
    const pictured = story('pictured', 2);
    const leadOf = (...stories: Story[]) => pickFront(site(stories)).lead?.id;
    expect(leadOf(view, bare, pictured, made)).toBe('made');
    expect(leadOf(view, bare, pictured)).toBe('pictured');
    expect(leadOf(view, bare)).toBe('bare');
    expect(leadOf(view)).toBe('view');
  });

  it('lets the newest of two leads win, and lists the other as any story', () => {
    const page = pickFront(
      site([
        story('new-lead', 1, { front: 'lead' }),
        ...many.slice(1),
        story('old-lead', 2, { front: 'lead' }),
      ])
    );
    expect(page.lead?.id).toBe('new-lead');
    expect(everyone(page).filter((id) => id === 'new-lead')).toHaveLength(1);
  });

  it('shows a hidden story nowhere', () => {
    for (const count of [3, 6, 30]) {
      const stories = many
        .slice(0, count)
        .map((each, at) => (at % 2 === 0 ? { ...each, front: 'hidden' as const } : each));
      const shown = everyone(pickFront(site(stories)));
      expect(shown.length).toBeGreaterThan(0);
      expect(stories.filter(({ id, front }) => front === 'hidden' && shown.includes(id))).toEqual(
        []
      );
    }
  });

  it('has no row of people and no large stories on a site with no pictures', () => {
    const page = pickFront(site(many.map((each) => ({ ...each, image: null }))));
    expect(page.lead?.id).toBe('news-0');
    expect(page.tiles).toHaveLength(2);
    expect(page.people).toEqual([]);
    expect(page.large).toEqual([]);
  });

  it('leaves out one interview alone, and large stories that are not two', () => {
    const page = pickFront(
      site([
        story('person', 0, { section: 'people' }),
        ...Array.from({ length: 4 }, (_, at) => story(`pictured-${at}`, at + 1)),
        ...Array.from({ length: 4 }, (_, at) => story(`bare-${at}`, at + 9, { image: null })),
      ])
    );
    expect(page.people).toEqual([]);
    expect(page.large).toEqual([]);
  });

  it('leaves out what the editor turned off', () => {
    const shown = everyone(pickFront(site(many), { people: false, opinion: false }));
    expect(shown.filter((id) => !id.startsWith('news'))).toEqual([]);
  });
});
