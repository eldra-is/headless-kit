// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel } from '../../../test/support/mountHotel';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const sample = { ...mock, ...preview };
let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('room', () => {
  it('writes the price in words, and nothing about it when there is none', () => {
    wrapper = mountHotel(Block, sample);
    expect(wrapper.text()).toContain('From ISK 34,900 per night');
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...sample, price: '' });
    expect(wrapper.text()).not.toContain('per night');
  });

  it('keeps each picture’s own place in the list for the editor', () => {
    const picture = (url: string) => ({ type: 'image', url, altText: '' });
    wrapper = mountHotel(Block, {
      ...sample,
      morePictures: [{ type: 'image' }, picture('/b.webp'), picture('/c.webp')],
    });
    const shown = wrapper.findAllComponents({ name: 'UiImageSlot' });
    expect(shown.slice(-2).map((slot) => slot.props('fieldPath'))).toEqual([
      'morePictures.1',
      'morePictures.2',
    ]);
  });

  it('draws a bed and the ridges until the room has pictures', () => {
    wrapper = mountHotel(Block, mock);
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.findAll('svg').length).toBeGreaterThan(1);
  });
});
