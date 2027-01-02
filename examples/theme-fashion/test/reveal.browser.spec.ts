import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe('a row whose cards are still on their way up', () => {
  let server: ViteDevServer;
  let browser: Browser;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-reveal',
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

  it('leaves the wheel to the page, and is still swiped', async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/revealRow.html`);
    await page.locator('html[data-started]').waitFor({ state: 'attached' });
    await page.mouse.move(500, 400);
    const row = page.locator('ul');
    const moving = () => row.evaluate((element) => element.scrollHeight > element.clientHeight + 1);
    expect(await moving()).toBe(true);
    await page.evaluate(() => scrollTo(0, 700));
    await page.waitForFunction(
      () => document.querySelector('li')!.getAnimations()[0]?.playState === 'running'
    );
    await page.mouse.wheel(0, 60);
    await page.waitForFunction(() => scrollY >= 755, undefined, { timeout: 2000 });
    expect(await row.evaluate((element) => element.scrollTop)).toBe(0);
    await page.mouse.wheel(80, 0);
    await page.waitForFunction(() => document.querySelector('ul')!.scrollLeft >= 75, undefined, {
      timeout: 2000,
    });
    await page.close();
  });
});
