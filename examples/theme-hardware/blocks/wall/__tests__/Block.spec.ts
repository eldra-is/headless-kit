// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { watch } from 'vue';
import { encodeStega } from '@eldrajs/theme-core/stega';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

async function mountWall(data: Record<string, unknown>) {
  const wrapper = mount(Block, mountOptions({ entry: { id: 'wall', data } }));
  await flushPromises();
  return wrapper;
}
const hrefs = (wall: Awaited<ReturnType<typeof mountWall>>) =>
  wall.findAll('ul a').map((link) => link.attributes('href'));

describe('the wall', () => {
  it('hangs the cut-outs on the board when every product has one', async () => {
    const wall = await mountWall(preview);
    expect(wall.find('.board').exists()).toBe(true);
    expect(wall.findAll('.board img')).toHaveLength(preview.items.length);
    expect(hrefs(wall)[0]).toBe(preview.items[0]!.product.url);
    expect(await axe(wall.element)).toHaveNoViolations();
  });

  it('shows all of them as cards when one has no cut-out', async () => {
    const items = preview.items.map((item, at) => (at === 3 ? { ...item, picture: null } : item));
    const wall = await mountWall({ ...preview, items });
    expect(wall.find('.board').exists()).toBe(false);
    expect(wall.findAll('.cards .card')).toHaveLength(items.length);
    expect(await axe(wall.element)).toHaveNoViolations();
  });

  it('leaves out a product the shop does not have', async () => {
    const [first, ...rest] = preview.items;
    const gone = { ...first!, product: { kind: 'url', url: '/products/no-such-thing' } };
    const wall = await mountWall({ ...preview, items: [gone, ...rest] });
    expect(hrefs(wall)).toEqual(rest.map(({ product }) => product.url));
  });

  it('has the outlines of tools, which say nothing, when it has no product', async () => {
    const wall = await mountWall(mock);
    expect(wall.get('ul').attributes('aria-hidden')).toBe('true');
    expect(wall.findAll('li svg')).toHaveLength(7);
    expect(wall.get('h1').text()).not.toBe('');
  });

  it('sizes its words by the longest one, so that none is broken in two', async () => {
    const wall = await mountWall({ ...mock, heading: 'Everything in its place' });
    expect(wall.get('h1').attributes('style')).toContain('--letters: 10');
  });

  it('counts the letters of a heading the builder has marked, not its marks', async () => {
    const heading = encodeStega('Everything in its place', {
      entryId: 'wall',
      fieldPath: 'heading',
      locale: 'en-US',
      kind: 'string',
    });
    const wall = await mountWall({ ...mock, heading });
    expect(wall.get('h1').attributes('style')).toContain('--letters: 10');
  });

  it.each([
    preview,
    { ...preview, items: preview.items.map((item) => ({ ...item, picture: null })) },
  ])(
    "says that a product is not sold in the shopper's currency instead of a price",
    async (data) => {
      const options = mountOptions({ entry: { id: 'wall', data } });
      const storefront = createDemoStorefront();
      const { byHandles } = storefront.catalog;
      storefront.catalog.byHandles = (handles) => {
        const result = byHandles(handles);
        watch(
          result.data,
          (items) => items?.forEach(({ price }) => (price.soldInCurrency = false)),
          { flush: 'sync' }
        );
        return result;
      };
      options.global.provide[STOREFRONT_KEY] = storefront;
      const wall = mount(Block, options);
      await flushPromises();
      expect(wall.findAll('ul a')).toHaveLength(data.items.length);
      expect(wall.findAll('[data-part="current"]')).toHaveLength(0);
      expect(wall.get('ul a').text()).toContain('Not available in ISK');
    }
  );
});
