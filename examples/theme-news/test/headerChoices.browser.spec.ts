import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import { headerBoxes } from './support/headerLayer';

/** Every theme's header block has the fields `scroll` and `barShape`. */
describe('what a shop can choose about its header', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-header-choices',
      logLevel: 'error',
      plugins: [config.plugins, tailwindcss()],
      resolve: config.resolve,
      server: { port: 0, host: '127.0.0.1' },
    });
    await server.listen();
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });
  afterEach(() => page.close());

  async function open(width: number, data: Record<string, string>): Promise<void> {
    page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const query = new URLSearchParams({ data: JSON.stringify(data) });
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/stickyHeader.html?${query}`);
    await page.locator('#link-0').waitFor();
    await page.mouse.move(width / 2, 824);
  }
  async function wheel(by: number): Promise<void> {
    const from = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, by);
    await page.waitForFunction((y) => Math.abs(scrollY - y) >= 1, from);
    await page.waitForTimeout(150);
  }
  const bar = async () => (await page.locator('header').first().boundingBox())!;

  it.each([
    [1280, 'floating'],
    [1280, 'full'],
    [390, 'floating'],
    [390, 'full'],
  ])('at %i a bar that is %s moves nothing that stands in the header', async (width, barShape) => {
    await open(width, { barShape });
    const whole = await headerBoxes(page);
    await wheel(900);
    await wheel(-60);
    expect((await bar()).y).toBe(0);
    const small = await headerBoxes(page);
    const stays = Object.keys(whole).filter((name) => name in small);
    expect(stays.length).toBeGreaterThan(0);
    for (const name of stays) expect(small[name], name).toBe(whole[name]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });

  it('keeps to the page width of the theme settings', async () => {
    await open(1800, {});
    const edge = () =>
      page
        .locator('header :is(a, button)')
        .evaluateAll((all) =>
          Math.min(
            ...all
              .filter((one) => one.checkVisibility() && one.closest('dialog') === null)
              .map((one) => one.getBoundingClientRect().x)
          )
        );
    const before = await edge();
    await page.addStyleTag({
      content:
        ':root { --eldra-container-wide-max-width: 60rem !important; --eldra-container-wide-gutter-normal: 1rem !important; }',
    });
    // Its own letters or frame may hang a little out of the line.
    expect(Math.abs((await edge()) - (900 - 480 + 16))).toBeLessThanOrEqual(6);
    expect(await edge()).not.toBe(before);
  });

  it('stays on a large screen unless told otherwise', async () => {
    await open(1280, {});
    await wheel(900);
    expect((await bar()).y).toBe(0);
  });

  it('goes on the way down and comes back on the way up, on a large screen too', async () => {
    await open(1280, { scroll: 'returns' });
    const whole = await bar();
    await wheel(900);
    const down = await bar();
    expect(down.y + down.height).toBeLessThanOrEqual(0);
    await wheel(-60);
    expect((await bar()).y).toBe(0);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(150);
    expect(await bar()).toEqual(whole);
  });

  it('goes with the page', async () => {
    await open(1280, { scroll: 'page' });
    await wheel(900);
    await wheel(-60);
    const gone = await bar();
    expect(gone.y + gone.height).toBeLessThanOrEqual(0);
  });
});
