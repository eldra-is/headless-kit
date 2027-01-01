// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel, textsOf } from '../../../test/support/mountHotel';
import Block from '../Block.vue';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('menu', () => {
  it('puts dishes of one course under one heading, in the order given', () => {
    wrapper = mountHotel(Block, {
      heading: 'Dinner',
      items: [
        { course: 'Starters', name: 'Soup', price: 'ISK 100' },
        { course: 'Starters', name: 'Bread' },
        { course: 'Desserts', name: 'Cake' },
        { course: 'Desserts', name: '' },
      ],
    });
    expect(textsOf(wrapper, 'h3')).toEqual(['Starters', 'Desserts']);
    expect(wrapper.findAll('ul').map((list) => list.findAll('li').length)).toEqual([2, 1]);
    expect(wrapper.text()).toContain('ISK 100');
  });

  it('draws a list without courses under no heading', () => {
    wrapper = mountHotel(Block, { heading: 'Dinner', items: [{ name: 'Soup' }] });
    expect(wrapper.find('h3').exists()).toBe(false);
    expect(wrapper.findAll('li')).toHaveLength(1);
  });
});
