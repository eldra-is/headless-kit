import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { createViteServer, type ViteDevServer } from 'vitest/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../vitest.config';
import tokens from '../tokens.json';

type Width = 'narrow' | 'content' | 'wide';
const WIDTHS: Width[] = ['narrow', 'content', 'wide'];
const WINDOWS = { mobile: 390, tablet: 900, normal: 2600 } as const;

/** Every width and gutter a merchant can set in Studio's theme settings moves the blocks of the page. */
describe('the container settings of Studio', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = await createViteServer({
      configFile: false,
      root: fileURLToPath(new URL('..', import.meta.url)),
      cacheDir: 'node_modules/.vite-container-settings',
      logLevel: 'error',
      plugins: [config.plugins, tailwindcss()],
      resolve: config.resolve,
      server: { port: 0, host: '127.0.0.1' },
    });
    await server.listen();
    browser = await chromium.launch();
    page = await browser.newPage();
    await page.goto(`${server.resolvedUrls!.local[0]}test/support/containerSettings.html`);
    await page.locator('#wide').waitFor();
  });
  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  async function set(css: string): Promise<void> {
    await page.evaluate((text) => {
      const style =
        document.querySelector('#settings') ??
        document.head.appendChild(
          Object.assign(document.createElement('style'), { id: 'settings' })
        );
      style.textContent = `:root{${text}}`;
    }, css);
  }
  const measure = (width: Width) =>
    page.evaluate((id) => {
      const element = document.getElementById(id)!;
      const { paddingLeft, paddingRight } = getComputedStyle(element);
      return { wide: element.offsetWidth, left: paddingLeft, right: paddingRight };
    }, width);

  it.each(WIDTHS)('draws %s as the theme says it is', async (width) => {
    await set('');
    const { maxWidth, gutter } = tokens.containers[width];
    for (const [at, size] of Object.entries(WINDOWS) as [keyof typeof WINDOWS, number][]) {
      await page.setViewportSize({ width: size, height: 800 });
      const gap = `${parseFloat(gutter[at]) * 16}px`;
      const wide = Math.min(size, parseFloat(maxWidth) * 16);
      expect(await measure(width), at).toEqual({ wide, left: gap, right: gap });
    }
  });

  it.each(WIDTHS)('follows a new width and new gutters of %s, and of no other', async (width) => {
    await set('');
    const others = WIDTHS.filter((other) => other !== width);
    for (const [at, size] of Object.entries(WINDOWS) as [keyof typeof WINDOWS, number][]) {
      await page.setViewportSize({ width: size, height: 800 });
      await set('');
      const before = await Promise.all(others.map(measure));
      await set(
        `--eldra-container-${width}-max-width:20rem;--eldra-container-${width}-gutter-${at}:7px;`
      );
      expect(await measure(width), at).toEqual({ wide: 320, left: '7px', right: '7px' });
      expect(await Promise.all(others.map(measure)), at).toEqual(before);
    }
  });

  it('fills the window where the wide width has no limit', async () => {
    await page.setViewportSize({ width: 2600, height: 800 });
    await set('--eldra-container-wide-max-width:none;');
    expect((await measure('wide')).wide).toBe(2600);
  });
});
