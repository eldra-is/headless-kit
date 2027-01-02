// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import { mountHotel, pageWith, room } from '../../../test/support/mountHotel';
import Block from '../Block.vue';

const link = (label: string, url: string) => ({ kind: 'url', url, label });
const data = {
  brandText: 'Name',
  links: [link('Rooms', '/rooms'), link('Food', '/food')],
  cta: link('', '/ask'),
  ctaLabel: 'Ask',
  phone: '000 0000',
};
let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());
const toggle = () => wrapper.get('button[aria-expanded]');

describe('navigation', () => {
  it('opens the menu with the rows, the button and the telephone number, and closes it', async () => {
    wrapper = mountHotel(Block, data);
    expect(toggle().text()).toBe('Menu');
    await toggle().trigger('click');
    expect(toggle().attributes('aria-expanded')).toBe('true');
    expect(toggle().text()).toBe('Close');
    expect(wrapper.get('a[href="/ask"]').text()).toBe('Ask');
    expect(wrapper.get('a[href="tel:0000000"]').text()).toBe('000 0000');
    await toggle().trigger('click');
    expect(toggle().attributes('aria-expanded')).toBe('false');
  });

  it('Escape closes the menu and puts the focus back on its button', async () => {
    wrapper = mountHotel(Block, data);
    (toggle().element as HTMLElement).focus();
    await toggle().trigger('click');
    const row = wrapper.get(`#${toggle().attributes('aria-controls')} a[href="/food"]`);
    (row.element as HTMLElement).focus();
    await row.trigger('keydown', { key: 'Escape' });
    await nextTick();
    expect(toggle().attributes('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle().element);
  });

  it('keeps the links behind the menu button on every screen when the hotel asks for it', () => {
    const places = () => wrapper.findAll('a[href="/rooms"]').length;
    wrapper = mountHotel(Block, data);
    expect(places()).toBe(2);
    expect(toggle().classes()).toContain('@big:hidden');
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...data, menuStyle: 'button' });
    expect(places()).toBe(1);
    expect(toggle().classes()).not.toContain('@big:hidden');
  });

  it('names the other language in that language', () => {
    wrapper = mountHotel(Block, data, {
      locales: {
        active: 'en-US',
        default: 'en-US',
        supported: ['en-US', 'is-IS'],
        switchPath: (tag: string) => `/${tag}`,
      } as never,
    });
    const other = wrapper.get('a[lang="is-IS"]');
    expect(other.text()).toBe('Íslenska');
    expect(other.attributes('hreflang')).toBe('is-IS');
  });

  it('marks the page that compares the rooms on a room’s own page', () => {
    const pages = [pageWith('rooms', 'room-compare', {}), room('small', 'Small')];
    wrapper = mountHotel(Block, data, { pages, currentPath: '/small' });
    const marked = wrapper.findAll('[aria-current]');
    expect(marked.length).toBeGreaterThan(0);
    expect(marked.map((a) => [a.attributes('href'), a.attributes('aria-current')])).toEqual(
      marked.map(() => ['/rooms', 'true'])
    );
  });

  it('does not mark the page of the rooms when the visitor is on neither', () => {
    wrapper = mountHotel(Block, data, {
      pages: [pageWith('rooms', 'room-compare', {}), room('small', 'Small')],
    });
    expect(wrapper.find('[aria-current="true"]').exists()).toBe(false);
  });
});
