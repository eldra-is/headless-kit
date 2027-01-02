import { createRequire } from 'node:module';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

/** A theme's built Storybook behind a local address, and a browser of the theme's own Playwright. */
export async function openStorybook(themeDir) {
  const storybook = join(themeDir, 'storybook-static');
  if (!existsSync(storybook))
    throw new Error('no Storybook is built: run the theme’s previews first');
  const { chromium } = createRequire(join(themeDir, 'package.json'))('@playwright/test');
  const server = createServer((request, response) => {
    const path = normalize(new URL(request.url, 'http://localhost').pathname);
    const found = join(storybook, path);
    if (!existsSync(found)) return void response.writeHead(404).end();
    response.writeHead(200, {
      'content-type': TYPES[extname(found)] ?? 'application/octet-stream',
    });
    createReadStream(found).pipe(response);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  const browser = await chromium.launch();
  return {
    browser,
    /** Opens one story, in a look of the theme's or as it is, and waits until it is drawn. */
    async show(page, id, look = null) {
      const globals = look === null ? '' : `&globals=look:${look}`;
      await page.goto(
        `http://127.0.0.1:${server.address().port}/iframe.html?id=${id}&viewMode=story${globals}`,
        { waitUntil: 'networkidle' }
      );
      // Nodes, not elements: a block with nothing to show yet leaves a comment.
      await page.waitForFunction(
        () => (document.getElementById('storybook-root')?.childNodes.length ?? 0) > 0
      );
      if (look !== null) {
        await page.waitForFunction(
          (wanted) => document.documentElement.dataset.eldraLook === wanted,
          look
        );
      }
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}
