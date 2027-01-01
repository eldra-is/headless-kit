// @vitest-environment jsdom
import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { PAGE_KEY } from '../../../app/news/keys';
import { demoPagesSource } from '../../../stories/support/demoProvides';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const open: VueWrapper[] = [];
afterEach(() => open.splice(0).forEach((wrapper) => wrapper.unmount()));

function draw(data: Record<string, unknown> = {}, { alone = false, locale = 'en-US' } = {}) {
  const { props, global } = mountOptions(
    { entry: { id: 'article', data: { ...mock, ...preview, ...data } } },
    { locale }
  );
  global.provide[PAGE_KEY] = {
    siteName: '',
    title: 'The title of the page',
    publishedAt: '2027-01-14T09:00:00.000Z',
    path: '/school-starts-at-nine',
    section: null,
    query: '',
  };
  global.provide[PUBLISHED_PAGES_KEY] = alone
    ? demoPagesSource(() => [])
    : demoPagesSource(undefined, '/school-starts-at-nine');
  const wrapper = mount(Block, { props, global, attachTo: document.body } as never) as VueWrapper;
  open.push(wrapper);
  return wrapper;
}
const related = (wrapper: VueWrapper) =>
  wrapper.findAll('[aria-labelledby^="related-"] :is(h2, h3)').map((heading) => heading.text());

describe('what an article says of itself', () => {
  it('has the title of its page for a headline, and its time, unless it says otherwise', () => {
    const wrapper = draw({ headline: '', publishedAt: undefined });
    expect(wrapper.get('h1').text()).toBe('The title of the page');
    expect(wrapper.get('header time').text()).toBe('14 January, 9:00');
    expect(draw().get('h1').text()).toBe(preview.headline);
    expect(draw().get('header time').text()).toBe('14 January, 8:15');
  });

  it('leads to the page that lists its section', () => {
    expect(draw().get('header a').attributes('href')).toBe('/schools');
    const lost = draw({ section: 'nature' }).get('header');
    expect(lost.text()).toContain('Nature');
    expect(lost.find('a[href]').exists()).toBe(false);
  });

  it('ends with the correction, and says when', () => {
    const text = draw().get('article').text();
    expect(text).toContain('Corrected 14 January, 10:40. This story first said');
    expect(text.indexOf('Corrected')).toBeGreaterThan(text.indexOf('Lessons end'));
  });

  it('has its facts in a list with a name, and none without one', () => {
    const facts = draw().get('aside');
    expect(facts.get('h2').attributes('id')).toBe(facts.attributes('aria-labelledby'));
    expect(facts.findAll('dt')).toHaveLength(4);
    expect(draw({ factsHeading: '' }).find('aside').exists()).toBe(false);
    expect(draw({ facts: [] }).find('aside').exists()).toBe(false);
  });
});

describe('the text of an article', () => {
  it('has the title of a picture under it, and the last line of a quote as who said it', () => {
    const figures = draw().findAll('.prose-eldra figure');
    expect(figures.map((figure) => figure.get('figcaption').text())).toEqual([
      'It is now light by the first break. Photo: archive',
      'Ragnheiður Tindal, head teacher',
    ]);
    expect(figures[0]!.get('img').attributes('title')).toBeUndefined();
    expect(figures[1]!.get('blockquote').text()).not.toContain('Ragnheiður');
  });

  it('names nobody under a quote that does not end with a paragraph', () => {
    const line = (text: string) => ({
      type: 'paragraph',
      content: text === '' ? [] : [{ type: 'text', text }],
    });
    const list = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [line('In the list')] }],
    };
    const quoted = (...content: unknown[]) => {
      const body = { type: 'doc', content: [{ type: 'blockquote', content }] };
      const text = draw({ body }).get('.prose-eldra');
      return {
        quote: text.get('blockquote').text(),
        by: text.find('figcaption').exists() ? text.get('figcaption').text() : null,
      };
    };
    expect(quoted(line('Words'), line('Anna'), line(''), line(' '))).toEqual({
      quote: 'Words',
      by: 'Anna',
    });
    expect(quoted(line('Words'), line(''))).toEqual({ quote: 'Words', by: null });
    expect(quoted(line('Words'), list)).toEqual({ quote: 'WordsIn the list', by: null });
  });

  it('draws no link that could run a script', () => {
    const body = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'press',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
      ],
    };
    expect(draw({ body }).html()).not.toContain('javascript:');
  });
});

describe('the looks', () => {
  const none = { image: undefined };
  it.each([
    ['a picture over the text', {}, { panel: false, picture: true }],
    ['a pale panel without a picture', none, { panel: true, picture: false }],
    ['an interview beside its picture', { section: 'people' }, { panel: false, picture: true }],
    [
      'a dark panel for an opinion',
      { section: 'opinion', ...none },
      { panel: true, picture: false },
    ],
  ])('%s', async (_name, data, { panel, picture }) => {
    const wrapper = draw(data);
    const header = wrapper.get('article header');
    expect(header.find('.bg-surface:not([data-part]) h1, .bg-primary h1').exists()).toBe(panel);
    expect(header.find('img').exists()).toBe(picture);
    expect(wrapper.findAll('h1')).toHaveLength(1);
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it.each(['town', 'people', 'opinion'])(
    'says what is in the picture and who took it, in %s',
    (section) => {
      const data = { section, imageCaption: 'The pier at dawn', imageCredit: 'Anna' };
      expect(draw(data).text()).toContain('The pier at dawn Photo: Anna');
      expect(draw({ ...data, section: 'opinion', image: undefined }).text()).not.toContain(
        'pier at'
      );
    }
  );

  it('says whose view an opinion is', () => {
    const wrapper = draw({ section: 'opinion', authorNote: 'Njörður lives in town.' });
    expect(wrapper.text()).toContain(
      "Njörður lives in town. This is the writer's view, not the newsroom's."
    );
    expect(draw().text()).not.toContain("the writer's view");
  });
});

describe('what to read next', () => {
  it('is never the article itself, and of its own kind', () => {
    expect(related(draw())).toEqual([
      'More from town',
      'The fjord froze over last night',
      'The library now lends drills and tents too',
      'The pool reopens on Saturday',
    ]);
    expect(related(draw({ section: 'people' }))[0]).toBe('More people');
    expect(related(draw({ section: 'opinion' }))).toEqual([
      'More opinion',
      'Turn the benches to the sea',
      'Let children be bored',
    ]);
  });

  it('is left out on a site with nothing else', () => {
    expect(related(draw({}, { alone: true }))).toEqual([]);
  });
});
