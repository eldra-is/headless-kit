import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

/** `app/utils/reveal.ts` holds what is under the window back, so nothing may stay held. */
describe('what rises into view', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-reveal-page',
      logLevel: 'error',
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

  async function open(reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
    page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion });
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/revealPage.html`);
    await page.locator('html[data-started]').waitFor({ state: 'attached' });
  }
  /** The names of the parts that are held back and out of sight. */
  const held = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('a')]
        .filter((link) => {
          for (let at: Element | null = link; at !== null; at = at.parentElement)
            if (getComputedStyle(at).opacity === '0') return true;
          return false;
        })
        .map((link) => link.textContent)
    );

  it('is there once the visitor has come by, and is not hidden where it was on the screen', async () => {
    await open();
    expect(await held()).toEqual(['Fourth', 'Fifth', 'Sixth']);
    await page.evaluate(() => scrollTo(0, 560));
    await expect.poll(held).toEqual(['Sixth']);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect.poll(held).toEqual([]);
  });

  it('is there as soon as the keyboard is on it', async () => {
    await open();
    await page.evaluate(() => scrollTo(0, 60));
    await page.evaluate(() =>
      [...document.querySelectorAll('a')].at(3)!.focus({ preventScroll: true })
    );
    expect(await held()).toEqual(['Fifth', 'Sixth']);
  });

  it('is there when the window grows to hold the whole page', async () => {
    await open();
    await page.setViewportSize({ width: 1000, height: 1900 });
    await expect.poll(held).toEqual([]);
  });

  it('is there on paper, and from the start for who wants less motion', async () => {
    await open();
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    expect(await held()).toEqual([]);
    await page.close();
    await open('reduce');
    expect(await held()).toEqual([]);
  });
});
