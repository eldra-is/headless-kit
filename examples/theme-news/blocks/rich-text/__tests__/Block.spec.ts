// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';

const draw = (data: Record<string, unknown>) =>
  mount(Block, mountOptions({ entry: { id: 'rich-text', data: { ...mock, ...data } } }));

describe('rich-text', () => {
  it('names its section by its heading', () => {
    const section = draw({}).get('section');
    const heading = section.get('h2');
    expect(heading.text()).toBe(mock.heading);
    expect(section.attributes('aria-labelledby')).toBe(heading.attributes('id'));
  });

  it('can have the title of the page', () => {
    expect(draw({ level: 'page-title' }).get('h1').text()).toBe(mock.heading);
  });

  it('draws nothing without a heading and a text', () => {
    expect(draw({ heading: '', body: undefined }).find('section').exists()).toBe(false);
  });
});
