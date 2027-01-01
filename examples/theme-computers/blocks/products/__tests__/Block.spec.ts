// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import { demoProvides } from '../../../stories/support/demoProvides';
import Block from '../Block.vue';

async function draw(title?: string) {
  const options = mountOptions({ entry: { id: 'products', data: { title } } });
  Object.assign(options.global.provide, demoProvides({ collectionHandle: 'best-sellers' }).provide);
  const wrapper = mount(Block, options);
  await flushPromises();
  return wrapper;
}

describe('products', () => {
  it('lists products under its own title', async () => {
    const wrapper = await draw('All products');
    expect(wrapper.get('h1').text()).toBe('All products');
    expect(wrapper.findAll('ul h2').length).toBeGreaterThan(1);
  });

  it('is named by the collection of the page', async () => {
    expect((await draw()).get('h1').text()).toBe('Best sellers');
  });
});
