// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { useShopStock } from '../../app/composables/useShopStock';
import { createDemoStorefront } from '../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontVariantStock } from '../../app/storefront/types';

const at = (variantId: string, quantity: number): StorefrontVariantStock[] => [
  { variantId, available: true, places: [{ name: 'Harbour', quantity, isDefault: true }] },
];

it('shows only the chosen variant’s stock, and none when it cannot be read', async () => {
  const answers = new Map<string, (stock: StorefrontVariantStock[]) => void>();
  const source = createDemoStorefront();
  source.shops.stock = vi.fn(([id]: readonly string[]) =>
    id === 'broken'
      ? Promise.reject(new Error('503'))
      : new Promise((resolve) => answers.set(id!, resolve))
  );
  const variant = ref<string | null>('a');
  const wrapper = mount(
    defineComponent(() => {
      const stock = useShopStock(() => variant.value);
      return () => h('p', stock.value.map(({ name, quantity }) => `${name} ${quantity}`).join());
    }),
    { global: { provide: { [STOREFRONT_KEY]: source } } }
  );
  await flushPromises();
  variant.value = 'b';
  await flushPromises();
  answers.get('b')!(at('b', 2));
  answers.get('a')!(at('a', 9));
  await flushPromises();
  expect(wrapper.text()).toBe('Harbour 2');
  variant.value = 'broken';
  await flushPromises();
  expect(wrapper.text()).toBe('');
  variant.value = null;
  await flushPromises();
  expect(source.shops.stock).toHaveBeenCalledTimes(3);
});
