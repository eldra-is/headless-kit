import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import config from '../vitest.config';

/** Which rooms' links can be reached is the stylesheet's doing, so this needs the theme's own in a browser. */
describe('the rooms on the front page, by keyboard', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-rooms',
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
  beforeEach(async () => {
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/rooms.html`);
    await page.getByRole('button', { name: 'Suite' }).waitFor();
  });

  const focused = () =>
    page.evaluate(() => document.activeElement?.textContent?.replace(/\\s+/g, ' ').trim());

  it.each(['Small', 'Large', 'Suite'])(
    'Tab goes from %s, once picked, to its link',
    async (name) => {
      const button = page.getByRole('button', { name });
      await button.focus();
      await page.keyboard.press('Enter');
      expect(await button.getAttribute('aria-pressed')).toBe('true');
      expect(await focused()).toBe(name);
      await page.keyboard.press('Tab');
      expect(await focused()).toBe(`See the room: ${name}`);
    }
  );

  it('passes every room once, and the shown one’s link right after it', async () => {
    const order: Array<string | undefined> = [];
    for (let at = 0; at < 4; at += 1) {
      await page.keyboard.press('Tab');
      order.push(await focused());
    }
    expect(order).toEqual(['Small', 'Large', 'See the room: Large', 'Suite']);
  });

  it('draws the link in the wall beside the picture', async () => {
    const box = (selector: string) => page.locator(selector).filter({ visible: true }).first();
    const wall = (await box('[data-section="primary"]').boundingBox())!;
    const link = (await box('a:has-text("See the room")').boundingBox())!;
    const first = (await box('button').boundingBox())!;
    expect(link.x).toBeGreaterThan(wall.x);
    expect(link.y + link.height).toBeLessThan(wall.y + wall.height);
    expect(wall.y + wall.height).toBeLessThan(first.y);
  });
});
