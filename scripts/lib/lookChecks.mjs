import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { openStorybook } from './storybook.mjs';
import { lookIds } from './templates.mjs';

// What a look can break that no test of the markup sees: contrast, and a page that does not fit. Every
// story of a theme's Storybook, its pages and its blocks in every option, is drawn in every look.

const AT_ONCE = 4;
const NARROW = { width: 320, height: 640 };
const WIDE = { width: 1280, height: 900 };

/**
 * What is wrong with a theme's looks, one line each, and as `notes` the texts whose contrast nothing can
 * measure, over a picture or a gradient. A theme without looks has nothing to check.
 */
export async function checkLooks(themeDir, { log = () => {} } = {}) {
  const looks = lookIds(themeDir);
  if (looks.length === 0) return { looks, stories: 0, wrong: [], notes: [] };
  const index = JSON.parse(
    readFileSync(join(themeDir, 'storybook-static', 'index.json'), 'utf8')
  ).entries;
  const stories = Object.values(index)
    .filter(({ type }) => type === 'story')
    .map(({ id }) => id);
  if (stories.length === 0) throw new Error(`the Storybook of ${themeDir} has no stories`);
  const own = createRequire(join(themeDir, 'package.json'));
  const axe = readFileSync(createRequire(own.resolve('vitest-axe')).resolve('axe-core'), 'utf8');
  const storybook = await openStorybook(themeDir);
  const wrong = [];
  const notes = new Map();
  const queue = looks.flatMap((look) => stories.map((id) => ({ look, id })));
  const worker = async () => {
    const context = await storybook.browser.newContext({ reducedMotion: 'reduce' });
    await context.addInitScript(drawnByTheStory);
    const page = await context.newPage();
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const { look, id } = next;
      const { problems, unsure } = await findingsOf(storybook, page, axe, next);
      for (const text of unsure) {
        const note = `${look}: ${text}`;
        notes.set(note, [...(notes.get(note) ?? []), id]);
      }
      for (const problem of problems) {
        wrong.push(`${id} in ${look}: ${problem}`);
        log(wrong.at(-1));
      }
    }
    await context.close();
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  } finally {
    await storybook.close();
  }
  return {
    looks,
    stories: stories.length,
    wrong: wrong.sort(),
    notes: [...notes].map(([note, ids]) => `${note}, in ${inStories(ids.sort())}`).sort(),
  };
}

const inStories = ([first, ...more]) =>
  more.length === 0 ? first : `${first} and ${more.length} more`;

async function findingsOf(storybook, page, axe, { look, id }) {
  await page.setViewportSize(WIDE);
  await storybook.show(page, id, look);
  await page.evaluate(axe);
  const { problems, unsure } = await page.evaluate(axeFindings);
  const cut = await page.evaluate(cutTexts);
  problems.push(...cut.map((text) => `cuts “${text}”`));
  // WCAG 1.4.4: text at 200%.
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await page.evaluate(nextFrame);
  problems.push(...(await page.evaluate(tooWide)).map((what) => `200% text: ${what}`));
  for (const text of await page.evaluate(cutTexts)) {
    if (!cut.includes(text)) problems.push(`200% text cuts “${text}”`);
  }
  // WCAG 1.4.10: a page that is 320 px wide.
  await page.setViewportSize(NARROW);
  await storybook.show(page, id, look);
  problems.push(...(await page.evaluate(tooWide)).map((what) => `320 px: ${what}`));
  for (const text of await page.evaluate(cutTexts)) {
    if (!cut.includes(text)) problems.push(`320 px cuts “${text}”`);
  }
  return { problems, unsure };
}

// Each of these runs in the page.

/** A story's own element, and what its components moved out to the page: a menu, a dialog. */
function drawnByTheStory() {
  globalThis.storyRoots = () =>
    [...document.body.children].filter(
      (element) =>
        element.id === 'storybook-root' ||
        !element.matches('script, style, link, template, #storybook-docs, [class*="sb-"]')
    );
}

