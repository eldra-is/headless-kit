// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel } from '../../../test/support/mountHotel';
import Block from '../Block.vue';
import mock from '../mock.json';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('room', () => {
  it('writes the price in words, and nothing about it when there is none', () => {
    wrapper = mountHotel(Block, mock);
    expect(wrapper.text()).toContain('From ISK 34,900 per night');
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...mock, price: '' });
    expect(wrapper.text()).not.toContain('per night');
  });

  it('draws a bed and the ridges until the room has pictures', () => {
    wrapper = mountHotel(Block, mock);
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.findAll('svg').length).toBeGreaterThan(1);
  });
});
