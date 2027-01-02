import { computed, onMounted, onScopeDispose, ref, watch, watchEffect, type Ref } from 'vue';

export interface StickyHeaderOptions {
  /** The header's own element. */
  bar: Ref<HTMLElement | null>;
  /** The merchant's switch. Off, the header goes with the page and nothing here does anything. */
  sticky: () => boolean;
  /** An open menu, drawer or search: the header stays as it is for as long. */
  inUse: () => boolean;
  /** What a focused or linked-to part of the page keeps free above it (WCAG 2.4.11). */
  scrollPadding: string;
  /**
   * `false`: the whole header slides away on the way down and comes back on the way up. `true`: it
   * turns into a small bar as soon as the page has moved a little, and stays. On a small screen it goes
   * with the page first, and only once it is out of view it is a bar that slides in on the way up and out
   * on the way down. At the very top that bar lies where the header is, and turns back into it.
   */
  shrinks?: boolean;
  /** With `shrinks`: on every screen the header does what it otherwise does on a small one only. */
  returns?: () => boolean;
}

/** A trackpad settling is no change of direction. */
const SCROLL_JITTER = 4;
/** Small from the one, whole again from the other: the slack between them keeps it from flickering. */
const SHRINKS_AT = 40;
const WHOLE_AT = 8;
/** Where a bar that always stays would take too much of the window: a phone, held either way. */
const SMALL_SCREEN = '(width < 48rem), (height < 30rem)';

/** What every header on the page has put on `<html>`, the last one's being the one that stands. */
const onPage = new Map<string, Map<symbol, string>>();
/**
 * A client-side page change builds the next page's header before it takes this one away, so a header
 * gives back only what is its own: the value of the one that is left stands again, or none.
 */
function pageProperty(name: string) {
  const owner = Symbol(name);
  const values = onPage.get(name) ?? onPage.set(name, new Map()).get(name)!;
  const apply = (): void => {
    const last = [...values.values()].at(-1);
    if (last === undefined) document.documentElement.style.removeProperty(name);
    else document.documentElement.style.setProperty(name, last);
  };
  return {
    set(value: string): void {
      values.set(owner, value);
      apply();
    },
    clear(): void {
      if (values.delete(owner)) apply();
    },
  };
}

/**
 * A header that follows the page. It is `position: fixed`, not `sticky`: a sticky box stays within its
 * own parent, and a block's parent is a wrapper of exactly the header's height, so it would scroll away
 * with it. The header therefore leaves the page's flow, and the block keeps its room: with a spacer of
 * `height` (the starter), or with a box around the header that takes `placeStyle` (`shrinks`).
 *
 * It never leaves while it is used: an open menu or search, or keyboard focus inside it (2.4.7).
 * `--eldra-header-height` on `<html>` is how much of the window it covers now, `0px` while it is away, for
 * the page's own sticky parts to stand under it.
 */
