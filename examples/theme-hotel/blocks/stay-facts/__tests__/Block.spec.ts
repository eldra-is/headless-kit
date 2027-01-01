// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel, pageWith, textsOf } from '../../../test/support/mountHotel';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const sample = { ...mock, ...preview };
let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

describe('stay-facts', () => {
  it('shows its own hours, and leaves out one without a value', () => {
    wrapper = mountHotel(Block, {
      ...sample,
      items: [...sample.items, { label: 'Pool', value: '' }],
    });
    expect(textsOf(wrapper, 'dt')).toEqual(sample.items.map(({ label }) => label));
  });

  it('reads the hours from the page that owns them', () => {
    wrapper = mountHotel(
      Block,
      { source: 'contact-page', items: sample.items },
      {
        currency: 'USD',
        pages: [
          pageWith('home', 'stay-facts', { source: 'contact-page' }),
          pageWith('contact', 'stay-facts', {
            source: 'own',
            items: [
              { label: 'Check-in', value: '14:00 - 20:00' },
              { label: 'Breakfast', value: '⟦price#a1b USD=1200⟧' },
            ],
          }),
        ],
      }
    );
    expect(textsOf(wrapper, 'dd')).toEqual(['14:00 - 20:00', '$12.00']);
  });

  it('is not on the site until the hotel has written an hour', () => {
    wrapper = mountHotel(Block, mock);
    expect(wrapper.find('section').exists()).toBe(false);
  });
});
