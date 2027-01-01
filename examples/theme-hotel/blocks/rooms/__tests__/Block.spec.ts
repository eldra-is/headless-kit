// @vitest-environment jsdom
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { mountHotel, room, textsOf } from '../../../test/support/mountHotel';
import Block from '../Block.vue';
import mock from '../mock.json';

const three = [room('c', 'Suite', 3), room('a', 'Small', 1), room('b', 'Large', 2)];
let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());
const draw = (...args: [pages: Parameters<typeof room>[] | typeof three, data?: object]) =>
  (wrapper = mountHotel(
    Block,
    { ...mock, ...args[1] },
    {
      pages: args[0] as typeof three,
      currency: 'USD',
    }
  ));
const pressed = () =>
  wrapper
    .findAll('button')
    .filter((button) => button.attributes('aria-pressed') === 'true')
    .map((button) => button.text());

describe('rooms', () => {
  it('puts the rooms in the merchant’s order and shows the second first', () => {
    draw(three);
    expect(textsOf(wrapper, 'h3 button')).toEqual(['Small', 'Large', 'Suite']);
    expect(pressed()).toEqual(['Large']);
  });

  it('a room picked with a press is the only one pressed, and the focus stays on it', async () => {
    draw(three);
    const suite = wrapper.findAll('button')[2]!;
    (suite.element as HTMLButtonElement).focus();
    await suite.trigger('click');
    expect(pressed()).toEqual(['Suite']);
    expect(document.activeElement).toBe(suite.element);
  });

  it('keeps every room’s name, price and link in the page', () => {
    draw([room('a', 'Small', 1, { price: 'ISK 100' }), room('b', 'Large', 2)]);
    expect(wrapper.text()).toContain('From ISK 100 per night');
    expect(wrapper.findAll('h3 a').map((link) => [link.text(), link.attributes('href')])).toEqual([
      ['Small', '/a'],
      ['Large', '/b'],
    ]);
  });

  it('one room is shown with its link and nothing to pick', () => {
    draw([three[0]!]);
    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(wrapper.get('h3 a').attributes('href')).toBe('/c');
  });

  it('shows no more rooms than the limit', () => {
    draw(three, { limit: 2 });
    expect(wrapper.findAll('article')).toHaveLength(2);
  });

  it('is not on the site while no room is published, and says so to the author', () => {
    draw([]);
    expect(wrapper.find('section').exists()).toBe(false);
    wrapper.unmount();
    wrapper = mountHotel(Block, mock, { pages: [], editing: true });
    expect(wrapper.find('section').exists()).toBe(true);
    expect(wrapper.find('article').exists()).toBe(false);
  });

  it('takes every room before it puts them in order', () => {
    const pages = Array.from({ length: 15 }, (_, at) => ({
      ...room(`r${at}`, `Room ${at + 1}`, at + 1),
      publishedAt: `2027-01-${String(at + 1).padStart(2, '0')}T00:00:00Z`,
    }));
    draw(pages);
    expect(textsOf(wrapper, 'h3 button')).toEqual(['Room 1', 'Room 2', 'Room 3']);
  });

  it('writes a price token read from a room’s own page', () => {
    draw([
      room('a', 'Small', 1, { price: '⟦price#a1b USD=12000⟧', size: '⟦price#a2b EUR=1⟧' }),
      three[1]!,
    ]);
    expect(wrapper.text()).toContain('From $120');
    expect(wrapper.text()).not.toMatch(/[⟦⟧]/);
  });

  it('leaves out a room page without a name', () => {
    draw([...three, room('d', '')]);
    expect(wrapper.findAll('article')).toHaveLength(3);
  });
});
