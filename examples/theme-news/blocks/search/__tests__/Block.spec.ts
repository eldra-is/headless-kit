// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { reactive } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { ARCHIVE_KEY, PAGE_KEY, type NewsArchive } from '../../../app/news/keys';
import { PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { demoPagesSource } from '../../../stories/support/demoProvides';
import { newsSite } from '../../../stories/support/newsSite';
import Block from '../Block.vue';

const open: VueWrapper[] = [];
afterEach(() => {
  open.splice(0).forEach((wrapper) => wrapper.unmount());
  window.history.replaceState(null, '', '/');
});

async function draw(query = '', options: { older?: NewsArchive['older']; articles?: number } = {}) {
  const page = reactive({
    siteName: '',
    title: 'Leit',
    publishedAt: null,
    path: '/search',
    section: null,
    query,
  });
  const { props, global } = mountOptions({ entry: { id: 'search', data: {} } });
  global.provide[PAGE_KEY] = page;
  if (options.older) global.provide[ARCHIVE_KEY] = { warm: async () => {}, older: options.older };
  if (options.articles) {
    global.provide[PUBLISHED_PAGES_KEY] = demoPagesSource((locale) => {
      const pages = newsSite(locale);
      const last = pages.at(-1)!;
      return Array.from({ length: options.articles! }, (_, at) => ({
        ...last,
        id: `page-${at}`,
        data: { ...last.data, slug: `page-${at}` },
      }));
    });
  }
  const wrapper = mount(Block, { props, global, attachTo: document.body });
  open.push(wrapper);
  await flushPromises();
  return { wrapper, page };
}
const headlines = (wrapper: VueWrapper, level = 'h2') =>
  wrapper.findAll(`li ${level}`).map((heading) => heading.text());

describe('the search page', () => {
  it('asks what to look for, over the newest stories', async () => {
    const { wrapper } = await draw();
    expect(wrapper.get('h1').text()).toBe('What are you looking for?');
    expect(headlines(wrapper, 'h3')).toHaveLength(3);
    expect(wrapper.get('form').attributes('role')).toBe('search');
  });

  it('shows what the address asks for, with the word marked', async () => {
    const { wrapper } = await draw('harbour');
    expect(wrapper.get('h1').text()).toBe('Search for “harbour”');
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('harbour');
    expect(wrapper.get('[role="status"]').text()).toBe('6 stories found');
    expect(headlines(wrapper)).toHaveLength(6);
    expect(wrapper.get('mark').text().toLowerCase()).toBe('harbour');
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it('searches again in place, and the address says so', async () => {
    const { wrapper } = await draw('harbour');
    const field = wrapper.get('input');
    (field.element as HTMLInputElement).focus();
    await field.setValue('pool');
    await wrapper.get('form').trigger('submit');
    expect(headlines(wrapper)).toEqual(['The pool reopens on Saturday']);
    expect(wrapper.get('[role="status"]').text()).toBe('1 story found');
    expect(window.location.search).toBe('?q=pool');
    expect(document.activeElement).toBe(field.element);
  });

  it('follows the address when the visitor goes back', async () => {
    const { wrapper, page } = await draw('harbour');
    page.query = 'pool';
    await flushPromises();
    expect(headlines(wrapper)).toEqual(['The pool reopens on Saturday']);
  });

  it('shows the newest stories when nothing is found', async () => {
    const { wrapper } = await draw('spaceship');
    expect(wrapper.get('h1').text()).toBe('Nothing found for “spaceship”');
    expect(wrapper.get('[role="status"]').text()).toBe('Try a shorter word, or read the latest.');
    expect(headlines(wrapper, 'h3')).toHaveLength(3);
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  });

  it('asks the platform only for what is older than it reads, and shows nothing twice', async () => {
    const older = vi.fn<NewsArchive['older']>(async () => [
      { title: 'An old dark winter', path: '/an-old-dark-winter' },
      { title: 'Known', path: '/page-0' },
    ]);
    await draw('dark', { older, articles: 300 });
    expect(older).not.toHaveBeenCalled();

    const { wrapper } = await draw('dark', { older, articles: 301 });
    expect(older).toHaveBeenCalledWith('dark');
    expect(wrapper.get('[role="status"]').text()).toBe('301 stories found');
    expect(headlines(wrapper).at(-1)).toBe('An old dark winter');
  });

  it('shows what it has when the platform cannot be asked', async () => {
    const { wrapper } = await draw('dark', {
      articles: 301,
      older: async () => Promise.reject(new Error('down')),
    });
    expect(wrapper.get('[role="status"]').text()).toBe('300 stories found');
  });
});
