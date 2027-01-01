// @vitest-environment node
import { chromium, type Browser } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compileKitCss } from '../test/kitCss';

/** Top padding of every section of a page whose layout draws each block in a box of its own. */
let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(() => browser?.close());

const SECTION = 'eldra:pt-[var(--eldra-section-md)]';
const block = (ground: string, attrs = ''): string =>
  `<div data-eldra-block="x" ${attrs}><section data-section-bg="${ground}" class="${SECTION}">x</section></div>`;
const EMPTY = '<div data-eldra-block="x"><!----></div>';

async function paddings(blocks: string[], container = 'data-eldra-stacked'): Promise<boolean[]> {
  const css = await compileKitCss([SECTION]);
  const page = await browser.newPage();
  await page.setContent(
    `<style>${css}</style><div data-eldra-layout-container="flex" ${container}>${blocks.join('')}</div>`
  );
  const kept = await page.$$eval('section', (sections) =>
    sections.map((section) => parseFloat(getComputedStyle(section).paddingTop) > 0)
  );
  await page.close();
  return kept;
}

describe('the gap between two sections on a site', () => {
  it('is shared by two blocks on the same ground, and kept where the ground changes', async () => {
    expect(
      await paddings([block('none'), block('none'), block('surface'), block('surface')])
    ).toEqual([true, false, true, false]);
  });

  it('passes over a block with nothing to show', async () => {
    expect(await paddings([block('none'), EMPTY, EMPTY, block('none')])).toEqual([true, false]);
    expect(await paddings([block('none'), EMPTY, block('surface')])).toEqual([true, true]);
  });

  it('is kept after a block that some widths hide, and between blocks side by side', async () => {
    expect(await paddings([block('none', 'data-eldra-hidden="mobile"'), block('none')])).toEqual([
      true,
      true,
    ]);
    expect(await paddings([block('none'), block('none')], '')).toEqual([true, true]);
  });
});
