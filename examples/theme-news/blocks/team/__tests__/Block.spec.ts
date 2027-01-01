// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';

const draw = (people: unknown[]) =>
  mount(Block, mountOptions({ entry: { id: 'team', data: { ...mock, people } } }) as never);

describe('the people of the newsroom', () => {
  it('have their initials, which a screen reader does not say, until there is a photo', () => {
    const wrapper = draw([
      { name: 'Þorlákur Bjargs' },
      { name: 'Anna María Jóna Ösp' },
      { name: 'Sóley' },
      { name: 'With Photo', photo: { assetId: 'x', url: '/x.webp' } },
    ]);
    const initials = wrapper.findAll('li > [aria-hidden="true"]');
    expect(initials.map((each) => each.text())).toEqual(['ÞB', 'AÖ', 'S']);
    expect(wrapper.findAll('img')).toHaveLength(1);
  });

  it('have the picture of their own row, whoever is left out before them', () => {
    const photo = { assetId: 'x', url: '/x.webp' };
    const wrapper = draw([{ name: '' }, { name: 'Ketill', photo }]);
    expect(wrapper.html()).toContain('people.1.photo');
    expect(wrapper.html()).not.toContain('people.0.photo');
  });

  it('are left out without a name, and the block without people', () => {
    expect(draw([{ name: ' ' }, { name: 'Ketill' }]).findAll('li')).toHaveLength(1);
    expect(draw([]).find('section').exists()).toBe(false);
  });
});
