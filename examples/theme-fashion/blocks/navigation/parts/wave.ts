import { nextTick, onScopeDispose, ref, watch, type Ref } from 'vue';

const DURATION = 1000;
const FRAMES = 40;
/** Points down the edge: enough for it to be a curve. */
const POINTS = 36;
const TURN = 2 * Math.PI;

/** The curve of every move of the site (`--eldra-ease-out`). */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
/**
 * The wave lands as softly as that curve does and sets off a little slower, as `cubic-bezier(0.5, 0.1, 0.1,
 * 1)`: with the curve itself it is past the middle of the window before the eye is on it.
 */
function roll(at: number): number {
  const along = (first: number, second: number, s: number) =>
    3 * (1 - s) ** 2 * s * first + 3 * (1 - s) * s ** 2 * second + s ** 3;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (along(0.5, 0.1, middle) < at) low = middle;
    else high = middle;
  }
  return at >= 1 ? 1 : along(0.1, 1, low);
}

/**
 * What the wave has covered when it is `at` of its way (0 to 1), as a `clip-path`: all there is behind an
 * edge that bends as it goes. It comes from the right, or from the left with `fromLeft`. `ahead` is for the
 * thin water that runs before it.
 */
export function waveAt(at: number, fromLeft: boolean, width: number, ahead = 0): string {
  const covered = roll(at);
  const swell = Math.sin(Math.PI * covered);
  const reach = Math.min(0.11, 150 / width);
  const front = 1.02 - 1.04 * covered - ahead * swell;
  const edge = Array.from({ length: POINTS + 1 }, (_, point) => {
    const y = point / POINTS;
    const bend =
      0.72 * Math.sin(TURN * (0.85 * y + 0.8 * covered + ahead)) +
      0.28 * Math.sin(TURN * (1.9 * y - 0.6 * covered));
    const x = front + reach * swell * bend;
    return [fromLeft ? 1 - x : x, y] as const;
  });
  const side = fromLeft ? 0 : 1;
  return `polygon(${[...edge, [side, 1], [side, 0]]
    .map(([x, y]) => `${(x! * 100).toFixed(2)}% ${(y! * 100).toFixed(2)}%`)
    .join(',')})`;
}

const waveFrames = (fromLeft: boolean, width: number, ahead = 0): Keyframe[] =>
  Array.from({ length: FRAMES + 1 }, (_, frame) => ({
    clipPath: waveAt(frame / FRAMES, fromLeft, width, ahead),
  }));

/**
 * The open menu changes from one department to the next as a wave: the next one lies on top of the one
 * that is open and is uncovered from the side it stands on in the row. A visitor who turns back halfway
 * turns the wave. `stack` is what is drawn, the open one last; when nothing moves it is that one alone.
 */
export function useMenuWave(options: {
  open: Ref<boolean>;
  shown: Ref<number>;
  /** The sheet of a department, and the thin water of the wave. */
  sheet: (index: number) => HTMLElement | null | undefined;
  foam: Ref<HTMLElement | null>;
}) {
  const { open, shown, sheet, foam } = options;
  const stack = ref([shown.value]);
  let moving: Animation[] = [];
  /** Those of the last one: what turns when the visitor does. */
  let onTop: Animation[] = [];
  let turned = false;

  function settle(): void {
    for (const animation of moving) animation.cancel();
    moving = [];
    onTop = [];
    turned = false;
    stack.value = [shown.value];
  }

  async function change(to: number, from: number): Promise<void> {
    if (
      typeof Element.prototype.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return settle();
    // Back to the one the wave is leaving, or on again after that.
    if (moving.length > 0 && stack.value.at(turned ? -1 : -2) === to) {
      turned = !turned;
      for (const animation of onTop) animation.reverse();
      return;
    }
    // A wave that is under way rolls on beneath this one; only the thin water is one and the same.
    const before = moving;
    turned = false;
    stack.value = [...stack.value.filter((index) => index !== to), to];
    await nextTick();
    const next = sheet(to);
    if (!next || !foam.value || shown.value !== to || !open.value) return settle();

    const kept = before.filter((animation) => {
      const { target } = animation.effect as KeyframeEffect;
      const again = target === foam.value || next.contains(target);
      if (again) animation.cancel();
      return !again;
    });
    const fromLeft = to < from;
    const width = next.offsetWidth;
    const timing: KeyframeAnimationOptions = { duration: DURATION, fill: 'both' };
    const wave = next.animate(waveFrames(fromLeft, width), timing);
    moving = [wave, foam.value.animate(waveFrames(fromLeft, width, 0.05), timing)];
    onTop = moving;
    const way = fromLeft ? -1 : 1;
    next.querySelectorAll('.menu-link').forEach((link, nth) => {
      moving.push(
        link.animate([{ opacity: 0, translate: `${way * 3}rem 0` }, {}], {
          duration: 600,
          delay: (fromLeft ? 70 : 200) + nth * 25,
          easing: EASE,
          fill: 'both',
        })
      );
    });
    next.querySelectorAll('.menu-photos img').forEach((photo) => {
      moving.push(
        photo.animate([{ scale: 1.12, translate: `${way * 4}% 0` }, {}], {
          duration: DURATION + 100,
          easing: EASE,
          fill: 'both',
        })
      );
    });
    moving = [...onTop, ...kept];
    const own = onTop;
    // A wave that is turned has a new end, and `finished` with it.
    let turns: boolean;
    do {
      turns = turned;
      await Promise.allSettled(own.map((animation) => animation.finished));
      if (onTop !== own) return;
    } while (turns !== turned);
    settle();
  }

  watch([open, shown], ([isOpen, to], [wasOpen, from]) => {
    if (isOpen && wasOpen && to !== from) void change(to, from);
    else settle();
  });
  onScopeDispose(() => {
    for (const animation of moving) animation.cancel();
  });
  return { stack };
}
