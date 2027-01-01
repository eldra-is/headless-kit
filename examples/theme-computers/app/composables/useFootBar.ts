import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue';

/** The bars that float at the foot of the window, from the lowest up. */
const BARS = ['buy', 'compare'] as const;
type FootBar = (typeof BARS)[number];
/** Between the bars and what has the focus, which has a ring around it. */
const AIR = 12;
const room = reactive<Record<FootBar, number>>({ buy: 0, compare: 0 });

/** What has the focus is kept clear of every bar: when it is moved to, and when a bar comes or grows. */
function keepClear(): void {
  const bars = room.buy + room.compare;
  const taken = bars === 0 ? 0 : bars + AIR;
  document.documentElement.style.scrollPaddingBottom = taken === 0 ? '' : `${taken}px`;
  // The bar to buy stays to the end of the page, which therefore ends above it.
  document.body.style.paddingBottom = room.buy === 0 ? '' : `${room.buy}px`;
  const focused = document.activeElement;
  if (taken === 0 || focused === null || focused === document.body) return;
  if (focused.closest('[data-foot-bar], dialog') !== null) return;
  const { top, bottom } = focused.getBoundingClientRect();
  if (top < window.innerHeight && bottom > window.innerHeight - taken) {
    focused.scrollIntoView?.({ block: 'nearest' });
  }
}

/**
 * Measures a bar while it floats (`element` is null when it does not), `gap` above what is under it.
 * Answers how much of the foot of the window the bars under it take.
 */
export function useFootBar(
  name: FootBar,
  element: Readonly<Ref<HTMLElement | null>>,
  gap = 0
): { below: ComputedRef<number>; height: ComputedRef<number> } {
  let observer: ResizeObserver | undefined;
  function measure(): void {
    const height = element.value?.offsetHeight ?? 0;
    const taken = height === 0 ? 0 : height + gap;
    if (taken === room[name]) return;
    room[name] = taken;
    keepClear();
  }
  onMounted(() =>
    watch(
      element,
      (bar) => {
        observer?.disconnect();
        if (bar !== null && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(measure);
          observer.observe(bar);
        }
        measure();
      },
      { immediate: true, flush: 'post' }
    )
  );
  onBeforeUnmount(() => {
    observer?.disconnect();
    room[name] = 0;
    keepClear();
  });
  return {
    below: computed(() =>
      BARS.slice(0, BARS.indexOf(name)).reduce((sum, bar) => sum + room[bar], 0)
    ),
    height: computed(() => (room[name] === 0 ? 0 : room[name] - gap)),
  };
}
