// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel } from '../../../test/support/mountHotel';
import Block from '../Block.vue';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('places', () => {
  it.each([
    [1, 1, 0],
    [2, 2, 0],
    [3, 1, 2],
    [4, 2, 2],
    [5, 3, 2],
  ])('%i places draw %i on a panel and %i as half', (count, panels, halves) => {
    const items = Array.from({ length: count }, (_, at) => ({ name: `Place ${at}` }));
    wrapper = mountHotel(Block, { items });
    const headings = wrapper.findAll('section[id] h2');
    expect(headings).toHaveLength(count);
    expect(headings.filter((h) => h.classes('text-panel'))).toHaveLength(panels);
    expect(headings.filter((h) => !h.classes('text-panel'))).toHaveLength(halves);
  });

  it('gives every place the address the front page links to', () => {
    wrapper = mountHotel(Block, { items: [{ name: 'Fossinn í gilinu' }, { name: '' }] });
    expect(wrapper.findAll('section[id]').map((s) => s.attributes('id'))).toEqual([
      'fossinn-i-gilinu',
    ]);
  });

  it('gives two places of one name an address each', () => {
    wrapper = mountHotel(Block, { items: ['Fossinn', 'Fossinn', '→'].map((name) => ({ name })) });
    expect(wrapper.findAll('section[id]').map((s) => s.attributes('id'))).toEqual([
      'fossinn',
      'fossinn-2',
      'stadur',
    ]);
  });
});
