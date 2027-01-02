// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import {
  createStaticPublishedPages,
  PUBLISHED_PAGES_KEY,
  type PublishedPagesRead,
} from '@eldrajs/theme-vue';
import type { PublishedPagesAnswer } from '@eldrajs/theme-core';
import { CURRENT_PAGE_KEY } from '../../../app/composables/useCurrentPage';
import { PAGE_KEY } from '../../../app/news/keys';
import { demoPagesSource } from '../../../stories/support/demoProvides';
import { newsSite } from '../../../stories/support/newsSite';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const open: VueWrapper[] = [];
afterEach(() => open.splice(0).forEach((wrapper) => wrapper.unmount()));

function draw(
  data: Record<string, unknown> = {},
  page: Record<string, unknown> = {},
  source = demoPagesSource()
) {
  const { global } = mountOptions({ entry: { id: 'header', data: {} } });
  global.provide[PAGE_KEY] = { siteName: '', section: null, ...page };
  global.provide[CURRENT_PAGE_KEY] = {
    title: '',
    path: '/',
    publishedAt: null,
    search: '',
    ...page,
  };
  global.provide[PUBLISHED_PAGES_KEY] = source;
  const wrapper = mount(
    defineComponent(() => () => [
      h(Block, { entry: { id: 'header', data: { ...mock, ...preview, ...data } } as never }),
      h('main', h('a', { href: '/behind' }, 'Behind')),
    ]),
    { global, attachTo: document.body }
  );
  open.push(wrapper);
  const button = (name: string) =>
    wrapper.findAll('header button').find((each) => each.text() === name)!;
  return { wrapper, button, main: () => wrapper.get('main').element as HTMLElement };
}
const press = async (key: string) => {
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  );
  await nextTick();
  await nextTick();
};

describe('the menu', () => {
  it('has the sections in the header, or only in the menu', () => {
    const inHeader = (one: ReturnType<typeof draw>) => one.wrapper.findAll('header nav a').length;
    expect(inHeader(draw())).toBeGreaterThan(0);
    expect(inHeader(draw({ menuStyle: 'button' }))).toBe(0);
  });

  it('opens under the header, keeps the focus on its button and closes with Escape', async () => {
    const { wrapper, button, main } = draw();
    const menu = button('Menu');
    (menu.element as HTMLElement).focus();
    expect(menu.attributes('aria-expanded')).toBe('false');
    await menu.trigger('click');

    const close = button('Close');
    expect(close.attributes('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(close.element);
    const panel = wrapper.get(`#${close.attributes('aria-controls')}`);
    expect(panel.findAll('a').map((link) => link.text())).toEqual([
      ...preview.menuLinks.map(({ label }) => label),
      ...preview.moreLinks.map(({ label }) => label),
    ]);
    expect(main().inert).toBe(true);
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();

    await press('Escape');
    expect(wrapper.find('nav[aria-label="Menu"]').exists()).toBe(false);
    expect(document.activeElement).toBe(button('Menu').element);
    expect(main().inert).toBe(false);
  });

  it('closes when the page behind it is pressed', async () => {
    const { wrapper, button, main } = draw();
    await button('Menu').trigger('click');
    await wrapper.get('header > [aria-hidden="true"]').trigger('click');
    expect(wrapper.find('nav[aria-label="Menu"]').exists()).toBe(false);
    expect(main().inert).toBe(false);
  });

  it('gives the page back when the header goes', async () => {
    const { wrapper, button } = draw();
    await button('Menu').trigger('click');
    expect(document.documentElement.style.overflow).toBe('hidden');
    wrapper.unmount();
    open.length = 0;
    expect(document.documentElement.style.overflow).toBe('');
  });
});

describe('the search under the header', () => {
  async function search(query: string, source?: ReturnType<typeof demoPagesSource>) {
    const drawn = draw({}, {}, source);
    await drawn.button('Search').trigger('click');
    await expect.poll(() => drawn.wrapper.find('header input').exists()).toBe(true);
    await flushPromises();
    await drawn.wrapper.get('header input').setValue(query);
    return drawn;
  }

  it('has the focus in the field, and shows at most four stories and the way to all', async () => {
    const { wrapper } = await search('harbour');
    expect(document.activeElement).toBe(wrapper.get('header input').element);
    expect(wrapper.findAll('header li time')).toHaveLength(4);
    expect(wrapper.get('header [role="status"]').text()).toBe('6 stories found');
    expect(wrapper.get('header a[href="/search?q=harbour"]').text()).toBe('See all 6 stories');
    expect(wrapper.findAll('header mark').map((mark) => mark.text())).toContain('harbour');
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it('says nothing of one letter, and says so when nothing is found', async () => {
    const { wrapper } = await search('h');
    expect(wrapper.get('header [role="status"]').text()).toBe('');
    await wrapper.get('header input').setValue('spaceship');
    expect(wrapper.text()).toContain('Nothing found for “spaceship”');
  });

  it('does not say that nothing is found while the stories are being read', async () => {
    const whole = demoPagesSource();
    const answer = ref<PublishedPagesAnswer | null>(null);
    const pending = ref(true);
    const late: PublishedPagesRead = { answer, pending };
    const { wrapper } = await search('spaceship', {
      read: (query) => (query().block === 'article' ? late : whole.read(query)),
    });
    expect(wrapper.text()).not.toContain('Nothing found');
    expect(wrapper.get('header [role="status"]').text()).toBe('');

    answer.value = createStaticPublishedPages(newsSite('en-US')).read(() => ({
      block: 'article',
    })).answer.value;
    pending.value = false;
    await flushPromises();
    expect(wrapper.text()).toContain('Nothing found for “spaceship”');
    expect(wrapper.get('header [role="status"]').text()).toBe('0 stories found');
  });

  it('takes the place of the menu, and gives the focus back to its own button', async () => {
    const { wrapper, button } = draw();
    await button('Menu').trigger('click');
    await button('Search').trigger('click');
    await expect.poll(() => wrapper.find('header input').exists()).toBe(true);
    expect(wrapper.find('nav[aria-label="Menu"]').exists()).toBe(false);
    await press('Escape');
    expect(document.activeElement).toBe(button('Search').element);
  });

  it('is a form that works without a script', async () => {
    const { wrapper } = await search('');
    const form = wrapper.get('header form');
    expect([form.attributes('action'), form.attributes('method')]).toEqual(['/search', 'get']);
    expect(form.get('input').attributes('name')).toBe('q');
  });

  it('can be turned off', () => {
    expect(draw({ showSearch: false }).button('Search')).toBeUndefined();
  });
});

describe('where the visitor is', () => {
  const marked = ({ wrapper }: ReturnType<typeof draw>) =>
    wrapper
      .findAll('nav[aria-label="Sections"] [aria-current]')
      .map((link) => [link.text(), link.attributes('aria-current')]);

  it('marks the page, and the section of an article', () => {
    expect(marked(draw({}, { path: '/town' }))).toEqual([['Town', 'page']]);
    expect(marked(draw({}, { path: '/a-story', section: 'schools' }))).toEqual([
      ['Schools', 'true'],
    ]);
    expect(marked(draw())).toEqual([]);
  });
});
