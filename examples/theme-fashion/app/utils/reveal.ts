/**
 * A theme whose pages are for finding things quickly sets `--reveal-pace` on `:root` under 1: every time and
 * distance here is multiplied by it.
 */
const PACE = '--reveal-pace';
/** Starts fast and settles slowly, as the sheets of a phone do. `--eldra-ease-out` of a theme is the same. */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const RISE = { duration: 1200, easing: EASE };
/** Slower to start than the rise, or a part is there before the eye is. */
const FADE = { duration: 900, easing: 'cubic-bezier(0.4, 0, 0.4, 1)' };
const FROM = `calc(clamp(3rem, 8vw, 5.5rem) * var(${PACE}, 1))`;
/** Between two parts that come into view together, and for no more than this many of them. */
const STEP = 110;
const MAX_STEPS = 4;
/** How far up the window, in percent, a part has to come: where it is looked at, not where it comes in. */
const EDGE = 16;

const BLOCK = '[data-eldra-block]';

const isShown = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement && !element.matches('dialog, script, style, template');

const boxes = (element: Element): HTMLElement[] =>
  [...element.children]
    .filter(isShown)
    .flatMap((child) => (getComputedStyle(child).display === 'contents' ? boxes(child) : [child]))
    .filter((child) => child.getClientRects().length > 0);

const hasWords = (element: Element): boolean =>
  [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && /\S/.test(node.textContent ?? '')
  );

/** One thing to the eye: a card, a picture, a button, a panel with a ground of its own. */
function isWhole(element: HTMLElement): boolean {
  if (element.matches('li, a, button, label, figure, picture, article, table, svg, img, video'))
    return true;
  const { backgroundColor, backgroundImage } = getComputedStyle(element);
  return (
    hasWords(element) ||
    backgroundImage !== 'none' ||
    !/^(transparent|.*, 0\))$/.test(backgroundColor)
  );
}

/** Two or more that stand in a line, or a list. */
function isRow(element: HTMLElement): boolean {
  if (boxes(element).length < 2) return false;
  if (element.matches('ul, ol, dl')) return true;
  const { display, flexDirection } = getComputedStyle(element);
  return /grid/.test(display) || (/flex/.test(display) && flexDirection.startsWith('row'));
}

const holdsRow = (element: HTMLElement): boolean =>
  !isWhole(element) && (isRow(element) || boxes(element).some(holdsRow));
const holdsList = (element: HTMLElement): boolean =>
  !isWhole(element) &&
  ((element.matches('ul, ol, dl') && isRow(element)) || boxes(element).some(holdsList));

function partsIn(element: HTMLElement): HTMLElement[] {
  // A column of a row stays in one piece, unless there is a list in it.
  const opens = isRow(element) ? holdsList : holdsRow;
  return boxes(element).flatMap((child) => (opens(child) ? partsIn(child) : [child]));
}

/**
 * The parts of a block that rise one after the other: what stands in its innermost box, and wherever two
 * or more stand in a line, each of them. A block whose box holds words of its own is one part.
 */
export function partsOf(block: HTMLElement): HTMLElement[] {
  let box = block;
  let children = boxes(box);
  while (children.length === 1 && !(box !== block && hasWords(box))) {
    box = children[0]!;
    children = boxes(box);
  }
  if (children.length === 0) return box === block ? [] : [box];
  return partsIn(box);
}

/** A page's blocks; on a page drawn without the builder's marks (a story) they are what `<main>` holds. */
function blocksOfPage(): HTMLElement[] {
  const marked = [...document.querySelectorAll<HTMLElement>(`#main ${BLOCK}`)];
  return marked.length > 0
    ? marked
    : [...(document.querySelector('#main')?.children ?? [])].filter(isShown);
}

/** What the window has to reach: a part in a row that is swiped is out of view until then. */
function gateOf(part: HTMLElement, block: HTMLElement): HTMLElement {
  for (let at = part.parentElement; at !== null && at !== block; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowX)) return at;
  }
  return part;
}

/**
 * The blocks of a page come in softly as the visitor reaches them: each part fades in and rises a little,
 * once. Only what is below the window when the block is drawn waits; what is on the screen already is
 * never hidden. A waiting part is held by a paused animation and by nothing in the page itself, so a page
 * without scripts, a page that fails and a printed one show everything.
 */