export function useStickyHeader(options: StickyHeaderOptions) {
  const { bar, inUse, scrollPadding, shrinks = false } = options;
  const sticky = computed(options.sticky);
  const scrolled = ref(false);
  const hiddenByScroll = ref(false);
  /**
   * True only while focus inside the bar is `:focus-visible`: a mouse click on a button focuses it too,
   * and the dialog it opens gives the focus back on close, so counting any focus would pin the bar open
   * for the rest of the visit instead of for the keyboard visitor 2.4.7 protects.
   */
  const focusWithin = ref(false);
  const compact = ref(false);
  const pinned = ref(false);
  const small = ref(false);
  /** It has just left the page's flow, out of view: the slide begins with the next move. */
  const leaving = ref(false);
  /** A part of the page, where it stands. */
  const goes = computed(() => small.value || options.returns?.() === true);
  const resting = computed(() => pinned.value && goes.value && !compact.value);
  const height = ref<number | null>(null);
  const wholeHeight = ref<number | null>(null);
  let lastScrollY = 0;

  const hidden = computed(
    () => sticky.value && hiddenByScroll.value && !inUse() && !focusWithin.value
  );

  function direction(y: number): 'down' | 'up' | null {
    const delta = y - lastScrollY;
    if (Math.abs(delta) <= SCROLL_JITTER) return null;
    lastScrollY = y;
    return delta > 0 ? 'down' : 'up';
  }

  function slide(): void {
    const y = window.scrollY;
    scrolled.value = y > 0;
    const way = direction(y);
    if (!sticky.value) return;
    if (y <= (bar.value?.offsetHeight ?? 0)) hiddenByScroll.value = false;
    else if (way !== null) hiddenByScroll.value = way === 'down';
  }

  /** Where the keyboard is may be a part only one of the two sizes has, and then the size waits. */
  function keepsFocus(next: boolean): boolean {
    const element = bar.value;
    const active = document.activeElement;
    if (!focusWithin.value || element === null || active === null) return true;
    element.toggleAttribute('data-compact', next);
    const seen =
      active.getClientRects().length > 0 &&
      getComputedStyle(active).getPropertyValue('--header-part').trim() !== 'gone';
    element.toggleAttribute('data-compact', !next);
    return seen;
  }

  function shrink(): void {
    const y = window.scrollY;
    scrolled.value = y > 0;
    const way = direction(y);
    if (!pinned.value) return;
    const wholeAt = goes.value ? 1 : WHOLE_AT;
    const shrinksAt = goes.value ? (wholeHeight.value ?? 0) : SHRINKS_AT;
    const next = compact.value ? y >= wholeAt : y > shrinksAt;
    const turns = next !== compact.value && !inUse() && keepsFocus(next);
    if (turns) compact.value = next;
    if (!compact.value || !goes.value) hiddenByScroll.value = false;
    else if (turns) {
      hiddenByScroll.value = true;
      leaving.value = true;
      requestAnimationFrame(() => requestAnimationFrame(() => (leaving.value = false)));
    } else if (way !== null) hiddenByScroll.value = way === 'down';
  }

  let frame: number | null = null;
  function shrinkSoon(): void {
    frame ??= requestAnimationFrame(() => {
      frame = null;
      shrink();
    });
  }

  /** Between the two sizes the whole header lies over the page's first lines. */
  function uncover(event: FocusEvent): void {
    if (!pinned.value || resting.value || compact.value || window.scrollY <= 0 || inUse()) return;
    if (event.target instanceof Node && !bar.value?.contains(event.target)) compact.value = true;
  }

  watchEffect((onCleanup) => {
    if (typeof window === 'undefined') return;
    const onScroll = shrinks ? shrinkSoon : slide;
    window.addEventListener('scroll', onScroll, { passive: true });
    if (shrinks) document.addEventListener('focusin', uncover);
    onCleanup(() => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', uncover);
    });
  });
  watchEffect((onCleanup) => {
    if (typeof window === 'undefined' || !shrinks) return;
    const screen = window.matchMedia?.(SMALL_SCREEN);
    if (screen === undefined) return;
    const read = (): void => {
      small.value = screen.matches;
      shrinkSoon();
    };
    small.value = screen.matches;
    screen.addEventListener?.('change', read);
    onCleanup(() => screen.removeEventListener?.('change', read));
  });
  onScopeDispose(() => {
    if (frame !== null) cancelAnimationFrame(frame);
  });

  function onFocusIn(event: FocusEvent): void {
    const target = event.target;
    // `:focus-visible` is the browser's own keyboard-vs-pointer call, re-read on every focusin —
    // including a dialog's programmatic `.focus()` back onto its opener, which the browser attributes
    // to whatever closed the dialog: a mouse on the close button or backdrop does not match, Escape
    // does, and that pin lasts only until focus leaves the bar. An engine that can't evaluate the
    // selector can't tell the two apart; it is treated as keyboard, the conservative 2.4.7 default.
    try {
      focusWithin.value = target instanceof Element ? target.matches(':focus-visible') : true;
    } catch {
      focusWithin.value = true;
    }
  }
  function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    focusWithin.value = next instanceof Node && (bar.value?.contains(next) ?? false);
    if (shrinks) shrinkSoon();
  }

  const padding = pageProperty('scroll-padding-top');
  watchEffect((onCleanup) => {
    if (typeof document === 'undefined') return;
    if (!sticky.value) return;
    padding.set(scrollPadding);
    onCleanup(() => padding.clear());
  });

  const covered = pageProperty('--eldra-header-height');
  let smallSize = '';
  function measure(element: HTMLElement): void {
    const small = element.hasAttribute('data-compact');
    const { width, height: tall } = element.getBoundingClientRect();
    height.value = tall;
    if (!shrinks) return;
    const size = `${width} ${tall}`;
    if (small && size === smallSize) return;
    if (small) smallSize = size;
    // The window turned or the text grew while the bar is small: the place it left is as high as the
    // whole header.
    if (small) element.removeAttribute('data-compact');
    wholeHeight.value = element.getBoundingClientRect().height;
    if (small) element.setAttribute('data-compact', '');
  }
  watchEffect((onCleanup) => {
    if (typeof document === 'undefined') return;
    if (!sticky.value || typeof ResizeObserver === 'undefined' || bar.value === null) {
      covered.clear();
      height.value = null;
      return;
    }
    const element = bar.value;
    const observer = new ResizeObserver(() => measure(element));
    // The small bar may differ from the whole one in its padding only.
    observer.observe(element, shrinks ? { box: 'border-box' } : undefined);
    measure(element);
    onCleanup(() => {
      observer.disconnect();
      covered.clear();
      height.value = null;
    });
  });
  // `sync`, so a resize is published in the observer's own callback.
  watchEffect(
    () => {
      if (typeof document === 'undefined' || height.value === null) return;
      const visible = hidden.value || resting.value ? 0 : height.value;
      covered.set(`${visible}px`);
    },
    { flush: 'sync' }
  );

  if (shrinks) {
    // Measured in the page's flow first, and only then taken out of it.
    const pin = (): void => {
      if (sticky.value && bar.value !== null) measure(bar.value);
      pinned.value = sticky.value;
      compact.value = false;
      hiddenByScroll.value = false;
      lastScrollY = window.scrollY;
      shrink();
    };
    onMounted(() => {
      pin();
      watch([sticky, () => options.returns?.()], pin);
      watch(inUse, (used) => !used && shrinkSoon());
    });
  }

  return {
    scrolled,
    hidden,
    /** The bar's measured height, `null` until it is measured and while the switch is off. */
    height,
    onFocusIn,
    onFocusOut,
    /** For the header's element. A theme's `compact:` classes and its CSS go by `data-compact`. */
    barAttributes: computed(() => ({
      class: pinned.value && [
        resting.value
          ? 'absolute inset-x-0 top-0 z-30'
          : 'fixed top-0 right-(--eldra-scrollbar-width,0px) left-0 z-30',
        // Slow enough to be seen: in the short, quick-starting one of a button it looks like a jump.
        resting.value || leaving.value
          ? 'motion-safe:transition-[color] motion-safe:duration-base motion-safe:ease-out'
          : 'motion-safe:[transition:translate_500ms_cubic-bezier(0.32,0.72,0,1),color_var(--eldra-duration-base)_var(--ease-out)]',
        hidden.value && '-translate-y-full',
      ],
      'data-pinned': pinned.value ? '' : undefined,
      'data-compact': compact.value ? '' : undefined,
      'data-away': pinned.value && hidden.value ? '' : undefined,
    })),
    /** For the box around it, which keeps the whole header's room in the page. */
    placeStyle: computed(() =>
      pinned.value && wholeHeight.value !== null
        ? {
            position: 'relative' as const,
            height: `${wholeHeight.value}px`,
            '--header-whole': `${wholeHeight.value}px`,
          }
        : undefined
    ),
  };
}