const nextFrame = () =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(undefined))));

async function axeFindings() {
  const WHY = {
    bgImage: 'over a picture',
    bgGradient: 'over a gradient',
    imgNode: 'over a picture',
    bgOverlap: 'over or under another element',
    elmPartiallyObscured: 'partly out of sight',
  };
  const { violations, incomplete } = await globalThis.axe.run(
    { include: globalThis.storyRoots() },
    {
      // A block alone is in no landmark.
      rules: { region: { enabled: false } },
    }
  );
  return {
    problems: violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target, failureSummary }) => {
        const why = failureSummary.split('\n')[1]?.trim() ?? '';
        return `axe ${id} at ${target.join(' ')} (${why})`;
      })
    ),
    unsure: [
      ...new Set(
        incomplete
          .filter(({ id }) => id === 'color-contrast')
          .flatMap(({ nodes }) => nodes)
          .map(({ target, any: [check] }) => {
            const text = document.querySelector(target.at(-1))?.textContent ?? target.join(' ');
            const why = WHY[check?.data?.messageKey] ?? 'on a background it cannot tell';
            return `${why}: “${text.trim().replace(/\s+/g, ' ').slice(0, 60)}”`;
          })
      ),
    ],
  };
}

function tooWide() {
  const page = document.scrollingElement;
  const room = page.clientWidth;
  if (page.scrollWidth <= room + 1) return [];
  const widest = globalThis
    .storyRoots()
    .flatMap((root) => [root, ...root.querySelectorAll('*')])
    .map((element) => ({ element, right: element.getBoundingClientRect().right }))
    .filter(({ right }) => right > room + 1)
    .sort((a, b) => b.right - a.right)[0]?.element;
  const name =
    widest === undefined
      ? ''
      : `, as far as <${widest.tagName.toLowerCase()} class="${widest.getAttribute('class') ?? ''}">`;
  return [`the page scrolls sideways, ${page.scrollWidth} px in ${room}${name}`];
}

/**
 * Texts of which an ancestor hides a part. Hidden on purpose, and so no finding:
 * - an ellipsis or a line clamp whose whole text can be reached (`reachable`), or that says it can be
 *   with `data-full-text`,
 * - letters in a hidden `<svg>`, which are a drawing and whose boxes are larger than their ink,
 * - text for screen readers only, and a panel its own button says is closed,
 * - what a scroller holds outside its box, and a carousel's slide that is off to the side.
 */
