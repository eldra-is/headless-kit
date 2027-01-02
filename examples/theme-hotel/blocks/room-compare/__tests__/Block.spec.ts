// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel, room } from '../../../test/support/mountHotel';
import Block from '../Block.vue';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('room-compare', () => {
  it.each([1, 2, 3, 4])('compares %i published rooms, each with one link: its name', (count) => {
    const pages = Array.from({ length: count }, (_, at) => room(`r${at}`, `Room ${at}`, at + 1));
    wrapper = mountHotel(Block, {}, { pages });
    expect(wrapper.findAll('article')).toHaveLength(count);
    expect(wrapper.findAll('a').map((a) => a.text())).toEqual(pages.map((_, at) => `Room ${at}`));
    expect(wrapper.get('article .text-link').attributes('aria-hidden')).toBe('true');
  });

  it('orders rooms at the same place by name', () => {
    wrapper = mountHotel(
      Block,
      {},
      {
        pages: [
          room('c', 'Ösp'),
          room('d', 'Þúfa'),
          room('b', 'Ýr'),
          room('a', 'Álfhóll'),
          room('e', 'Birki'),
        ],
      }
    );
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual([
      'Álfhóll',
      'Birki',
      'Ýr',
      'Þúfa',
      'Ösp',
    ]);
  });

  it('has no line for a fact that no room has', () => {
    const pages = [1, 2].map((at) =>
      room(`r${at}`, `Room ${at}`, at, { guests: at === 1 ? 'Sleeps 2' : '', size: '' })
    );
    wrapper = mountHotel(Block, {}, { pages });
    expect(wrapper.findAll('article p').map((p) => p.text())).toEqual(['Sleeps 2', '']);
    expect(wrapper.find('article > div.border-t').exists()).toBe(false);
  });

  it('is not on the site while no room is published', () => {
    wrapper = mountHotel(Block, {}, { pages: [] });
    expect(wrapper.find('section').exists()).toBe(false);
  });
});
