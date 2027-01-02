// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watch } from 'vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const phone = (matches: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }));
beforeEach(() => phone(false));
afterEach(() => vi.unstubAllGlobals());

function mountHeader(
  data: Record<string, unknown> = { ...preview, menuStyle: 'panel' },
  { locale = 'en-US', storefront = createDemoStorefront() } = {}
) {
  const options = mountOptions({ entry: { id: 'nav', data } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  return mount(Block, { ...options, attachTo: document.body });
}
type Header = ReturnType<typeof mountHeader>;
const menu = (header: Header) => header.get<HTMLButtonElement>('[data-menu]');
async function search(header: Header, word: string) {
  const field = header.get<HTMLInputElement>('[role=combobox]');
  field.element.focus();
  await field.trigger('focusin');
  await field.setValue(word);
  await vi.waitFor(() => expect(header.find('[role=listbox]').exists()).toBe(true), 2000);
  await vi.waitFor(() => expect(header.find('[role=option]').exists()).toBe(true), 2000);
  return field;
}

describe('the header', () => {
  it('links to the shops where the merchant says, or not at all', () => {
    const shops = (shopsLink: unknown) =>
      mountHeader({ brandText: 'A shop', shopsLink })
        .findAll('a')
        .filter((link) => link.text() === 'Shops')
        .map((link) => link.attributes('href'));
    expect(shops({ kind: 'url', url: '/shops' })).toEqual(['/shops']);
    expect(shops({ kind: 'url', url: '/visit-us' })).toEqual(['/visit-us']);
    expect(shops(undefined)).toEqual([]);
  });

  it('has no axe violation in either language, closed or open', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      for (const data of [mock, preview].map((one) => ({ ...one, menuStyle: 'panel' }))) {
        const header = mountHeader(data, { locale });
        expect(await axe(header.element)).toHaveNoViolations();
        await menu(header).trigger('click');
        expect(await axe(header.element)).toHaveNoViolations();
        header.unmount();
      }
    }
  });

  it('opens its menu with a button and closes it with Escape, where the button has the focus again', async () => {
    const header = mountHeader();
    menu(header).element.focus();
    await menu(header).trigger('click');
    expect(menu(header).attributes('aria-expanded')).toBe('true');
    const link = header.findAll<HTMLAnchorElement>('a').find((one) => one.text() === 'Speakers')!;
    link.element.focus();
    await link.trigger('keydown', { key: 'Escape' });
    expect(menu(header).attributes('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu(header).element);
  });

  it('opens a drawer on a phone, with every link of the menu', async () => {
    phone(true);
    const header = mountHeader();
    await menu(header).trigger('click');
    await flushPromises();
    const drawer = document.querySelector<HTMLElement>('dialog[open]')!;
    expect(await axe(drawer)).toHaveNoViolations();
    const words = [...drawer.querySelectorAll('a')].map((one) => one.textContent!.trim());
    expect(words).toEqual(expect.arrayContaining(['All sound', 'Speakers', 'Offers', 'Shops']));
  });

  it('finds products and categories while the visitor types, and is moved through with the arrows', async () => {
    const header = mountHeader();
    const field = await search(header, 'speaker');
    const options = header.findAll('[role=option]');
    expect(options[0]!.text()).toContain('Ómur');
    expect(options.map((one) => one.text())).toContain('Speakers');
    expect(await axe(header.element)).toHaveNoViolations();
    await field.trigger('keydown', { key: 'ArrowDown' });
    expect(field.attributes('aria-activedescendant')).toBe(options[0]!.attributes('id'));
  });

  it("has no price beside what is not sold in the shopper's currency", async () => {
    const storefront = createDemoStorefront();
    const { run } = storefront.search;
    storefront.search.run = (query) => {
      const result = run(query);
      watch(
        result.data,
        (found) => found?.products.forEach(({ price }) => price && (price.soldInCurrency = false)),
        { flush: 'sync' }
      );
      return result;
    };
    const header = mountHeader(preview, { storefront });
    await search(header, 'speaker');
    expect(header.get('[role=listbox]').text()).not.toContain('ISK');
  });

  it('puts its menu right after the button, with the focus in it, and closes it when the focus leaves', async () => {
    const header = mountHeader();
    const after = document.createElement('button');
    document.body.append(after);
    const stops = () =>
      header.findAll<HTMLElement>('a[href], button, input').map((one) => one.element);
    menu(header).element.focus();
    await menu(header).trigger('click');
    await flushPromises();
    const first = header.get('nav a').element;
    expect(document.activeElement).toBe(first);
    expect(stops().indexOf(first as HTMLElement)).toBe(stops().indexOf(menu(header).element) + 1);
    header.get<HTMLInputElement>('[role=combobox]').element.focus();
    await flushPromises();
    expect(menu(header).attributes('aria-expanded')).toBe('true');
    after.focus();
    await flushPromises();
    expect(menu(header).attributes('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(after);
    after.remove();
  });

  it('gives the field the focus when the search is closed with its button', async () => {
    const header = mountHeader();
    const field = await search(header, 'speaker');
    const close = header.get<HTMLButtonElement>('button[aria-label="Close search"]');
    close.element.focus();
    await close.trigger('click');
    await flushPromises();
    expect(header.find('[role=listbox]').exists()).toBe(false);
    expect(document.activeElement).toBe(field.element);
  });
});

describe('the side menu', () => {
  const opened = () => document.querySelector<HTMLElement>('dialog[open]')!;
  const row = (word: string) =>
    [...opened().querySelectorAll<HTMLElement>('.side-row')].find(
      (one) => one.textContent!.trim() === word
    )!;

  it('is what the button opens, and a category opens what is under it beside the list', async () => {
    const header = mountHeader(preview);
    menu(header).element.focus();
    await menu(header).trigger('click');
    await flushPromises();
    expect(menu(header).attributes('aria-expanded')).toBe('true');
    expect(opened().textContent).not.toContain('For school');
    row('Laptops').click();
    await flushPromises();
    expect(row('Laptops').getAttribute('aria-expanded')).toBe('true');
    expect(opened().textContent).toContain('For school');
    expect(await axe(opened())).toHaveNoViolations();
    const stops = [...opened().querySelectorAll<HTMLElement>('a[href], button')];
    expect(stops[stops.indexOf(row('Laptops')) + 1]!.textContent).toContain('All laptops');
    row('Sound').click();
    await flushPromises();
    expect(opened().textContent).not.toContain('For school');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(opened()).toBeNull();
    expect(document.activeElement).toBe(menu(header).element);
    header.unmount();
  });

  it('closes when a link is pressed, also one to the page the visitor is on', async () => {
    const header = mountHeader(preview);
    await menu(header).trigger('click');
    row('Laptops').click();
    await flushPromises();
    opened().querySelector<HTMLElement>('.side-under a')!.click();
    await flushPromises();
    expect(opened()).toBeNull();
    header.unmount();
  });

  it('has room for twenty categories, where the panel has six', async () => {
    const menuItems = Array.from({ length: 24 }, (_, nth) => ({
      ...preview.menuItems[0]!,
      label: `Category ${nth + 1}`,
    }));
    const side = mountHeader({ ...preview, menuItems });
    await menu(side).trigger('click');
    await flushPromises();
    expect(opened().querySelectorAll('.side-row')).toHaveLength(20);
    side.unmount();
    const panel = mountHeader({ ...preview, menuItems, menuStyle: 'panel' });
    await menu(panel).trigger('click');
    expect(panel.findAll('[data-menu] + nav h2')).toHaveLength(6);
    panel.unmount();
  });
});
