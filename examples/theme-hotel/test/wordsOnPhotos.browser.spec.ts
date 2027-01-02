import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import { lowestContrast } from './support/contrast';
import { floatingBar, headerBoxes } from './support/headerLayer';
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
    await reaches(4.5, 'header a, header button', 2);
    await reaches(3, '.opening-words h1', 1);
    await reaches(4.5, '.opening-words p', 1);
  });

  it.each([
    [1920, 950],
    [1280, 640],
    [1024, 1200],
    [844, 390],
  ])('shows the rooms on one screen, %i x %i, and their heading is read', async (width, height) => {
    await open(width, 100, 'look=bold&rooms');
    await page.setViewportSize({ width, height });
    const rooms = page.locator('.rooms-part');
    expect((await rooms.boundingBox())!.height).toBeCloseTo(height, 0);
    await rooms.evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY));
    await reaches(3, '.rooms-head h2', 1);
    await reaches(4.5, '.rooms-head a', 1);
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
    await reaches(4.5, 'header a, header button', 2);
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
    const photo = await page.locator('.opening-photo').locator('visible=true').boundingBox();
    expect(photo).toEqual({ x: 0, y: 0, width, height: height * share });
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
    ['bold', 1280, 16],
    ['bold', 820, 16],
    ['bold', 390, 16],
    ['calm', 1280, 16],
    ['calm', 820, 16],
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
    const ink = await headerInk(page);
    expect(Math.abs(ink.left - room)).toBeLessThanOrEqual(2);
    // The button ends the bar nearer its edge than the words at the other end.
    expect(Math.abs(ink.right - (width === 1280 ? 10 : room))).toBeLessThanOrEqual(2);
  });

  it.each(['bold', 'calm'])('reads on the bar over black and over white, %s', async (look) => {
    await open(1280, 100, `look=${look}`);
    await toBar();
    expect((await floatingBar(page)).contrast).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['bold', 1280],
    ['calm', 1280],
    ['bold', 390],
    ['calm', 390],
  ])('has a bar as round as its button and the room around it, %s at %i', async (look, width) => {
    await open(width, 100, `look=${look}`);
    await toBar();
    const { radius, box } = await floatingBar(page);
    const button = await page.evaluate(() => {
      const element = document.querySelector('.header-button')!;
      const { y, right, height } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { y, right, height, radius: parseFloat(style.borderTopLeftRadius) };
    });
    const gap = await page.evaluate(() => {
      const probe = document.querySelector('header')!.appendChild(document.createElement('i'));
      probe.style.cssText = 'position: absolute; width: var(--button-gap)';
      const { width: wide } = probe.getBoundingClientRect();
      probe.remove();
      return wide;
    });
    if (width === 1280) {
      const [top, left, wide, high] = box.split(' ').map(parseFloat);
      expect(button.y - top!).toBeCloseTo(gap, 0);
      expect(top! + high! - button.y - button.height).toBeCloseTo(gap, 0);
      expect(left! + wide! - button.right).toBeCloseTo(gap, 0);
      expect(radius).toBe(button.radius + gap);
    }
    expect(radius).toBe(22);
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

  it.each(['bold', 'calm'])('are read whatever colours the hotel has, %s', async (look) => {
    await open(1280, 100, `look=${look}&${ask({ colours: LIGHT })}`);
    await reaches(4.5, 'header nav a, header .site-name', 2);
  });

  it.each(['bold', 'calm'])('of the header are read without a photo, %s', async (look) => {
    await open(1280, 100, `look=${look}&plain`);
    await reaches(4.5, 'header a, header button', 2);
  });

  it.each([LOGOS, { brandLogo: LOGOS.brandLogo }])(
    'has the light logo, or the name, on the photo',
    async (header) => {
      await open(1280, 100, ask({ header }));
      const shown = () =>
        page
          .locator('header :is(.on-page, .on-picture)')
          .evaluateAll((all) =>
            all.map(
              (one) => Number(getComputedStyle(one).opacity) * (one as HTMLElement).offsetWidth > 0
            )
          );
      expect(await shown()).toEqual([false, true]);
      await toBar();
      expect(await shown()).toEqual([true, false]);
    }
  );

  it.each([1280, 390])('fills the window with the header above it, %i wide', async (width) => {
    await open(width, 100, `look=bold&${ask({ header: { overPicture: false } })}`);
    const opening = (await page.locator('#main > *').first().boundingBox())!;
    expect(opening.y).toBeGreaterThan(40);
    expect(opening.y + opening.height).toBeCloseTo(844, 0);
  });

  it.each([
    ['look=calm', 1280, false],
    ['look=calm&button=/herbergi', 1280, true],
    ['look=calm', 390, true],
    ['look=bold', 1280, true],
  ])(
    'shows the button of the opening unless the header has it, %s at %i',
    async (q, width, shown) => {
      await open(width, 100, q);
      expect(await page.locator('.opening-words .button-fits').isVisible()).toBe(shown);
    }
  );
});
