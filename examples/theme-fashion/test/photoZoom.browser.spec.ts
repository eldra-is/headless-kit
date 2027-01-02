import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';

const PHOTOS = { tile: '.tiles .grows', card: '.grows:has(article)' } as const;
type Photo = keyof typeof PHOTOS;

/** The kit's card has a zoom of its own, which the theme's must replace and not add to. */
describe('a photo under the pointer', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-photo-zoom',
      logLevel: 'error',
      plugins: [config.plugins, tailwindcss()],
      resolve: config.resolve,
      server: { port: 0, host: '127.0.0.1' },
    });
    await server.listen();
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  });
  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  /** How much larger than its place the photo is drawn, in the first frame under the pointer and at rest. */
  async function zoom(look: string, photo: Photo): Promise<{ first: number; rest: number }> {
    await page.mouse.move(0, 0);
    await page.goto(
      `${server.resolvedUrls!.local[0]}test/support/wordsOnPhotos.html?plain&look=${look}`
    );
    const box = page
      .locator(PHOTOS[photo])
      .filter({ has: page.locator('img') })
      .first();
    await box.scrollIntoViewIfNeeded();
    const first = box.evaluate(
      (element) =>
        new Promise<number>((done) => {
          const img = element.querySelector('img')!;
          element.addEventListener(
            'pointerenter',
            () =>
              requestAnimationFrame(() =>
                done(img.getBoundingClientRect().width / img.offsetWidth)
              ),
            { once: true }
          );
        })
    );
    await box.hover({ position: { x: 40, y: 80 } });
    const start = await first;
    const rest = await box.evaluate(async (element) => {
      const img = element.querySelector('img')!;
      await Promise.all(img.getAnimations().map((animation) => animation.finished));
      return img.getBoundingClientRect().width / img.offsetWidth;
    });
    return { first: start, rest };
  }

  it.each(Object.keys(PHOTOS) as Photo[])('grows a %s once and without a jump', async (photo) => {
    const { first, rest } = await zoom('bold', photo);
    expect(first).toBeLessThan(1.01);
    expect(rest).toBeCloseTo(1.025, 3);
  });

  it.each(Object.keys(PHOTOS) as Photo[])(
    'leaves a %s as it is in the calm look',
    async (photo) => {
      const { first, rest } = await zoom('calm', photo);
      expect(first).toBeCloseTo(1, 3);
      expect(rest).toBeCloseTo(1, 3);
    }
  );
});
