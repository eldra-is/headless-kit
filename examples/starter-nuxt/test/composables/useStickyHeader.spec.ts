// @vitest-environment jsdom
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { useStickyHeader } from '../../app/composables/useStickyHeader';

const BAR_HEIGHT = 120;
const sticky = ref(true);
const menuOpen = ref(false);
let small = true;
let frames: FrameRequestCallback[] = [];
let wrapper: VueWrapper;
let observed: (() => void)[] = [];

function open(shrinks: boolean): void {
  wrapper = mount(
    defineComponent({
      setup() {
        const bar = ref<HTMLElement | null>(null);
        const header = useStickyHeader({
          bar,
          sticky: () => sticky.value,
          inUse: () => menuOpen.value,
          scrollPadding: '6rem',
          shrinks,
        });
        return () =>
          h('div', { style: header.placeStyle.value, 'data-hidden': header.hidden.value }, [
            h(
              'header',
              {
                ref: bar,
                ...header.barAttributes.value,
                onFocusin: header.onFocusIn,
                onFocusout: header.onFocusOut,
              },
              h('button', 'Menu')
            ),
            h('a', { href: '#' }, 'A link in the page'),
          ]);
      },
    }),
    { attachTo: document.body }
  );
}
async function scrollTo(y: number): Promise<void> {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  window.dispatchEvent(new Event('scroll'));
  await frame();
}
async function frame(): Promise<void> {
  for (const run of frames.splice(0)) run(0);
  await nextTick();
}
async function onLargeScreen(): Promise<void> {
  wrapper.unmount();
  small = false;
  open(true);
  await nextTick();
}
/** jsdom knows `:focus-visible` and never matches it. */
function byKeyboard(element: HTMLElement): void {
  const matches = element.matches.bind(element);
  vi.spyOn(element, 'matches').mockImplementation(
    (selector) => selector === ':focus-visible' || matches(selector)
  );
  element.focus();
}
const header = (): HTMLElement => wrapper.get('header').element;
const isSmall = (): boolean => 'compact' in header().dataset;
const isAway = (): boolean => wrapper.attributes('data-hidden') === 'true';
const root = document.documentElement.style;

