// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { useCartNews } from '../../../app/composables/useCartNews';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { COLLECTION_PRODUCTS } from '../../../app/storefront/demoData';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import preview from '../preview.json';

const SWEATER = 'tigull-sweater';
const OUT_OF_STOCK = {
  status: 409,
  errorId: 'CART_INSUFFICIENT_STOCK',
  code: 'CONFLICT',
  message: '',
};

async function mountOutfit(data: Record<string, unknown> = preview) {
  const storefront = createDemoStorefront();
  const options = mountOptions({ entry: { id: 'outfit', data } });
  Object.assign(options.global.provide, { [STOREFRONT_KEY]: storefront });
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { wrapper, add: vi.spyOn(storefront.cart, 'add'), cart: storefront.cart };
}
const sizes = (wrapper: VueWrapper) => wrapper.findAll<HTMLElement>('[role="combobox"]');
const press = async (wrapper: VueWrapper) => {
  await wrapper.get('[data-add]').trigger('click');
  await flushPromises();
};
async function pick(wrapper: VueWrapper, index: number, steps = 1) {
  const box = sizes(wrapper)[index]!;
  await box.trigger('click');
  await flushPromises();
  for (let step = 0; step < steps; step += 1) await box.trigger('keydown', { key: 'ArrowDown' });
  await box.trigger('keydown', { key: 'Enter' });
  await flushPromises();
}

beforeEach(() => {
  document.body.innerHTML = '';
  useCartNews().value = '';
});

describe('choosing', () => {
  it('asks for the sizes, and the focus goes to the first that is missing', async () => {
    const { wrapper, add } = await mountOutfit();
    await press(wrapper);
    expect(wrapper.get('[role="alert"]').text()).toBe('Choose sizes first.');
    expect(document.activeElement).toBe(sizes(wrapper)[0]!.element);
    expect(add).not.toHaveBeenCalled();
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('says how many are left to choose', async () => {
    const { wrapper } = await mountOutfit();
    await pick(wrapper, 0);
    await press(wrapper);
    expect(wrapper.get('[role="alert"]').text()).toBe('Choose sizes for the other pieces too.');
    await pick(wrapper, 1);
    expect(wrapper.get('[role="alert"]').text()).toBe('Choose a size for one more piece.');
    expect(document.activeElement).not.toBe(sizes(wrapper)[0]!.element);
  });

  it('has a number on the picture that leads to its row', async () => {
    const { wrapper } = await mountOutfit();
    const marks = wrapper.findAll<HTMLButtonElement>('button.mark');
    expect(marks.map((mark) => mark.text())).toEqual(['1', '2', '3']);
    await marks[1]!.trigger('click');
    await flushPromises();
    expect(document.activeElement).toBe(sizes(wrapper)[1]!.element);
  });
});

describe('adding', () => {
  const chooseAll = async (wrapper: VueWrapper) => {
    for (const index of [0, 1, 2]) await pick(wrapper, index);
  };

  it('puts one of each in the cart, opens it and says so there', async () => {
    const { wrapper, add, cart } = await mountOutfit();
    cart.drawerAvailable.value = true;
    await chooseAll(wrapper);
    await press(wrapper);
    expect(add).toHaveBeenCalledTimes(3);
    expect(add.mock.calls.every(([{ quantity }]) => quantity === 1)).toBe(true);
    expect(cart.drawerOpen.value).toBe(true);
    expect(useCartNews().value).toBe('The outfit is in your cart.');
  });

  it('keeps what went in when one is refused, and asks only for that one again', async () => {
    const { wrapper, add } = await mountOutfit();
    await chooseAll(wrapper);
    add.mockImplementation(async ({ productId }) =>
      productId === SWEATER ? (OUT_OF_STOCK as never) : null
    );
    await press(wrapper);
    expect(add).toHaveBeenCalledTimes(3);
    expect(wrapper.text()).toContain('Sold out in this size');
    expect(wrapper.text().match(/In your cart\./g)).toHaveLength(2);
    expect(document.activeElement).toBe(sizes(wrapper)[0]!.element);
    expect(await axe(wrapper.element)).toHaveNoViolations();

    await pick(wrapper, 0, 2);
    add.mockClear();
    add.mockResolvedValue(null);
    await press(wrapper);
    expect(add.mock.calls.map(([{ productId }]) => productId)).toEqual([SWEATER]);
    expect(useCartNews().value).toBe('The outfit is in your cart.');
  });

  it('is done when the refused piece is left out', async () => {
    const { wrapper, add } = await mountOutfit();
    await chooseAll(wrapper);
    add.mockImplementation(async ({ productId }) =>
      productId === SWEATER ? (OUT_OF_STOCK as never) : null
    );
    await press(wrapper);
    await wrapper
      .findAll('button')
      .find((button) => button.text().startsWith('Leave out'))!
      .trigger('click');
    await flushPromises();
    expect(add).toHaveBeenCalledTimes(3);
    expect(useCartNews().value).toBe('The outfit is in your cart.');
  });
});

it('is nothing for a visitor with one piece', async () => {
  const { wrapper } = await mountOutfit({ ...preview, items: preview.items.slice(0, 1) });
  expect(wrapper.find('section').exists()).toBe(false);
});

it('takes its pieces from a collection, in order, and keeps the marks', async () => {
  const { wrapper } = await mountOutfit({
    ...preview,
    items: preview.items.slice(0, 2).map(({ x, y }) => ({ x, y })),
    collection: { _type: 'collection', slug: 'wear-it-with' },
  });
  expect(wrapper.findAll('button.mark')).toHaveLength(2);
  expect(wrapper.findAll('[data-piece]').map((row) => row.attributes('data-piece'))).toEqual(
    COLLECTION_PRODUCTS['wear-it-with']!.slice(0, 5)
  );
});

it('has rows and no numbers without a picture', async () => {
  const { wrapper } = await mountOutfit({ ...preview, image: undefined });
  expect(wrapper.find('button.mark').exists()).toBe(false);
  expect(sizes(wrapper)).toHaveLength(3);
});
