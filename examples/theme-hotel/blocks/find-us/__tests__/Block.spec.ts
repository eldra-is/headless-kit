// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel } from '../../../test/support/mountHotel';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const sample = { ...mock, ...preview, mapHref: '' };
let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('find-us', () => {
  it('the number calls, the address writes, and the map is there when it has an address', () => {
    wrapper = mountHotel(Block, sample);
    expect(wrapper.find('a[href="tel:0000000"]').exists()).toBe(true);
    expect(wrapper.find(`a[href="mailto:${sample.email}"]`).exists()).toBe(true);
    expect(wrapper.text()).not.toContain(sample.mapLabel);
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...sample, mapHref: 'https://maps.example/x' });
    expect(wrapper.get('a[href="https://maps.example/x"]').text()).toBe(sample.mapLabel);
  });

  it('has the ways here, and no empty heading, before anyone wrote a number or an address', () => {
    wrapper = mountHotel(Block, mock);
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual([mock.heading]);
  });
});
