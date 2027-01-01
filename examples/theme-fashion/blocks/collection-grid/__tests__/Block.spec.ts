// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import preview from '../preview.json';

async function mountGrid(data: Record<string, unknown> = {}) {
  const wrapper = mount(Block, {
    ...mountOptions({ entry: { id: 'grid', data: { ...preview, ...data } } }),
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}
const opener = (wrapper: VueWrapper) => wrapper.get<HTMLElement>('button[aria-haspopup="dialog"]');
const drawer = () => document.querySelector<HTMLElement>('dialog[open]')!;
const show = () =>
  [...drawer().querySelectorAll('button')].find((one) => /^Show \d/.test(one.textContent!.trim()))!;

async function open(wrapper: VueWrapper) {
  opener(wrapper).element.focus();
  await opener(wrapper).trigger('click');
  await flushPromises();
}

beforeEach(() => {
  document.body.innerHTML = '';
});

it('filters and sorts in one drawer that says how many are left, and tells it on the page', async () => {
  const wrapper = await mountGrid();
  await open(wrapper);
  expect(drawer().querySelectorAll('input[type="radio"]').length).toBeGreaterThan(1);
  expect(await axe(drawer())).toHaveNoViolations();
  const before = show().textContent;
  const swatch = drawer().querySelector('[data-part="swatch"]')!;
  const colour = swatch.closest('label')!.querySelector('input')!;
  colour.click();
  await vi.waitFor(() => expect(show().textContent).not.toBe(before));
  const count = show().textContent!.match(/\d+/)![0];
  show().click();
  await flushPromises();
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(wrapper.get('.list-bar [role="status"]').text()).toMatch(new RegExp(`^${count} `));
  expect(opener(wrapper).text()).toContain('1');
});

it('leaves the page alone when the drawer is closed with Escape', async () => {
  const wrapper = await mountGrid();
  const before = wrapper.get('.list-bar [role="status"]').text();
  await open(wrapper);
  drawer().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  await flushPromises();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await flushPromises();
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.activeElement).toBe(opener(wrapper).element);
  expect(wrapper.get('.list-bar [role="status"]').text()).toBe(before);
});

it('has the picture of the merchant among the products, when there is one', async () => {
  const withTile = await mountGrid();
  expect(withTile.find('.product-grid > .tile a').attributes('href')).toBe('/vetur');
  withTile.unmount();
  const without = await mountGrid({ tile: undefined });
  expect(without.find('.product-grid > .tile').exists()).toBe(false);
});