function cutTexts() {
  const plain = (text) => text.trim().replace(/\s+/g, ' ');
  const hides = (overflow) => overflow === 'hidden' || overflow === 'clip';
  const scrolls = (overflow) => overflow === 'auto' || overflow === 'scroll';
  const shown = (element) =>
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const closed = (element) =>
    element.id !== '' &&
    document.querySelector(
      `[aria-controls~="${CSS.escape(element.id)}"][aria-expanded="false"]`
    ) !== null;
  // Only such an ancestor holds a `fixed` element, or an `absolute` one while it is `static` itself.
  const holds = ({ transform, translate, scale, rotate, filter, perspective, contain }) =>
    [transform, translate, scale, rotate, filter, perspective].some((value) => value !== 'none') ||
    /paint|layout|strict|content/.test(contain);

  const boxOf = (element) => {
    const { left, top } = element.getBoundingClientRect();
    const x = left + element.clientLeft;
    const y = top + element.clientTop;
    return { left: x, top: y, right: x + element.clientWidth, bottom: y + element.clientHeight };
  };

  /** What hides a part of this rect of a text: the element, and the way it does. */
  const hiddenBy = (from, rect) => {
    const { lineHeight } = getComputedStyle(from);
    // A font's own box is taller than a tight line, and that part has no ink.
    const spare = Math.max(0, (rect.height - (parseFloat(lineHeight) || rect.height)) / 2) + 1;
    let { left, right } = rect;
    let top = rect.top + spare;
    let bottom = rect.bottom - spare;
    let out = 'static';
    for (let box = from; box !== null && box !== document.body; box = box.parentElement) {
      const style = getComputedStyle(box);
      const held =
        out === 'fixed'
          ? holds(style)
          : out !== 'absolute' || style.position !== 'static' || holds(style);
      if (!held) continue;
      out = style.position;
      if (style.display === 'inline' || style.display === 'contents') continue;
      const edge = boxOf(box);
      if (hides(style.overflowX) && (left < edge.left - 1 || right > edge.right + 1)) {
        const slide = from.closest('[aria-roledescription="slide"]');
        const beside =
          slide === null || !box.contains(slide) ? null : slide.getBoundingClientRect();
        if (beside !== null && (beside.left < edge.left - 1 || beside.right > edge.right + 1)) {
          return { box, how: 'slide' };
        }
        return { box, how: style.textOverflow === 'ellipsis' ? 'shortened' : 'cut' };
      }
      if (hides(style.overflowY) && (top < edge.top || bottom > edge.bottom)) {
        return { box, how: style.webkitLineClamp === 'none' ? 'cut' : 'shortened' };
      }
      if (scrolls(style.overflowX)) ({ left, right } = edge);
      if (scrolls(style.overflowY)) ({ top, bottom } = edge);
    }
    return null;
  };

  const whole = new Set();
  const found = [];
  const texts = globalThis.storyRoots().flatMap((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  });
  for (const node of texts) {
    const text = plain(node.textContent);
    const from = node.parentElement;
    if (text === '' || !shown(from)) continue;
    if (from.closest('svg[aria-hidden="true"]') !== null) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const hidden = [...range.getClientRects()]
      .filter(({ width, height }) => width > 0 && height > 0)
      .map((rect) => hiddenBy(from, rect))
      .filter((by) => by !== null);
    if (hidden.length === 0) whole.add(text);
    else found.push({ text, from, hidden });
  }

  /** Whether a link leads to another address. One to a place on this page has the text in `whole`. */
  const leadsAway = (link) => {
    const to = new URL(link.href, document.baseURI);
    to.hash = '';
    return /^https?:$/.test(to.protocol) && to.href !== location.href.replace(/#.*$/, '');
  };
  const HEADING = ':is(h1, h2, h3, h4, h5, h6, [role="heading"])';

  /** The whole of a shortened text: behind its link, in its list, its name, unfolded, or elsewhere. */
  const reachable = (text, from, box) => {
    if (whole.has(text) || closed(box)) return true;
    if (from.closest('[role="combobox"], [data-full-text]') !== null) return true;
    const link =
      from.closest('a[href]') ??
      from.closest('article, li')?.querySelector(`${HEADING} a[href], a[href]:has(${HEADING})`);
    if (link != null && leadsAway(link)) return true;
    for (let one = from; one !== null && one !== document.body; one = one.parentElement) {
      const names = [one.getAttribute('title'), one.getAttribute('aria-label')];
      if (names.some((name) => name !== null && plain(name).includes(text))) return true;
    }
    return false;
  };
  const unseen = (box) =>
    (box.offsetWidth <= 1 && box.offsetHeight <= 1) ||
    // `sr-only` on an element with padding, which keeps its size.
    getComputedStyle(box).clipPath === 'inset(50%)' ||
    (box.clientHeight === 0 && closed(box)) ||
    box.closest('[inert]') !== null;

  return found
    .filter(({ text, from, hidden }) =>
      hidden.some(
        ({ box, how }) =>
          !unseen(box) && how !== 'slide' && !(how === 'shortened' && reachable(text, from, box))
      )
    )
    .map(({ text }) => (text.length > 60 ? `${text.slice(0, 60)}…` : text));
}
