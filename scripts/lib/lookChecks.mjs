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

/** What is wrong with a theme's looks, one line each. A theme without looks has nothing to check. */
export async function checkLooks(themeDir, { log = () => {} } = {}) {
  const looks = lookIds(themeDir);
  if (looks.length === 0) return { looks, stories: 0, wrong: [] };
  const index = JSON.parse(
    readFileSync(join(themeDir, 'storybook-static', 'index.json'), 'utf8')
  ).entries;
  const stories = Object.values(index)
    .filter(({ type }) => type === 'story')
    .map(({ id }) => id);
  const own = createRequire(join(themeDir, 'package.json'));
  const axe = readFileSync(createRequire(own.resolve('vitest-axe')).resolve('axe-core'), 'utf8');
  const storybook = await openStorybook(themeDir);
  const wrong = [];
  const queue = looks.flatMap((look) => stories.map((id) => ({ look, id })));
  const worker = async () => {
    const context = await storybook.browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const { look, id } = next;
      for (const problem of await problemsOf(storybook, page, axe, next)) {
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
  return { looks, stories: stories.length, wrong: wrong.sort() };
}

async function problemsOf(storybook, page, axe, { look, id }) {
  const problems = [];
  await page.setViewportSize(WIDE);
  await storybook.show(page, id, look);
  await page.evaluate(axe);
  problems.push(...(await page.evaluate(axeProblems)));
  const cut = new Set(await page.evaluate(cutTexts));
  // WCAG 1.4.4: text at 200%.
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await page.evaluate(nextFrame);
  problems.push(...(await page.evaluate(tooWide)).map((what) => `200% text: ${what}`));
  for (const text of await page.evaluate(cutTexts)) {
    if (!cut.has(text)) problems.push(`200% text cuts “${text}”`);
  }
  // WCAG 1.4.10: a page that is 320 px wide.
  await page.setViewportSize(NARROW);
  await storybook.show(page, id, look);
  problems.push(...(await page.evaluate(tooWide)).map((what) => `320 px: ${what}`));
  return problems;
}

// Each of these runs in the page.

const nextFrame = () =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(undefined))));

async function axeProblems() {
  const { violations } = await globalThis.axe.run('#storybook-root', {
    // A block alone is in no landmark.
    rules: { region: { enabled: false } },
  });
  return violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, failureSummary }) => {
      const why = failureSummary.split('\n')[1]?.trim() ?? '';
      return `axe ${id} at ${target.join(' ')} (${why})`;
    })
  );
}

function tooWide() {
  const page = document.scrollingElement;
  const room = page.clientWidth;
  if (page.scrollWidth <= room + 1) return [];
  const widest = [...document.querySelectorAll('#storybook-root *')]
    .map((element) => ({ element, right: element.getBoundingClientRect().right }))
    .filter(({ right }) => right > room + 1)
    .sort((a, b) => b.right - a.right)[0]?.element;
  const name =
    widest === undefined
      ? ''
      : `, as far as <${widest.tagName.toLowerCase()} class="${widest.getAttribute('class') ?? ''}">`;
  return [`the page scrolls sideways, ${page.scrollWidth} px in ${room}${name}`];
}

/** Texts an element that does not scroll hides a part of. */
function cutTexts() {
  return [...document.querySelectorAll('#storybook-root *')]
    .filter((element) => {
      const text = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== ''
      );
      // One that is 1 px big is for screen readers only.
      if (!text || element.clientWidth <= 1 || element.clientHeight <= 1) return false;
      const { overflowX, overflowY } = getComputedStyle(element);
      const hides = (overflow) => overflow === 'hidden' || overflow === 'clip';
      return (
        (hides(overflowX) && element.scrollWidth > element.clientWidth + 1) ||
        (hides(overflowY) && element.scrollHeight > element.clientHeight + 1)
      );
    })
    .map((element) => element.textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
}
