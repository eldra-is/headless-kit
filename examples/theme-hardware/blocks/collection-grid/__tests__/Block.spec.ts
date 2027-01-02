// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';

const DATA = {
  scope: 'catalogue',
  variant: 'sidebar',
  filters: [{ source: 'category' }, { source: 'price' }, { source: 'availability' }],
};
const FILTERS = { availability: ['in_stock'], price: ['-3500'] };

async function mountGrid(filters: Record<string, string[]> = {}, locale = 'en-US') {
  const storefront = createDemoStorefront({ filters });
  const options = mountOptions({ entry: { id: 'grid', data: DATA } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return wrapper;
}
type Grid = Awaited<ReturnType<typeof mountGrid>>;
const chips = (grid: Grid) =>
  grid.findAll<HTMLButtonElement>('li button').filter((chip) => chip.text().includes('remove'));

describe('the products of a department', () => {
  it('has no axe violation in either language', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      const grid = await mountGrid(FILTERS, locale);
      expect(await axe(grid.element.parentElement!)).toHaveNoViolations();
      grid.unmount();
    }
  });

  it('shows what is filtered, and keeps the focus there when one is taken away', async () => {
    const grid = await mountGrid(FILTERS);
    expect(chips(grid)).toHaveLength(2);
    chips(grid)[0]!.element.focus();
    await chips(grid)[0]!.trigger('click');
    await flushPromises();
    expect(chips(grid)).toHaveLength(1);
    expect(document.activeElement).toBe(chips(grid)[0]!.element);
    await chips(grid)[0]!.trigger('click');
    await flushPromises();
    expect(chips(grid)).toHaveLength(0);
    expect(document.activeElement!.textContent).toMatch(/\d+ products/);
  });
});
