// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import preview from '../preview.json';

async function mountHeader(data: Record<string, unknown> = preview, locale = 'en-US') {
  const wrapper = mount(Block, {
    ...mountOptions({ entry: { id: 'header', data } }, { locale }),
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}
const opened = () => document.querySelector<HTMLElement>('dialog[open]');
/** What the visitor can reach of the open menu: the sheets of the other departments wait behind it. */
const inMenu = (menu: HTMLElement): string =>
  [...menu.querySelectorAll<HTMLElement>('.menu-sheet')]
    .filter((sheet) => !sheet.hasAttribute('inert') && sheet.style.visibility !== 'hidden')
    .map((sheet) => sheet.textContent)
    .join(' ');
const button = (wrapper: VueWrapper, name: string) =>
  wrapper
    .findAll<HTMLElement>('button, a')
    .find((one) => [one.text(), one.attributes('aria-label')].includes(name))!;
const escape = async () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await flushPromises();
};

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('the menu', () => {
  it('opens on the department that was pressed, and changes it in place', async () => {
    const wrapper = await mountHeader();
    await button(wrapper, 'Men').trigger('click');
    await flushPromises();
    const menu = opened()!;
    expect(inMenu(menu)).toContain('Everything for men');
    const women = [...menu.querySelectorAll('button')].find((one) => one.textContent === 'Women')!;
    expect(women.getAttribute('aria-pressed')).toBe('false');
    women.click();
    await flushPromises();
    expect(women.getAttribute('aria-pressed')).toBe('true');
    expect(inMenu(menu)).toContain('Everything for women');
    expect(inMenu(menu)).not.toContain('Everything for men');
    expect(await axe(menu)).toHaveNoViolations();
  });

  it('gives every department a colour: the one picked, or the next in turn', async () => {
    const menuItems = preview.menuItems.map((item, at) =>
      at === 2 ? { ...item, colour: 'second' } : item
    );
    const wrapper = await mountHeader({ ...preview, menuItems });
    await button(wrapper, 'Men').trigger('click');
    await flushPromises();
    const grounds = [...opened()!.querySelectorAll<HTMLElement>('.menu-sheet')].map(
      ({ dataset }) => dataset.ground
    );
    expect(grounds).toEqual(['accent', 'second', 'second']);
  });

  it('has the departments only behind the menu button when the shop asks for it', async () => {
    const wrapper = await mountHeader({ ...preview, menuStyle: 'button' });
    const names = wrapper.findAll('.header-lead button, .header-lead a').map((one) => one.text());
    expect(names).toContain('Menu');
    expect(names).not.toContain('Men');
    await button(wrapper, 'Menu').trigger('click');
    await flushPromises();
    expect(inMenu(opened()!)).toContain('Everything for women');
  });

  it('opens on the first department that has a menu', async () => {
    const [first, ...rest] = preview.menuItems;
    const menuItems = [{ ...first, links: [], pictures: [] }, ...rest];
    const wrapper = await mountHeader({ ...preview, menuItems, menuStyle: 'button' });
    await button(wrapper, 'Menu').trigger('click');
    await flushPromises();
    expect(inMenu(opened()!)).toContain('Everything for men');
  });

  it('closes on Escape and gives the focus back', async () => {
    const wrapper = await mountHeader();
    const women = button(wrapper, 'Women');
    women.element.focus();
    await women.trigger('click');
    await flushPromises();
    expect(opened()).not.toBeNull();
    await escape();
    expect(opened()).toBeNull();
    expect(document.activeElement).toBe(women.element);
  });

  it('is a plain link where there is nothing under the department', async () => {
    const [first] = preview.menuItems;
    const wrapper = await mountHeader({
      ...preview,
      menuItems: [{ label: 'New', link: first!.link }],
    });
    expect(button(wrapper, 'New').attributes('href')).toBe('/categories/women');
  });

  it('marks a word that opens a menu only beside a plain link', async () => {
    const marked = (wrapper: VueWrapper) =>
      wrapper.findAll('nav .opens-menu').map((one) => one.text());
    expect(marked(await mountHeader())).toEqual([]);
    const menuItems = preview.menuItems.map((item, at) =>
      at === 2 ? { ...item, links: [], pictures: [] } : item
    );
    expect(marked(await mountHeader({ ...preview, menuItems }))).toEqual(['Women', 'Men']);
    const plain = preview.menuItems.map((item) => ({ ...item, links: [], pictures: [] }));
    expect(marked(await mountHeader({ ...preview, menuItems: plain }))).toEqual([]);
  });
});

describe('the search', () => {
  const open = async (wrapper: VueWrapper) => {
    await button(wrapper, 'Search').trigger('click');
    await flushPromises();
  };

  it('opens with the focus in the field, and is a form that leads to the results', async () => {
    const wrapper = await mountHeader();
    await open(wrapper);
    const form = opened()!.querySelector('form')!;
    expect(form.getAttribute('action')).toBe('/search');
    expect(form.querySelector('input')!.name).toBe('q');
    expect(document.activeElement).toBe(form.querySelector('input'));
    expect(await axe(opened()!)).toHaveNoViolations();
    await escape();
    expect(opened()).toBeNull();
  });

  it('shows what is found while the visitor types, and says so', async () => {
    const wrapper = await mountHeader();
    await open(wrapper);
    const input = opened()!.querySelector('input')!;
    const status = () => opened()!.querySelector('[role="status"]')!.textContent!.trim();
    const type = async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await flushPromises();
    };
    await type('sweater');
    await vi.waitFor(() => expect(status()).toMatch(/^\d+ items?$/));
    expect(opened()!.textContent).toContain('Voð sweater');
    await type('qqqq');
    await vi.waitFor(() => expect(status()).toContain('Nothing found'));
    expect(await axe(opened()!)).toHaveNoViolations();
  });
});

it('leaves the search link alone when it is opened in a new tab', async () => {
  const wrapper = await mountHeader();
  const link = button(wrapper, 'Search');
  expect(link.attributes('href')).toBe('/search');
  await link.trigger('click', { metaKey: true });
  await flushPromises();
  expect(opened()).toBeNull();
});

it('has the shop name as text for a screen reader, once', async () => {
  const wrapper = await mountHeader();
  expect(wrapper.get('a[href="/"]').text()).toContain('Rökkva');
  expect(wrapper.get('#shop-word').element.closest('[aria-hidden="true"]')).not.toBeNull();
});

it('has the same header in Icelandic', async () => {
  const wrapper = await mountHeader(preview, 'is-IS');
  expect(button(wrapper, 'Leita').exists()).toBe(true);
  expect(await axe(wrapper.element)).toHaveNoViolations();
});
