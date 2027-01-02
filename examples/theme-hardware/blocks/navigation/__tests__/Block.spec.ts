// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeStega } from '@eldrajs/theme-core/stega';
import { createStaticPublishedPages, PUBLISHED_PAGES_KEY } from '@eldrajs/theme-vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const WEDNESDAY = new Date('2026-09-16T12:00:00Z');
let wide = true;

function mountHeader(data: Record<string, unknown> = preview, locale = 'en-US'): VueWrapper {
  return mount(Block, {
    ...mountOptions({ entry: { id: 'header', data: { ...mock, ...data } } }, { locale }),
    attachTo: document.body,
  });
}
const PANEL = { ...preview, menuStyle: 'panel' };
const menuButton = (header: VueWrapper) =>
  header.get<HTMLButtonElement>('.menu-button[aria-expanded]');
const panel = (header: VueWrapper) => header.find('.header-top nav');

beforeEach(() => {
  wide = true;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the menu on a wide screen', () => {
  it('opens under the header, and has no axe violation', async () => {
    const header = mountHeader(PANEL);
    expect(panel(header).exists()).toBe(false);
    await menuButton(header).trigger('click');
    expect(menuButton(header).attributes('aria-expanded')).toBe('true');
    expect(panel(header).text()).toContain('Hammers');
    expect(await axe(header.element)).toHaveNoViolations();
  });

  it('closes on Escape and gives the focus back to its button', async () => {
    const header = mountHeader(PANEL);
    await menuButton(header).trigger('click');
    panel(header).get('a:not([tabindex="-1"])').element.focus();
    await panel(header).trigger('keydown', { key: 'Escape' });
    expect(panel(header).exists()).toBe(false);
    expect(document.activeElement).toBe(menuButton(header).element);
  });

  it('closes on a click beside it', async () => {
    const header = mountHeader(PANEL);
    await menuButton(header).trigger('click');
    await header.get('.bg-overlay').trigger('click');
    expect(panel(header).exists()).toBe(false);
  });

  it('closes when the focus leaves the header, and not when it moves inside it', async () => {
    const header = mountHeader(PANEL);
    const outside = document.body.appendChild(document.createElement('button'));
    await menuButton(header).trigger('click');
    menuButton(header).element.focus();
    header.get<HTMLInputElement>('input').element.focus();
    await flushPromises();
    expect(panel(header).exists()).toBe(true);
    outside.focus();
    await flushPromises();
    expect(panel(header).exists()).toBe(false);
    outside.remove();
  });
});

describe('the side menu', () => {
  it('is what the button opens, and a department opens what is under it beside the list', async () => {
    const header = mountHeader();
    menuButton(header).element.focus();
    await menuButton(header).trigger('click');
    await flushPromises();
    const dialog = document.querySelector<HTMLElement>('dialog[open]')!;
    const tools = [...dialog.querySelectorAll<HTMLElement>('.side-row')].find((one) =>
      one.textContent!.includes('Tools')
    )!;
    expect(dialog.textContent).not.toContain('Hammers');
    tools.click();
    await flushPromises();
    expect(tools.getAttribute('aria-expanded')).toBe('true');
    const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button')];
    expect(stops[stops.indexOf(tools) + 1]!.textContent).toContain('All in Tools');
    expect(dialog.textContent).toContain('Hammers');
    expect(await axe(dialog)).toHaveNoViolations();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(document.activeElement).toBe(menuButton(header).element);
  });

  it('closes when a link is pressed, also one to the page the visitor is on', async () => {
    const header = mountHeader();
    await menuButton(header).trigger('click');
    await flushPromises();
    const dialog = document.querySelector<HTMLElement>('dialog[open]')!;
    [...dialog.querySelectorAll<HTMLElement>('.side-row')]
      .find((one) => one.textContent!.includes('Tools'))!
      .click();
    await flushPromises();
    dialog.querySelector<HTMLElement>('.side-under a')!.click();
    await flushPromises();
    expect(document.querySelector('dialog[open]')).toBeNull();
  });
});

