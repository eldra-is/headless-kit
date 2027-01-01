// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import categoryPage from '../../../pages/category.page.json';
import Block from '../Block.vue';

const DATA = categoryPage.blocks.find(({ apiId }) => apiId === 'collection-grid')!.data;

async function mountGrid(filters: Record<string, string[]> = {}, locale = 'en-US') {
  const storefront = createDemoStorefront({ filters, categoryPath: 'sound' });
  const options = mountOptions({ entry: { id: 'grid', data: DATA } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const grid = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { grid, storefront };
}
type Grid = Awaited<ReturnType<typeof mountGrid>>['grid'];
const chips = (grid: Grid) =>
  grid.findAll<HTMLButtonElement>('ul[aria-label="Active filters"] li button');
const beside = (grid: Grid, words: string) =>
  grid.findAll('aside label').find((label) => label.text().startsWith(words))!;
const names = (grid: Grid) => grid.findAll('h3[data-part=title]').map((title) => title.text());

describe('the products of a category', () => {
  it('has no axe violation in either language, filtered or with nothing left', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      for (const filters of [
        { availability: ['in_stock'] },
        { brand: ['Ternik'], onSale: ['true'] },
      ]) {
        const { grid } = await mountGrid(filters, locale);
        expect(await axe(grid.element.parentElement!)).toHaveNoViolations();
        grid.unmount();
      }
    }
  });

  it('is narrowed by a maker from the keyboard, and the address keeps it', async () => {
    const { grid, storefront } = await mountGrid();
    expect(names(grid)).toHaveLength(6);
    const ternik = beside(grid, 'Ternik').get<HTMLInputElement>('input');
    ternik.element.focus();
    expect(document.activeElement).toBe(ternik.element);
    await ternik.trigger('click');
    await vi.waitFor(() => expect(names(grid)).toHaveLength(2));
    expect(storefront.route.filters.brand).toEqual(['Ternik']);
    expect(chips(grid)[0]!.text()).toContain('Ternik');
  });

  it('keeps the focus among the filters in use when one is taken off', async () => {
    const { grid } = await mountGrid({ availability: ['in_stock'], brand: ['Ternik'] });
    expect(chips(grid)).toHaveLength(3);
    chips(grid)[0]!.element.focus();
    await chips(grid)[0]!.trigger('click');
    await vi.waitFor(() => expect(chips(grid)).toHaveLength(2));
    expect(document.activeElement).toBe(chips(grid)[0]!.element);
  });

  it('filters in a drawer on a phone: nothing changes before the button, and the focus returns', async () => {
    const { grid } = await mountGrid();
    const opener = grid
      .findAll<HTMLButtonElement>('button')
      .find((one) => one.text() === 'Filters')!;
    opener.element.focus();
    await opener.trigger('click');
    await flushPromises();
    const drawer = document.querySelector<HTMLElement>('dialog[open]')!;
    const box = [...drawer.querySelectorAll('label')].find((one) =>
      one.textContent!.trim().startsWith('In stock')
    )!;
    box.click();
    await flushPromises();
    expect(names(grid)).toHaveLength(6);
    const show = [...drawer.querySelectorAll('button')].find((one) =>
      /^Show \d+ items$/.test(one.textContent!.trim())
    )!;
    expect(await axe(drawer)).toHaveNoViolations();
    show.click();
    await vi.waitFor(() => expect(chips(grid).length).toBeGreaterThan(0));
    await vi.waitFor(() => expect(document.querySelector('dialog[open]')).toBeNull());
    expect(document.activeElement).toBe(opener.element);
  });

  it('leaves the way on when nothing matches', async () => {
    const { grid } = await mountGrid({ brand: ['Ternik'], onSale: ['true'] });
    expect(names(grid)).toHaveLength(0);
    expect(grid.text()).toContain('Nothing matches all of this.');
    const clear = grid.findAll('button').find((one) => one.text() === 'Clear filters')!;
    await clear.trigger('click');
    await vi.waitFor(() => expect(names(grid)).toHaveLength(6));
  });
});
