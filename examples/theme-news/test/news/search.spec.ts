import { describe, expect, it } from 'vitest';
import { isSingular } from '../../app/news/plural';
import { findStories, fold, highlight } from '../../app/news/search';
import { pickRelated } from '../../app/news/pickRelated';
import type { Story } from '../../app/news/story';

const story = (id: string, more: Partial<Story> = {}): Story => ({
  id,
  path: `/${id}`,
  headline: id,
  standfirst: '',
  section: 'harbour',
  front: 'normal',
  image: null,
  author: '',
  publishedAt: null,
  ...more,
});
const names = { harbour: 'Höfnin', town: 'Bærinn' } as Record<string, string>;
const find = (stories: Story[], query: string) =>
  findStories(stories, query, ({ section }) => names[section ?? ''] ?? '').map(({ id }) => id);

describe('the search', () => {
  it('compares letters without their accents, as the platform does', () => {
    expect(fold('Þórður Ægir á Öxnadal')).toBe('thordur aegir a oxnadal');
  });

  it('finds a word in the headline, the standfirst, the section and the writer', () => {
    const stories = [
      story('pier', { headline: 'Ný flotbryggja í smábátahöfnina', section: 'town' }),
      story('fjord', { headline: 'Fjörðinn lagði í nótt' }),
      story('pool', { headline: 'Laugin', standfirst: 'Við höfn', section: 'town' }),
      story('bench', { headline: 'Bekkir', author: 'Njörður Hafnar', section: 'town' }),
    ];
    expect(find(stories, 'höfn')).toEqual(['pier', 'fjord', 'pool']);
    expect(find(stories, 'HOFN')).toEqual(['pier', 'fjord', 'pool']);
    expect(find(stories, 'njord')).toEqual(['bench']);
  });

  it('wants every word, in any order, and finds nothing for none', () => {
    const stories = [story('a', { headline: 'Kajakróður í höfninni' }), story('b')];
    expect(find(stories, 'höfn kajak')).toEqual(['a']);
    expect(find(stories, 'höfn geimskip')).toEqual([]);
    expect(find(stories, '  ')).toEqual([]);
  });

  it('marks what was found, where a folded letter is longer than the letter too', () => {
    expect(highlight('Smábátahöfnin og höfn', 'hofn')).toEqual([
      { text: 'Smábáta', hit: false },
      { text: 'höfn', hit: true },
      { text: 'in og ', hit: false },
      { text: 'höfn', hit: true },
    ]);
    expect(highlight('Æðarfugl', 'dar')).toEqual([
      { text: 'Æ', hit: false },
      { text: 'ðar', hit: true },
      { text: 'fugl', hit: false },
    ]);
    expect(highlight('Laugin', '')).toEqual([{ text: 'Laugin', hit: false }]);
  });
});

describe('a count in words', () => {
  it('is singular in Icelandic for 21 and not for 11', () => {
    expect([1, 2, 11, 21, 111, 121].map((count) => isSingular(count, 'is-IS'))).toEqual([
      true,
      false,
      false,
      true,
      false,
      true,
    ]);
    expect([1, 21].map((count) => isSingular(count, 'en-US'))).toEqual([true, false]);
  });
});

describe('what to read next', () => {
  const image = { assetId: 'x', url: '/x.webp' } as EldraMedia;
  it('is the same section with a picture, then any news with one, then the rest, and none twice', () => {
    const same = [story('same-bare'), story('same', { image })];
    const news = [story('news-bare'), story('same', { image }), story('news', { image })];
    expect(pickRelated(same, news).map(({ id }) => id)).toEqual(['same', 'news', 'same-bare']);
    expect(pickRelated([], [])).toEqual([]);
  });
});
