import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import { headerBoxes } from './support/headerLayer';

/** Where the header is and what it covers is the stylesheet's doing, so this needs a browser. */
describe('the header on a page that is scrolled', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-sticky-header',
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

  async function open(width: number, height: number): Promise<void> {
    page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/stickyHeader.html`);
    await page.locator('#link-0').waitFor();
    await page.mouse.move(width / 2, height - 20);
  }
  /** Two frames: the scroll event, and what the header makes of it. */
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null))))
    );
  async function wheel(by: number): Promise<void> {
    const from = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, by);
    await page.waitForFunction((y) => Math.abs(scrollY - y) >= 1, from);
    await page.waitForTimeout(100);
    await settle();
  }
  const bar = async () => (await page.locator('header').first().boundingBox())!;
  const inPage = (id: string) =>
    page.evaluate((at) => document.getElementById(at)!.getBoundingClientRect().top + scrollY, id);

  it('goes on the way down and comes back on the way up, on a phone', async () => {
    await open(390, 844);
    const whole = await bar();
    const place = await inPage('link-0');
    await wheel(900);
    const down = await bar();
    expect(down.y + down.height).toBeLessThanOrEqual(0);
    await wheel(-60);
    const up = await bar();
    expect(up.y).toBe(0);
    expect(up.height).toBeLessThanOrEqual(whole.height + 1);
    expect(up.height).toBeLessThanOrEqual(844 / 5);
    expect(await inPage('link-0')).toBeCloseTo(place, 0);
    await page.evaluate(() => scrollTo(0, 0));
    await settle();
    expect(await bar()).toEqual(whole);
    expect(await inPage('link-0')).toBeCloseTo(place, 0);
  });

  it.each([1280, 900, 390])('moves nothing that stays in it, %i wide', async (width) => {
    await open(width, 844);
    const whole = await headerBoxes(page);
    await wheel(900);
    await wheel(-60);
    const small = await headerBoxes(page);
    const stays = Object.keys(whole).filter((name) => name in small);
    expect(stays.length).toBeGreaterThanOrEqual(2);
    for (const name of stays) expect(small[name], name).toBe(whole[name]);
  });

  /** Walks the links up the page by keyboard: each one has to stand below the header. */
  async function walkUp(): Promise<void> {
    await page.locator('#link-60').focus();
    await settle();
    for (let at = 59; at >= 20; at -= 1) {
      await page.keyboard.press('Shift+Tab');
      await settle();
      const link = (await page.locator(`#link-${at}`).boundingBox())!;
      const { y, height } = await bar();
      expect(await page.evaluate(() => document.activeElement?.id)).toBe(`link-${at}`);
      expect(link.y, `link ${at}`).toBeGreaterThanOrEqual(y + height);
    }
  }

  it.each([
    [1280, 800],
    [390, 844],
  ])('never covers a focused link, at %i', async (width, height) => {
    await open(width, height);
    await walkUp();
  });

  it('covers no focused link and no linked-to part after a page change without a reload', async () => {
    await open(390, 844);
    const before = await page.locator('header').first().elementHandle();
    await page.evaluate(() => dispatchEvent(new Event('next-page')));
    await page.waitForFunction((old) => !old!.isConnected, before);
    await settle();
    await page.evaluate(() => (location.hash = '#link-50'));
    await page.waitForFunction(() => scrollY > 0);
    await settle();
    const target = (await page.locator('#link-50').boundingBox())!;
    expect(target.y).toBeGreaterThanOrEqual((await bar()).height);
    await walkUp();
  });
});