describe('the menu on a small screen', () => {
  it('opens a department and goes back to where it came from', async () => {
    wide = false;
    const header = mountHeader();
    await menuButton(header).trigger('click');
    const drawer = () => document.querySelector<HTMLElement>('dialog[open]')!;
    const rows = () => [...drawer().querySelectorAll<HTMLButtonElement>('nav button')];
    expect(rows().map(({ textContent }) => textContent!.trim())).toEqual([
      'Tools',
      'Garden',
      'Home',
    ]);
    rows()[1]!.click();
    await flushPromises();
    expect(drawer().querySelector('h2')!.textContent).toContain('Garden');
    expect(drawer().textContent).toContain('Snow shovels');
    expect(document.activeElement).toBe(rows()[0]);
    expect(await axe(drawer())).toHaveNoViolations();
    rows()[0]!.click();
    await flushPromises();
    expect(document.activeElement).toBe(rows()[1]);
  });
});

describe('the opening hours of today', () => {
  it.each([
    ['en-US', 'Open today 08:00 - 18:00'],
    ['is-IS', 'Opið í dag 08:00 - 18:00'],
  ])('are those of the first shop, in %s', async (locale, line) => {
    vi.useFakeTimers({ now: WEDNESDAY, toFake: ['Date'] });
    const header = mountHeader(preview, locale);
    await flushPromises();
    expect(header.text()).toContain(line);
  });
});

describe('the opening hours of a chosen shop', () => {
  const HARBOUR = { name: 'Harbour', hours: { wednesday: '08:00 - 18:00' } };
  const HILL = { name: 'Hill', hours: { wednesday: '09:00 - 17:00' } };
  async function line(shops: Record<string, unknown>, hoursShop = ''): Promise<string> {
    vi.useFakeTimers({ now: WEDNESDAY, toFake: ['Date'] });
    const options = mountOptions({ entry: { id: 'header', data: { ...mock, hoursShop } } });
    options.global.provide[PUBLISHED_PAGES_KEY] = createStaticPublishedPages([
      {
        id: 'shops',
        publishedAt: '2026-09-01T09:00:00Z',
        data: {
          title: 'Shops',
          slug: 'shops',
          blocks: [{ id: 'shops', schemaApiId: 'shops', data: shops }],
        },
      },
    ]);
    const header = mount(Block, options);
    await flushPromises();
    const found = header.find('a[href="/shops"][class*="text-right"]');
    return found.exists() ? found.text() : '';
  }

  it('finds the shop by its name, whatever the builder or the merchant left around it', async () => {
    const name = encodeStega(' Hill ', {
      entryId: 'header',
      fieldPath: 'hoursShop',
      locale: 'en-US',
      kind: 'string',
    });
    expect(await line({ items: [HARBOUR, HILL] }, name)).toBe('Open today 09:00 - 17:00');
  });

  it('are those of a special day when it is today', async () => {
    const on = (date: string, hours: string) => ({
      items: [HARBOUR],
      specialDays: [{ date, hours }],
    });
    expect(await line(on('2026-09-16', ''))).toBe('Closed today');
    expect(await line(on('2026-09-16T00:00:00Z', '10:00 - 14:00'))).toBe(
      'Open today 10:00 - 14:00'
    );
    expect(await line(on('2026-09-17', ''))).toBe('Open today 08:00 - 18:00');
  });

  it('are not claimed of a shop that has not written any, nor while there is no shop: no line stands there', async () => {
    expect(await line({ items: [{ name: 'Harbour' }] })).toBe('');
    expect(await line({ items: [] })).toBe('');
  });

  it('lead nowhere when the merchant has taken the link away', () => {
    const header = mountHeader({ ...mock, links: [], moreLinks: [], hoursLink: undefined });
    expect(header.find('a[href="/shops"]').exists()).toBe(false);
  });
});

it('asks for products while the visitor types, and names the departments that match', async () => {
  const header = mountHeader();
  const field = header.get<HTMLInputElement>('input');
  field.element.focus();
  await field.setValue('ham');
  await vi.waitFor(() => expect(document.querySelectorAll('[role="option"]').length).toBe(2));
  const options = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent);
  expect(options.join(' ')).toMatch(/hammer/i);
  await field.trigger('keydown', { key: 'Escape' });
  await flushPromises();
  expect(field.attributes('aria-expanded')).toBe('false');
});