beforeEach(() => {
  sticky.value = true;
  menuOpen.value = false;
  small = true;
  frames = [];
  observed = [];
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run));
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
  vi.stubGlobal('matchMedia', () => ({ matches: small }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(run: () => void) {
        observed.push(run);
      }
      observe(): void {}
      disconnect(): void {}
    }
  );
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(BAR_HEIGHT);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: BAR_HEIGHT,
  } as DOMRect);
});
afterEach(() => {
  wrapper.unmount();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const room = (height: number): string =>
  `position: relative; height: ${height}px; --header-whole: ${height}px;`;

describe('a header that slides away', () => {
  beforeEach(() => open(false));

  it('goes on the way down and comes back on the way up', async () => {
    await scrollTo(400);
    expect(isAway()).toBe(true);
    expect(root.getPropertyValue('--eldra-header-height')).toBe('0px');
    await scrollTo(360);
    expect(isAway()).toBe(false);
    expect(root.getPropertyValue('--eldra-header-height')).toBe(`${BAR_HEIGHT}px`);
  });

  it('takes no notice of a trackpad settling', async () => {
    await scrollTo(400);
    await scrollTo(397);
    expect(isAway()).toBe(true);
  });

  it('never becomes the small bar', async () => {
    await scrollTo(400);
    expect(isSmall()).toBe(false);
    expect(header().dataset.pinned).toBeUndefined();
  });
});

describe('a header that becomes a small bar', () => {
  beforeEach(async () => {
    open(true);
    await nextTick();
  });

  it('keeps the room the whole header had in the page', async () => {
    expect(wrapper.attributes('style')).toBe(room(BAR_HEIGHT));
    await scrollTo(400);
    expect(wrapper.attributes('style')).toBe(room(BAR_HEIGHT));
  });

  it('is whole again at the top of a large screen, with slack between the two', async () => {
    await onLargeScreen();
    await scrollTo(30);
    expect(isSmall()).toBe(false);
    await scrollTo(60);
    expect(isSmall()).toBe(true);
    await scrollTo(20);
    expect(isSmall()).toBe(true);
    await scrollTo(0);
    expect(isSmall()).toBe(false);
  });

  it('goes on the way down and comes back on the way up on a small screen', async () => {
    await scrollTo(400);
    expect(isAway()).toBe(true);
    expect(header().className).toContain('-translate-y-full');
    await scrollTo(360);
    expect(isAway()).toBe(false);
    expect(isSmall()).toBe(true);
  });

  it('goes with the page on a small screen until it is out of view', async () => {
    expect(header().className).toContain('absolute');
    await scrollTo(BAR_HEIGHT);
    expect([isSmall(), isAway()]).toEqual([false, false]);
    expect(header().className).toContain('absolute');
    await scrollTo(BAR_HEIGHT + 1);
    expect([isSmall(), isAway()]).toEqual([true, true]);
    expect(header().className).toContain('fixed');
  });

  it('is put out of view without a slide, and slides from then on', async () => {
    await scrollTo(400);
    expect(header().className).not.toContain('transition:translate');
    await frame();
    await frame();
    expect(header().className).toContain('transition:translate');
  });

  it('stays the bar up to the very top of a small screen, and is a part of the page there', async () => {
    await scrollTo(400);
    await scrollTo(20);
    await scrollTo(2);
    expect([isSmall(), isAway()]).toEqual([true, false]);
    expect(header().className).toContain('fixed');
    await scrollTo(0);
    expect([isSmall(), isAway()]).toEqual([false, false]);
    expect(header().className).toContain('absolute');
  });

  it('comes back for a slow finger too', async () => {
    await scrollTo(400);
    for (const y of [398, 396, 394]) await scrollTo(y);
    expect(isAway()).toBe(false);
  });

  it('stays on a large screen, both ways', async () => {
    await onLargeScreen();
    await scrollTo(400);
    expect([isSmall(), isAway()]).toEqual([true, false]);
    await scrollTo(360);
    expect([isSmall(), isAway()]).toEqual([true, false]);
  });

  it('reads the page once a frame, however many scroll events there are', async () => {
    for (let at = 0; at < 20; at += 1) window.dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
    await frame();
  });

  it('stays as it is while a menu is open, and follows the page again after', async () => {
    await scrollTo(400);
    await scrollTo(360);
    menuOpen.value = true;
    await scrollTo(440);
    expect([isSmall(), isAway()]).toEqual([true, false]);
    await scrollTo(0);
    expect(isSmall()).toBe(true);
    menuOpen.value = false;
    await nextTick();
    await frame();
    expect(isSmall()).toBe(false);
  });

  it('stays while the keyboard is in it, and goes once it has left', async () => {
    byKeyboard(header().querySelector('button')!);
    vi.spyOn(header().querySelector('button')!, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    await scrollTo(400);
    expect(isAway()).toBe(false);
    wrapper.get('a').element.focus();
    await frame();
    await scrollTo(440);
    expect(isAway()).toBe(true);
  });

  it('does not shrink a focused part of itself away', async () => {
    const button = header().querySelector('button')!;
    byKeyboard(button);
    const rects = vi.spyOn(button, 'getClientRects');
    rects.mockReturnValue([] as unknown as DOMRectList);
    await scrollTo(400);
    expect(isSmall()).toBe(false);
    rects.mockReturnValue([{}] as unknown as DOMRectList);
    await scrollTo(440);
    expect(isSmall()).toBe(true);
  });

  it('does not fade a focused part of itself away', async () => {
    const button = header().querySelector('button')!;
    byKeyboard(button);
    vi.spyOn(button, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    button.style.setProperty('--header-part', 'gone');
    await scrollTo(400);
    expect(isSmall()).toBe(false);
    button.style.removeProperty('--header-part');
    await scrollTo(440);
    expect(isSmall()).toBe(true);
  });

  it('uncovers what gets the focus while the whole header lies over the page', async () => {
    await onLargeScreen();
    await scrollTo(30);
    wrapper.get('a').element.focus();
    await nextTick();
    expect(isSmall()).toBe(true);
  });

  it('goes with the page when the merchant switches it off', async () => {
    await scrollTo(400);
    sticky.value = false;
    await nextTick();
    await nextTick();
    expect([isSmall(), isAway()]).toEqual([false, false]);
    expect(header().dataset.pinned).toBeUndefined();
    expect(header().className).not.toContain('fixed');
    expect(wrapper.attributes('style')).toBeUndefined();
    expect(root.getPropertyValue('scroll-padding-top')).toBe('');
    expect(root.getPropertyValue('--eldra-header-height')).toBe('');
  });

  it('leaves nothing on the page behind it', () => {
    expect(root.getPropertyValue('scroll-padding-top')).toBe('6rem');
    wrapper.unmount();
    expect(root.getPropertyValue('scroll-padding-top')).toBe('');
    expect(root.getPropertyValue('--eldra-header-height')).toBe('');
  });

  it('keeps what the next page’s header has put on the page when it goes', async () => {
    await onLargeScreen();
    const before = wrapper;
    open(true);
    await nextTick();
    before.unmount();
    expect(root.getPropertyValue('scroll-padding-top')).toBe('6rem');
    expect(root.getPropertyValue('--eldra-header-height')).toBe(`${BAR_HEIGHT}px`);
  });

  it('gives the page back to the header that is left', async () => {
    await onLargeScreen();
    const first = wrapper;
    open(true);
    await nextTick();
    wrapper.unmount();
    wrapper = first;
    expect(root.getPropertyValue('scroll-padding-top')).toBe('6rem');
    expect(root.getPropertyValue('--eldra-header-height')).toBe(`${BAR_HEIGHT}px`);
  });

  it('follows text that grows while the bar is small', async () => {
    let large = 1;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return {
          width: 390,
          height: ('compact' in this.dataset ? 60 : BAR_HEIGHT) * large,
        } as DOMRect;
      }
    );
    await scrollTo(400);
    for (const run of observed) run();
    await nextTick();
    expect(wrapper.attributes('style')).toBe(room(BAR_HEIGHT));
    large = 1.5;
    for (const run of observed) run();
    await nextTick();
    expect(wrapper.attributes('style')).toBe(room(BAR_HEIGHT * 1.5));
    expect(isSmall()).toBe(true);
  });
});
