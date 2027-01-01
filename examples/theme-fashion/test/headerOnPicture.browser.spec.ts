import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';

/** The merchant picks the photo, so the worst one is measured: white all over, in the pixels drawn. */
describe('the header on a white photo', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-header-on-picture',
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

  async function open(width: number, text = 100, query = ''): Promise<void> {
    page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = `${size}%`;
      });
    }, text);
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/headerOnPicture.html${query}`);
    await page.locator('header[data-pinned]').waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll<HTMLImageElement>('#main img')].map((image) => image.decode())
      );
    });
  }

  /** The lowest contrast of every word and icon of the header with the pixels right behind it. */
  async function contrasts(): Promise<Record<string, number>> {
    const parts = await page.evaluate(() => {
      const found: { name: string; colour: string; box: number[] }[] = [];
      for (const control of document.querySelectorAll('header a, header button')) {
        if (!control.checkVisibility()) continue;
        const name = control.getAttribute('aria-label') ?? control.textContent!.trim();
        const range = document.createRange();
        range.selectNodeContents(control);
        const icon = control.querySelector('svg');
        const drawn = icon ? [icon.getBoundingClientRect()] : [...range.getClientRects()];
        for (const { x, y, width, height } of drawn) {
          if (width < 2 || height < 2) continue;
          found.push({ name, colour: getComputedStyle(control).color, box: [x, y, width, height] });
        }
      }
      return found;
    });
    await page.addStyleTag({
      content: 'header * { color: transparent !important } header svg { visibility: hidden }',
    });
    const shot = (await page.screenshot()).toString('base64');
    return page.evaluate(
      async ({ parts, shot }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${shot}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        const light = (pixel: ArrayLike<number>): number => {
          const [r, g, b] = [0, 1, 2].map((at) => {
            const part = pixel[at]! / 255;
            return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const lowest: Record<string, number> = {};
        for (const { name, colour, box } of parts) {
          canvas.fillStyle = colour;
          canvas.fillRect(0, 0, 1, 1);
          const word = light(canvas.getImageData(0, 0, 1, 1).data);
          canvas.drawImage(image, 0, 0);
          const [x, y, width, height] = box.map(Math.round) as [number, number, number, number];
          const { data } = canvas.getImageData(x, y, width, height);
          for (let at = 0; at < data.length; at += 4) {
            const ground = light(data.subarray(at, at + 3));
            const ratio = (Math.max(word, ground) + 0.05) / (Math.min(word, ground) + 0.05);
            lowest[name] = Math.min(lowest[name] ?? Infinity, ratio);
          }
        }
        return lowest;
      },
      { parts, shot }
    );
  }

  it.each([
    [390, 100],
    [768, 100],
    [1280, 100],
    [390, 200],
    [1280, 200],
  ])('every word and icon reaches 4.5:1, at %i and %i%% text', async (width, text) => {
    await open(width, text);
    const found = await contrasts();
    expect(await page.locator('#main img').count()).toBe(1);
    expect(Object.keys(found).length).toBeGreaterThanOrEqual(4);
    for (const [name, ratio] of Object.entries(found))
      expect(ratio, name).toBeGreaterThanOrEqual(4.5);
  });

  it('has the shade only over a picture, and not as the small bar', async () => {
    const shade = () =>
      page.evaluate(() => getComputedStyle(document.querySelector('header')!, '::before').content);
    await open(1280, 100, '?plain');
    expect(await shade()).toBe('none');
    await page.close();
    await open(1280);
    expect(await shade()).not.toBe('none');
    await page.evaluate(() => scrollTo(0, 400));
    await page.locator('header[data-compact]').waitFor();
    expect(await shade()).toBe('none');
  });
});
