import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import { lowestContrast } from './support/contrast';
import { headerInk } from './support/ink';

const WHITE = fileURLToPath(new URL('./support/white.svg', import.meta.url));

/** The merchant picks the photos, so the worst one is measured: white all over, in the pixels drawn. */
describe('the header and the words on a white photo', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-words-on-photos',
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

  async function open(width: number, text = 100, query = '', scale = 1): Promise<void> {
    page = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: 'reduce',
      deviceScaleFactor: scale,
    });
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = `${size}%`;
      });
    }, text);
    await page.route('**/images/**', (route) =>
      route.fulfill({ path: WHITE, contentType: 'image/svg+xml' })
    );
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/wordsOnPhotos.html?${query}`);
    await page.locator('header[data-pinned]').waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      const photos = [...document.querySelectorAll<HTMLImageElement>('#main img')];
      for (const photo of photos) photo.loading = 'eager';
      await Promise.all(photos.map((photo) => photo.decode()));
    });
  }
  async function reaches(least: number, selector: string, words: number): Promise<void> {
    const found = Object.entries(await lowestContrast(page, selector));
    expect(found.length, selector).toBeGreaterThanOrEqual(words);
    for (const [name, ratio] of found) expect(ratio, name).toBeGreaterThanOrEqual(least);
  }

  it.each([
    [390, 100],
    [768, 100],
    [1280, 100],
    [390, 200],
    [1280, 200],
  ])('are read, %i wide and text at %i', async (width, text) => {
    await open(width, text);
    await reaches(4.5, 'header a, header button', 4);
    await reaches(4.5, '.shop-words p', 1);
    await reaches(3, '.hero-words h1, .photo-word, .shop-words h2', 4);
  });

  it('are read in the open menu', async () => {
    await open(1280);
    await page.locator('header button').first().click();
    await page.locator('dialog .photo-word').first().waitFor();
    await page.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll<HTMLImageElement>('dialog[open] img')].map((i) => i.decode())
      )
    );
    await reaches(3, 'dialog[open] .photo-word', 2);
  });

  it('shades the header only over a photo, and not as the small bar', async () => {
    const shade = () =>
      page.evaluate(() => getComputedStyle(document.querySelector('header')!, '::before').content);
    await open(1280, 100, 'plain');
    expect(await shade()).toBe('none');
    await page.close();
    await open(1280);
    expect(await shade()).not.toBe('none');
    await page.evaluate(() => scrollTo(0, 400));
    await page.locator('header[data-compact]').waitFor();
    expect(await shade()).toBe('none');
  });

  it.each([
    ['bold', 1280, 24],
    ['bold', 820, 24],
    ['bold', 390, 16],
    ['calm', 1280, 24],
    ['calm', 820, 24],
    ['calm', 390, 16],
  ])('leaves the same room at both ends of the small bar, %s at %i', async (look, width, room) => {
    await open(width, 100, `look=${look}`, 4);
    const top = await headerInk(page, '.shop-name');
    expect(Math.abs(top.left - top.right)).toBeLessThanOrEqual(1);
    await page.evaluate(() => scrollTo(0, 800));
    await page.locator('header[data-compact]').waitFor();
    // A phone shows the bar on the way up.
    await page.evaluate(() => scrollTo(0, 600));
    await page.waitForFunction(
      () => document.querySelector('header')!.getBoundingClientRect().y === 0
    );
    const bar = await headerInk(page, '.shop-name');
    expect(Math.abs(bar.left - room)).toBeLessThanOrEqual(1);
    expect(Math.abs(bar.right - room)).toBeLessThanOrEqual(1);
    expect(Math.abs(top.off)).toBeLessThanOrEqual(1);
    expect(Math.abs(bar.off)).toBeLessThanOrEqual(1);
  });
});
