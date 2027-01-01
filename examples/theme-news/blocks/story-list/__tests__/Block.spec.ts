// @vitest-environment jsdom
import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { demoPagesSource } from '../../../stories/support/demoProvides';
import { newsSite } from '../../../stories/support/newsSite';
import Block from '../Block.vue';

const open: VueWrapper[] = [];
afterEach(() => open.splice(0).forEach((wrapper) => wrapper.unmount()));

/** `many` adds that many old stories from the town. */
function draw(data: Record<string, unknown>, { many = 0, empty = false } = {}) {
  const { props, global } = mountOptions({ entry: { id: 'list', data } });
  global.provide[PUBLISHED_PAGES_KEY] = demoPagesSource((locale) => {
    const pages = newsSite(locale);
    if (empty)
      return pages.filter(({ data: { blocks } }) => !JSON.stringify(blocks).includes('"article"'));
    const bus = pages.find(({ id }) => id === 'buses-until-midnight')!;
    return [
      ...pages,
      ...Array.from({ length: many }, (_, at) => ({
        ...bus,
        id: `old-${at}`,
        publishedAt: new Date(Date.UTC(2026, 10, 1) - at * 3_600_000).toISOString(),
        data: { ...bus.data, slug: `old-${at}` },
      })),
    ];
  });
  const wrapper = mount(Block, { props, global, attachTo: document.body } as never) as VueWrapper;
  open.push(wrapper);
  return wrapper;
}
const count = (wrapper: VueWrapper) => wrapper.findAll('[data-story]').length;

describe('a list of stories', () => {
  it('is named by its section, or as the editor says', () => {
    expect(draw({ variant: 'section', section: 'town' }).get('h1').text()).toBe('Town');
    expect(draw({ variant: 'by-day' }).get('h1').text()).toBe('All news');
    expect(draw({ variant: 'by-day', heading: 'Archive' }).get('h1').text()).toBe('Archive');
  });

  it('puts the newest story with a picture first and large, and not again under it', () => {
    const wrapper = draw({ variant: 'section', section: 'town' });
    const links = wrapper.findAll('h2 a').map((link) => link.text());
    expect(links[0]).toBe('The pool reopens on Saturday');
    expect(links[1]).toBe('Property tax goes up in three steps');
    expect(new Set(links).size).toBe(links.length);
  });

  it('puts all the news under its days, without opinion and interviews', () => {
    const wrapper = draw({ variant: 'by-day', perStep: '24' });
    expect(
      wrapper
        .findAll('h2')
        .slice(0, 2)
        .map((day) => day.text())
    ).toEqual(['Thursday 14 January', 'Wednesday 13 January']);
    const text = wrapper.text();
    expect(text).not.toContain('Turn the benches');
    expect(text).not.toContain('Crabs bite');
  });

  it('shows more at the press of a button, tells how many and gives the first the focus', async () => {
    const wrapper = draw({ variant: 'section', section: 'town', perStep: '6' }, { many: 8 });
    expect(count(wrapper)).toBe(6);
    await wrapper.get('button').trigger('click');
    await expect.poll(() => count(wrapper)).toBe(12);
    expect(wrapper.get('[role="status"]').text()).toBe('6 more stories shown');
    expect(document.activeElement).toBe(wrapper.findAll('[data-story]')[6]!.get('a').element);
    await wrapper.get('button').trigger('click');
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('sends the reader to the search when there is more than it reads', async () => {
    const wrapper = draw({ variant: 'section', section: 'town', perStep: '24' }, { many: 60 });
    for (let at = 0; at < 2; at += 1) await wrapper.get('button').trigger('click');
    expect(wrapper.get('a[href="/search"]').text()).toBe('Search the news');
  });

  it.each(['section', 'by-day', 'people', 'opinion'])(
    'says so when it is empty (%s)',
    async (variant) => {
      const wrapper = draw({ variant, section: 'town' }, { empty: true });
      expect(wrapper.text()).toContain('Nothing here yet');
      expect(wrapper.get('a[href="/news"]').text()).toBe('All news');
      expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
    }
  );

  it('darkens the newest opinion only', () => {
    const cards = draw({ variant: 'opinion', section: 'opinion' }).findAll('article');
    expect(cards).toHaveLength(3);
    expect(cards.map((card) => card.classes('bg-primary'))).toEqual([true, false, false]);
  });
});