export function startReveal(): () => void {
  if (
    typeof IntersectionObserver === 'undefined' ||
    typeof Element.prototype.animate !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return () => {};

  const pace =
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(PACE)) || 1;
  const seen = new WeakSet<Element>();
  const waiting = new Map<HTMLElement, Animation[][]>();

  function release(gate: HTMLElement): Animation[][] {
    const held = waiting.get(gate) ?? [];
    waiting.delete(gate);
    atEdge.unobserve(gate);
    return held;
  }

  function play(entered: (gate: HTMLElement) => boolean): void {
    // `waiting` is in the order of the page, which is the order they follow each other in.
    const parts = [...waiting.keys()].filter(entered).flatMap(release);
    parts.forEach((animations, index) => {
      for (const animation of animations) {
        animation.effect?.updateTiming({ delay: Math.min(index, MAX_STEPS) * STEP * pace });
        animation.play();
      }
    });
    if (parts.length === 0) return;
    // Jumped over, by a link down the page for one: it is there when the visitor scrolls back.
    for (const gate of [...waiting.keys()]) {
      if (!gate.isConnected || gate.getBoundingClientRect().bottom < 0) show(gate);
    }
  }
  function show(gate: HTMLElement): void {
    for (const animation of release(gate).flat()) animation.cancel();
  }
  /** Where the keyboard goes is seen at once, however far up the window it is. */
  function showFocused(event: FocusEvent): void {
    for (const gate of [...waiting.keys()]) {
      if (event.target instanceof Node && gate.contains(event.target)) show(gate);
    }
  }
  const atEdge = new IntersectionObserver(
    (entries) => {
      const reached = new Set(entries.filter((at) => at.isIntersecting).map((at) => at.target));
      if (reached.size > 0) play((gate) => reached.has(gate));
    },
    { rootMargin: `0px 0px ${-EDGE * pace}% 0px` }
  );
  /** At the very end of a page the last parts can never reach the edge. */
  function atEnd(): void {
    const { scrollHeight } = document.documentElement;
    if (waiting.size > 0 && window.scrollY + window.innerHeight >= scrollHeight - 2)
      play((gate) => gate.getBoundingClientRect().top < window.innerHeight);
  }

  function hold(part: HTMLElement): Animation[] {
    const animations = [
      part.animate([{ opacity: 0 }, {}], {
        ...FADE,
        duration: FADE.duration * pace,
        fill: 'backwards',
      }),
    ];
    // A photo that fills its section stays on the section's edges.
    if (getComputedStyle(part).position !== 'absolute')
      animations.push(
        part.animate([{ translate: `0 ${FROM}` }, {}], {
          ...RISE,
          duration: RISE.duration * pace,
          fill: 'backwards',
        })
      );
    for (const animation of animations) animation.pause();
    return animations;
  }

  function look(): void {
    for (const block of blocksOfPage()) {
      if (seen.has(block) || block.querySelector(BLOCK) !== null || boxes(block).length === 0)
        continue;
      seen.add(block);
      for (const part of partsOf(block)) {
        const gate = gateOf(part, block);
        if (gate.getBoundingClientRect().top < window.innerHeight) continue;
        // A row that is swiped scrolls up and down too while its cards stand lower than they will, and the
        // wheel then moves the row and not the page.
        if (gate !== part && gate.scrollHeight <= gate.clientHeight)
          gate.style.overflowY = 'hidden';
        const held = waiting.get(gate) ?? [];
        held.push(hold(part));
        waiting.set(gate, held);
        atEdge.observe(gate);
      }
    }
  }

  let frame = 0;
  const pages = new MutationObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      look();
      atEnd();
    });
  });
  const showAll = (): void => {
    for (const gate of [...waiting.keys()]) show(gate);
  };
  look();
  atEnd();
  pages.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('beforeprint', showAll);
  window.addEventListener('scroll', atEnd, { passive: true });
  window.addEventListener('resize', atEnd);
  document.addEventListener('focusin', showFocused);

  return () => {
    cancelAnimationFrame(frame);
    pages.disconnect();
    window.removeEventListener('beforeprint', showAll);
    window.removeEventListener('scroll', atEnd);
    window.removeEventListener('resize', atEnd);
    document.removeEventListener('focusin', showFocused);
    showAll();
    atEdge.disconnect();
  };
}
