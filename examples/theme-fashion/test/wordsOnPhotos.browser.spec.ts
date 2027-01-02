import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import { lowestContrast } from './support/contrast';
import { coloursWhileScrolling, floatingBar, headerBoxes } from './support/headerLayer';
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

  it.each([
    [390, 100],
    [820, 100],
    [1280, 100],
    [390, 200],
    [1280, 200],
    [3440, 100],
  ])('of the header are read in the calm look too, %i wide and text at %i', async (width, text) => {
    await open(width, text, 'look=calm');
    await reaches(4.5, 'header a, header button', 4);
  });

  it.each([
    ['bold', 1280, 800, 1],
    ['bold', 390, 844, 1],
    ['bold', 844, 390, 1],
    ['bold', 3440, 1440, 1],
    ['calm', 1280, 800, 0.75],
    ['calm', 390, 844, 0.5],
    ['calm', 3440, 1440, 0.75],
  ])('opens with a photo from edge to edge, %s at %i x %i', async (look, width, height, share) => {
    await open(width, 100, `look=${look}`);
    await page.setViewportSize({ width, height });
    const photo = await page.locator('.hero-photo').locator('visible=true').boundingBox();
    expect(photo).toEqual({ x: 0, y: 0, width, height: height * share });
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

  /** The small bar, which a phone shows on the way up. */
  async function toBar(): Promise<void> {
    await page.evaluate(() => scrollTo(0, 800));
    await page.locator('header[data-compact]').waitFor();
    await page.evaluate(() => scrollTo(0, 600));
    await page.waitForFunction(
      () => document.querySelector('header')!.getBoundingClientRect().y === 0
    );
  }

  it.each([
    ['bold', 1280, 24],
    ['bold', 820, 24],
    ['bold', 390, 16],
    ['calm', 1280, 24],
    ['calm', 820, 24],
    ['calm', 390, 16],
  ])('fades a bar in under words that stay, %s at %i', async (look, width, room) => {
    await open(width, 100, `look=${look}`, 4);
    const whole = await headerBoxes(page);
    const away = await floatingBar(page);
    await toBar();
    expect(await headerBoxes(page)).toEqual(whole);
    const bar = await floatingBar(page);
    expect([away.opacity, bar.opacity]).toEqual([0, 1]);
    expect(bar.box).toBe(away.box);
    const ink = await headerInk(page, '.shop-name');
    expect(Math.abs(ink.left - room)).toBeLessThanOrEqual(2);
    expect(Math.abs(ink.right - room)).toBeLessThanOrEqual(2);
    expect(Math.abs(ink.off)).toBeLessThanOrEqual(1);
  });

  it.each(['bold', 'calm'])('reads on the bar over black and over white, %s', async (look) => {
    await open(1280, 100, `look=${look}`);
    await toBar();
    expect((await floatingBar(page)).contrast).toBeGreaterThanOrEqual(4.5);
  });

  /** A merchant's yellow button with dark words on it says nothing of the words on a photo. */
  const LIGHT = { primary: '#ffd400', 'primary-contrast': '#111111' };
  const ask = (values: Record<string, unknown>): string =>
    Object.entries(values)
      .map(([name, value]) => `${name}=${encodeURIComponent(JSON.stringify(value))}`)
      .join('&');
  const LOGOS = {
    brandLogo: { url: '/images/dark.svg' },
    brandLogoLight: { url: '/images/light.svg' },
  };

  it.each(['bold', 'calm'])('are read whatever colours the shop has, %s', async (look) => {
    await open(1280, 100, `look=${look}&${ask({ colours: LIGHT })}`);
    await reaches(4.5, 'header a, header button', 4);
    if (look === 'bold') await reaches(3, '.hero-words h1, .photo-word, .shop-words h2', 4);
  });

  it('of the header are read on a light panel, where the opening has no photo yet', async () => {
    const colours = { accent: '#ffd9e0', 'accent-contrast': '#111111' };
    await open(1280, 100, `bare&${ask({ colours })}`);
    await reaches(4.5, 'header a, header button', 4);
  });

  it.each([1280, 390])('has both logos in the middle, %i wide', async (width) => {
    await open(width, 100, ask({ header: LOGOS }));
    const places = await page
      .locator('header .on-page img, header .on-picture img')
      .evaluateAll((all) =>
        all.map((one) => {
          const { left, right, top, bottom } = one.getBoundingClientRect();
          return [(left + right) / 2, (top + bottom) / 2];
        })
      );
    expect(places).toHaveLength(2);
    expect(places[0]).toEqual(places[1]);
    if (width === 1280) expect(places[0]![0]).toBeCloseTo(width / 2, 0);
  });

  it.each([1280, 390])('fills the window with the header above it, %i wide', async (width) => {
    await open(width, 100, ask({ header: { overPicture: false } }));
    const hero = (await page.locator('.hero').boundingBox())!;
    expect(hero.y).toBeGreaterThan(40);
    expect(hero.y + hero.height).toBeCloseTo(844, 0);
    await reaches(4.5, 'header a, header button', 4);
  });

  it('changes every colour at the same time, both ways', async () => {
    await open(1280);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const to of [300, 0]) {
      const frames = await coloursWhileScrolling(page, to);
      expect(new Set(frames.flat()).size).toBeGreaterThan(2);
      for (const colours of frames) expect(colours.length).toBeLessThanOrEqual(1);
    }
  });
});
