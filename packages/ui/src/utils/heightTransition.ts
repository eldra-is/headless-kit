import { parseCssDurationMs, prefersReducedMotion, readCssVar } from './cssTiming';

/**
 * Animates an element's height between 0 and its natural height, for `AccordionItem` and `Expand`.
 * Duration and easing are the element's own tokens; when they do not resolve, nothing animates.
 */

export interface PanelHeightAnimator {
  /** Opens from 0, or from the current height of a close still running. Resolves once settled. */
  open(): Promise<void>;
  /** Closes to 0, or from the current height of an open still running. Resolves once settled. */
  close(): Promise<void>;
}

/** Use one animator per element for its whole lifetime: two would fight over its `overflow`. */
export function createPanelHeightAnimator(panel: HTMLElement): PanelHeightAnimator {
  let currentAnimation: Animation | null = null;
  let originalOverflow: string | null = null; // non-null exactly while an animation owns `overflow`

  function settle(): void {
    currentAnimation = null;
    if (originalOverflow !== null) {
      panel.style.overflow = originalOverflow;
      originalOverflow = null;
    }
  }

  function run(
    freshFromPx: number,
    toPx: number,
    durationVar: string,
    easingVar: string
  ): Promise<void> {
    const reversing = currentAnimation !== null;
    // Read before cancelling, while the running animation still sets the height.
    const fromPx = reversing ? panel.getBoundingClientRect().height : freshFromPx;
    if (reversing) {
      currentAnimation!.cancel();
      currentAnimation = null;
    }
    if (prefersReducedMotion() || typeof panel.animate !== 'function') {
      settle();
      return Promise.resolve();
    }
    const duration = parseCssDurationMs(readCssVar(panel, durationVar));
    if (duration === null) {
      settle();
      return Promise.resolve();
    }
    // A reversal must not capture the previous animation's `hidden` as the value to restore.
    if (originalOverflow === null) originalOverflow = panel.style.overflow;
    panel.style.overflow = 'hidden';
    const easing = readCssVar(panel, easingVar) || 'ease';
    const animation = panel.animate([{ height: `${fromPx}px` }, { height: `${toPx}px` }], {
      duration,
      easing,
    });
    currentAnimation = animation;
    return animation.finished
      .then(
        () => undefined,
        () => undefined // cancelled by a reversal, which owns the cleanup
      )
      .then(() => {
        if (currentAnimation !== animation) return; // superseded before it naturally finished
        settle();
      });
  }

  return {
    open: () => run(0, panel.scrollHeight, '--eldra-duration-base', '--eldra-ease-out'),
    close: () => run(panel.scrollHeight, 0, '--eldra-duration-base', '--eldra-ease-in'),
  };
}
