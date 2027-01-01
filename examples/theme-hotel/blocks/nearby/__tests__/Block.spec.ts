// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { mountHotel, pageWith } from '../../../test/support/mountHotel';
import Places from '../../places/Block.vue';
import Block from '../Block.vue';
import mock from '../mock.json';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());
const items = ['Lónið', 'Fossinn', 'Áin', 'Hestarnir'].map((name) => ({ name, distance: '5 min' }));

describe('nearby', () => {
  it('links to the first three places on their page', () => {
    wrapper = mountHotel(Block, mock, { pages: [pageWith('around', 'places', { items })] });
    expect(wrapper.findAll('li a').map((a) => a.attributes('href'))).toEqual([
      '/around#lonid',
      '/around#fossinn',
      '/around#ain',
    ]);
  });

  it('links to each of two places of one name', () => {
    const twins = ['Fossinn', 'Fossinn'].map((name) => ({ name }));
    wrapper = mountHotel(Block, mock, { pages: [pageWith('around', 'places', { items: twins })] });
    expect(wrapper.findAll('li a').map((a) => a.attributes('href'))).toEqual([
      '/around#fossinn',
      '/around#fossinn-2',
    ]);
  });

  it('shows the first place’s picture until it has its own', () => {
    const picture = (url: string) => ({ type: 'image', url, altText: '' });
    const pages = [
      pageWith('around', 'places', { items: [{ name: 'A', picture: picture('/a.webp') }] }),
    ];
    wrapper = mountHotel(Block, mock, { pages });
    expect(wrapper.get('img').attributes('src')).toContain('/a.webp');
    wrapper.unmount();
    wrapper = mountHotel(Block, { ...mock, picture: picture('/own.webp') }, { pages });
    expect(wrapper.get('img').attributes('src')).toContain('/own.webp');
  });

  it('writes the tokens of the other page, and its addresses match that page’s', () => {
    const data = {
      items: [{ name: 'Pool, ⟦price#a1b USD=1200⟧', distance: '⟦price#a2b USD=500⟧' }],
    };
    wrapper = mountHotel(Places, data, { currency: 'USD' });
    const id = wrapper.get('section[id]').attributes('id');
    wrapper.unmount();
    wrapper = mountHotel(Block, mock, {
      pages: [pageWith('around', 'places', data)],
      currency: 'USD',
    });
    expect(wrapper.text()).toContain('Pool, $12');
    expect(wrapper.text()).not.toMatch(/[⟦⟧]/);
    expect(wrapper.get('li a').attributes('href')).toBe(`/around#${id}`);
  });

  it('is not on the site while no page has places', () => {
    wrapper = mountHotel(Block, mock, { pages: [] });
    expect(wrapper.find('section').exists()).toBe(false);
  });
});
