/** Starts fast and settles slowly, as the sheets of a phone do. `--eldra-ease-out` of a theme is the same. */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const DURATION = 800;
/** Between two parts that come into view together, and for no more than this many of them. */
const STEP = 80;
const MAX_STEPS = 5;
/** How far up the window the edge is that a part has to pass. */
const EDGE = '0px 0px -10% 0px';

const BLOCK = '[data-eldra-block]';

const isShown = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement && !element.matches('dialog, script, style, template');

const boxes = (element: Element): HTMLElement[] =>
  [...element.children]
    .filter(isShown)
    .flatMap((child) => (getComputedStyle(child).display === 'contents' ? boxes(child) : [child]))
    .filter((child) => child.getClientRects().length > 0);

function isRow(element: HTMLElement, children: HTMLElement[]): boolean {
  const { display, flexDirection } = getComputedStyle(element);
  return (
    children.length > 1 &&
    (/grid/.test(display) ||
      (/flex/.test(display) && flexDirection.startsWith('row')) ||
      element.matches('ul, ol'))
  );
}

/**
 * The parts of a block that rise one after the other: what stands in its innermost box, and of a row or
 * a grid in there each cell. A block whose box holds words of its own is one part.
 */
export function partsOf(block: HTMLElement): HTMLElement[] {
  let box = block;
  let children = boxes(box);
  while (children.length === 1) {
    box = children[0]!;
    children = boxes(box);
  }
  if (children.length === 0) return box === block ? [] : [box];
  if (isRow(box, children)) return children;
  return children.flatMap((child) => {
    const cells = boxes(child);
    return isRow(child, cells) ? cells : [child];
  });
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

  const seen = new WeakSet<Element>();
  const waiting = new Map<HTMLElement, { part: HTMLElement; animation: Animation }[]>();

  function release(gate: HTMLElement): { part: HTMLElement; animation: Animation }[] {
    const held = waiting.get(gate) ?? [];
    waiting.delete(gate);
    atEdge.unobserve(gate);
    whole.unobserve(gate);
    return held;
  }

  function enter(entries: IntersectionObserverEntry[]): void {
    const gates = entries.filter((entry) => entry.isIntersecting);
    if (gates.length === 0) return;
    gates
      .map((entry) => ({ gate: entry.target as HTMLElement, at: entry.boundingClientRect }))
      .sort((a, b) => a.at.top - b.at.top || a.at.left - b.at.left)
      .flatMap(({ gate }) => release(gate))
      .forEach(({ animation }, index) => {
        animation.effect?.updateTiming({ delay: Math.min(index, MAX_STEPS) * STEP });
        animation.play();
      });
    // Jumped over, by a link down the page for one: it is there when the visitor scrolls back.
    for (const gate of [...waiting.keys()]) {
      if (!gate.isConnected || gate.getBoundingClientRect().bottom < 0)
        for (const { animation } of release(gate)) animation.cancel();
    }
  }
  const atEdge = new IntersectionObserver(enter, { rootMargin: EDGE });
  // At the very end of a page the last part may never pass the edge.
  const whole = new IntersectionObserver(enter, { threshold: 1 });

  function hold(part: HTMLElement): Animation {
    const animation = part.animate([{ opacity: 0, translate: '0 2rem' }, {}], {
      duration: DURATION,
      easing: EASE,
      fill: 'backwards',
    });
    animation.pause();
    return animation;
  }

  function look(): void {
    for (const block of blocksOfPage()) {
      if (seen.has(block) || block.querySelector(BLOCK) !== null || boxes(block).length === 0)
        continue;
      seen.add(block);
      for (const part of partsOf(block)) {
        const gate = gateOf(part, block);
        if (gate.getBoundingClientRect().top < window.innerHeight) continue;
        const held = waiting.get(gate) ?? [];
        held.push({ part, animation: hold(part) });
        waiting.set(gate, held);
        atEdge.observe(gate);
        whole.observe(gate);
      }
    }
  }

  let frame = 0;
  const pages = new MutationObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  });
  const showAll = (): void => {
    for (const gate of [...waiting.keys()])
      for (const { animation } of release(gate)) animation.cancel();
  };
  look();
  pages.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('beforeprint', showAll);

  return () => {
    cancelAnimationFrame(frame);
    pages.disconnect();
    window.removeEventListener('beforeprint', showAll);
    showAll();
    atEdge.disconnect();
    whole.disconnect();
  };
}
