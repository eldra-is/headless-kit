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
    expect(menu.textContent).toContain('Everything for men');
    const women = [...menu.querySelectorAll('button')].find((one) => one.textContent === 'Women')!;
    expect(women.getAttribute('aria-pressed')).toBe('false');
    women.click();
    await flushPromises();
    expect(women.getAttribute('aria-pressed')).toBe('true');
    expect(menu.textContent).toContain('Everything for women');
    expect(menu.textContent).not.toContain('Everything for men');
    expect(await axe(menu)).toHaveNoViolations();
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
