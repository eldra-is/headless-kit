// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import notFound from '../app/notFound.json';
import FooterBlock from '../blocks/footer/Block.vue';
import NavigationBlock from '../blocks/navigation/Block.vue';
import { axe } from './support/axe';
import { mountOptions } from './support/mountBlock';

/** The header and footer of the missing page on a phone, with the menu open. */
async function open(block: typeof FooterBlock | typeof NavigationBlock, data: object, own: object) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('<') }));
  const entry = { id: 'e1', data: { brandText: 'A shop', ...data }, ...own };
  const wrapper = mount(block as typeof FooterBlock, {
    ...mountOptions({ entry }),
    attachTo: document.body,
  });
  await flushPromises();
  const menu = wrapper.findAll('button').filter((one) => MENU.test(nameOf(one.element)));
  if (menu.length > 0) await menu.at(-1)!.trigger('click');
  await flushPromises();
  return wrapper;
}
const MENU = /^(Menu|Products)$/;
const nameOf = (one: Element) => (one.getAttribute('aria-label') ?? one.textContent ?? '').trim();
/** What only a shop has: links to it, and the buttons that open the cart. */
const ofShop = () =>
  [...document.querySelectorAll('a, button')].filter(
    (one) =>
      /\/(account|account-orders|sign-in|wishlist|cart|order-status)$/.test(
        one.getAttribute('href') ?? ''
      ) || /^cart/i.test(nameOf(one))
  );

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

it.each([
  ['header', NavigationBlock, notFound.navigation],
  ['footer', FooterBlock, notFound.footer],
])(
  'the %s offers no account, wishlist or cart where nothing is sold',
  async (_part, block, data) => {
    const sells = await open(block, data, {});
    expect(ofShop().length).toBeGreaterThan(0);
    sells.unmount();
    document.body.innerHTML = '';
    const wrapper = await open(block, data, { shop: false });
    expect(ofShop().map(nameOf)).toEqual([]);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  }
);
