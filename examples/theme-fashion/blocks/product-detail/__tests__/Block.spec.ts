// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import preview from '../preview.json';

const SWEATER = 'tigull-sweater';

async function mountProduct(data: Record<string, unknown> = {}, locale = 'en-US') {
  const storefront = createDemoStorefront();
  const options = mountOptions(
    { entry: { id: 'product', data: { ...preview, productHandle: SWEATER, ...data } } },
    { locale }
  );
  Object.assign(options.global.provide, { [STOREFRONT_KEY]: storefront });
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { wrapper, add: vi.spyOn(storefront.cart, 'add') };
}
const size = (wrapper: VueWrapper, value: string) =>
  wrapper
    .findAll<HTMLInputElement>('input[type="radio"]')
    .find(({ element }) => element.value === value)!;
const opened = () => document.querySelector<HTMLElement>('dialog[open]');
const named = (wrapper: VueWrapper, name: string) =>
  wrapper.findAll<HTMLElement>('button').find((one) => one.text() === name)!;
const escape = async () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await flushPromises();
};

beforeEach(() => {
  document.body.innerHTML = '';
});

it('asks for a size before it adds, in both languages', async () => {
  for (const [locale, asks] of [
    ['en-US', 'Choose a size first.'],
    ['is-IS', 'Veldu stærð fyrst.'],
  ] as const) {
    const { wrapper, add } = await mountProduct({}, locale);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await vi.waitFor(() => expect(wrapper.text()).toContain(asks));
    expect(add).not.toHaveBeenCalled();
    expect((document.activeElement as HTMLInputElement).type).toBe('radio');
    expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
    wrapper.unmount();
  }
});

it('adds the version of the chosen size', async () => {
  const { wrapper, add } = await mountProduct();
  await size(wrapper, 'M').setValue(true);
  await wrapper.get('form').trigger('submit');
  await vi.waitFor(() => expect(add).toHaveBeenCalledOnce());
  expect(add.mock.calls[0]![0]).toMatchObject({ productId: SWEATER, quantity: 1 });
});

it('names the size that is sold out', async () => {
  const { wrapper } = await mountProduct();
  const label = size(wrapper, 'XL').element.labels![0]!;
  expect(`${label.textContent} ${size(wrapper, 'XL').attributes('aria-label') ?? ''}`).toMatch(
    /sold out/i
  );
});

it('opens the size guide beside the size, and gives the focus back', async () => {
  const { wrapper } = await mountProduct();
  const guide = named(wrapper, 'Size guide');
  guide.element.focus();
  await guide.trigger('click');
  await flushPromises();
  expect(opened()!.querySelectorAll('tbody th[scope="row"]')).toHaveLength(5);
  expect(await axe(opened()!)).toHaveNoViolations();
  await escape();
  expect(opened()).toBeNull();
  expect(document.activeElement).toBe(guide.element);
});

it('has no size guide while the shop has written none', async () => {
  const { wrapper } = await mountProduct({
    sizeGuideColumns: [],
    sizeGuideRows: [],
    sizeGuideText: undefined,
  });
  expect(named(wrapper, 'Size guide')).toBeUndefined();
});

it('enlarges the picture that was pressed', async () => {
  const { wrapper } = await mountProduct();
  const pictures = wrapper.findAll<HTMLElement>('button[aria-label^="Enlarge"]');
  expect(pictures).toHaveLength(3);
  await pictures[1]!.trigger('click');
  await flushPromises();
  expect(opened()!.textContent).toContain('2 / 3');
  await escape();
  expect(opened()).toBeNull();
});
