// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel } from '../../../test/support/mountHotel';
import Block from '../Block.vue';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());
const data = { heading: 'Name', buttonLabel: 'Ask' };

describe('opening', () => {
  it('shows the button only when it leads somewhere', () => {
    wrapper = mountHotel(Block, data);
    expect(wrapper.find('a').exists()).toBe(false);
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...data, button: { kind: 'url', url: '/ask' } });
    expect(wrapper.get('a[href="/ask"]').text()).toBe('Ask');
  });

  it('never opens a script address', () => {
    wrapper = mountHotel(Block, { ...data, button: { kind: 'url', url: 'javascript:alert(1)' } });
    expect(wrapper.find('a').exists()).toBe(false);
  });
});
