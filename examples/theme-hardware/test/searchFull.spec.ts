// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { computed } from 'vue';
import { createDemoStorefront } from '../app/storefront/demo';
import { STOREFRONT_KEY } from '../app/storefront/types';
import Block from '../blocks/search/Block.vue';
import mock from '../blocks/search/mock.json';
import { mountOptions } from './support/mountBlock';

async function mountSearch(more: boolean) {
  const options = mountOptions({ entry: { id: 'search', data: mock } });
  const shop = createDemoStorefront({ query: 'pliers' });
  const { run } = shop.search;
  shop.search.run = (query) => {
    const result = run(query);
    return { ...result, data: computed(() => result.data.value && { ...result.data.value, more }) };
  };
  options.global.provide[STOREFRONT_KEY] = shop;
  const page = mount(Block, options);
  await flushPromises();
  return page;
}

it('says how many products it lists, and never that they are all when the answer was full', async () => {
  const whole = await mountSearch(false);
  const count = Number(/^(\d+) products$/.exec(whole.get('[role="status"]').text())![1]);
  expect(count).toBeGreaterThan(1);
  const full = await mountSearch(true);
  expect(full.get('[role="status"]').text()).toBe(`More than ${count - 1} products`);
  expect(full.text()).not.toMatch(/\(\d+\)/);
});
