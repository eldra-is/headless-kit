// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import CompareBox from '../../../app/components/CompareBox.vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';

const box = (handle: string) =>
  h(CompareBox, { key: handle, handle, title: handle, image: `/images/${handle}.webp` });
const LIST = ['skerva-blaer-15', 'skerva-blaer-13', 'norrin-vari-14', 'ternik-mt5'];

async function mountBar(locale = 'en-US') {
  const options = mountOptions({ entry: { id: 'bar', data: {} } }, { locale });
  const Page = defineComponent(() => () => [...LIST.map(box), h(Block, options.props)]);
  const page = mount(Page, { global: options.global, attachTo: document.body });
  await flushPromises();
  return page;
}
type Page = Awaited<ReturnType<typeof mountBar>>;
async function tick(page: Page, index: number) {
  await page.findAll('input[type=checkbox]')[index]!.trigger('click');
  await flushPromises();
}
const bar = (page: Page) => page.find('section[data-section=primary]');
const button = (page: Page, words: string) =>
  bar(page)
    .findAll('button, a')
    .find((one) => one.text() === words)!;

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.style.scrollPaddingBottom = '';
});

describe('the bar of what is being compared', () => {
  it('comes with the first product, and leads on from the second', async () => {
    const page = await mountBar();
    expect(bar(page).exists()).toBe(false);
    await tick(page, 0);
    expect(bar(page).get('[role=status]').text()).toBe('1 chosen');
    expect(button(page, 'Compare').attributes('aria-disabled')).toBe('true');
    await tick(page, 1);
    expect(button(page, 'Compare').attributes('href')).toBe(
      '/compare?p=skerva-blaer-15,skerva-blaer-13'
    );
    await button(page, 'Clear').trigger('click');
    expect(bar(page).exists()).toBe(false);
  });

  it('asks before it begins again with a product of another kind', async () => {
    const page = await mountBar();
    await tick(page, 0);
    await tick(page, 3);
    const boxes = page.findAll<HTMLInputElement>('input[type=checkbox]');
    expect(boxes[3]!.element.checked).toBe(false);
    await button(page, 'Cancel').trigger('click');
    expect(boxes[0]!.element.checked).toBe(true);
    await tick(page, 3);
    await button(page, 'Start again').trigger('click');
    await flushPromises();
    expect(boxes.map(({ element }) => element.checked)).toEqual([false, false, false, true]);
  });

  it('has no axe violation in either language, whatever it says', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      localStorage.clear();
      const page = await mountBar(locale);
      await tick(page, 0);
      expect(await axe(page.element.parentElement!)).toHaveNoViolations();
      await tick(page, 3);
      expect(await axe(page.element.parentElement!)).toHaveNoViolations();
      page.unmount();
    }
  });

  it('keeps what has the focus clear of its own height while it floats, and of nothing after Clear', async () => {
    let seen: IntersectionObserverCallback = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          seen = callback;
        }
        observe() {}
        disconnect() {}
      }
    );
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(180);
    const room = () => document.documentElement.style.scrollPaddingBottom;
    const page = await mountBar();
    await tick(page, 0);
    const at = async (bottom: number) => {
      const entry = { boundingClientRect: { bottom }, rootBounds: { bottom: 800 } };
      seen([entry] as never, {} as never);
      await flushPromises();
    };
    await at(1200);
    expect(bar(page).element.closest('.fixed')).not.toBeNull();
    expect(room()).toBe('208px');
    await at(700);
    expect(bar(page).element.closest('.fixed')).toBeNull();
    expect(room()).toBe('');
    await at(1200);
    await button(page, 'Clear').trigger('click');
    await flushPromises();
    expect(room()).toBe('');
  });

  it('leaves the focus on a product when a button takes itself away', async () => {
    const page = await mountBar();
    const input = (index: number) => page.findAll('input[type=checkbox]')[index]!.element;
    await tick(page, 0);
    (button(page, 'Clear').element as HTMLElement).focus();
    await button(page, 'Clear').trigger('click');
    await flushPromises();
    expect(document.activeElement).toBe(input(0));
    await tick(page, 0);
    await tick(page, 3);
    (button(page, 'Start again').element as HTMLElement).focus();
    await button(page, 'Start again').trigger('click');
    await flushPromises();
    expect(document.activeElement).toBe(input(3));
  });

  it('remembers the products of this visit when the browser keeps nothing', async () => {
    (await mountBar()).unmount();
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, clear() {} });
    const page = await mountBar();
    await tick(page, 0);
    await tick(page, 1);
    page.unmount();
    const next = await mountBar();
    expect(bar(next).get('[role=status]').text()).toBe('2 chosen');
    await button(next, 'Clear').trigger('click');
  });
});
