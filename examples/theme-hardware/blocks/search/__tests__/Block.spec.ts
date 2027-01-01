// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { useProductCount } from '../../../app/composables/useProductCount';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import preview from '../preview.json';

async function mountSearch(query: string) {
  const options = mountOptions({ entry: { id: 'search', data: preview } });
  options.global.provide[STOREFRONT_KEY] = createDemoStorefront({ query });
  const wrapper = mount(Block, options);
  await flushPromises();
  return wrapper;
}

describe('the search page', () => {
  it('shows what it found and how many', async () => {
    const page = await mountSearch('screwdriver');
    const found = page.findAll('a[href^="/products/"]');
    expect(found.length).toBeGreaterThan(0);
    expect(page.get('[role="status"]').text()).toMatch(/^\d+ products?$/);
    expect(await axe(page.element)).toHaveNoViolations();
  });

  it('says so when it found nothing, and leads on', async () => {
    const page = await mountSearch('zzzz');
    expect(page.find('a[href="/products"]').exists()).toBe(true);
    expect(await axe(page.element)).toHaveNoViolations();
  });
});

it.each([
  ['en-US', 1, '1 product'],
  ['en-US', 21, '21 products'],
  ['is-IS', 1, '1 vara'],
  ['is-IS', 21, '21 vara'],
  ['is-IS', 11, '11 vörur'],
  ['is-IS', 111, '111 vörur'],
])('counts products in %s: %i', (locale, count, text) => {
  const Count = defineComponent(() => {
    const countOf = useProductCount();
    return () => h('p', countOf(count));
  });
  const { global } = mountOptions({ entry: { id: '', data: {} } }, { locale });
  expect(mount(Count, { global }).text()).toBe(text);
});
