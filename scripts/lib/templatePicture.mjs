import { createRequire } from 'node:module';
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const WIDTH = 1280;
const PICTURE = { width: 960, height: 640 };
const MAX_BYTES = 60 * 1024;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

/**
 * Draws the picture merchants pick a template by: the top of the front page, from the Storybook the
 * previews were just taken of, as the WebP of at most 60 KB Core takes.
 */
export async function writePicture(themeDir, file) {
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
  try {
    const height = (WIDTH * PICTURE.height) / PICTURE.width;
    const page = await browser.newPage({ viewport: { width: WIDTH, height: Math.round(height) } });
    await page.goto(
      `http://127.0.0.1:${server.address().port}/iframe.html?id=pages-home--default&viewMode=story`,
      { waitUntil: 'networkidle' }
    );
    await page.waitForFunction(
      () => (document.getElementById('storybook-root')?.childElementCount ?? 0) > 0
    );
    const shot = (await page.screenshot()).toString('base64');
    // The browser is the encoder: the best quality that fits.
    const webp = await page.evaluate(
      async ({ shot, width, height, max }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${shot}`;
        await image.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        for (let quality = 0.9; quality > 0.1; quality -= 0.1) {
          const encoded = canvas.toDataURL('image/webp', quality).split(',')[1];
          if (encoded.length * 0.75 <= max) return encoded;
        }
        return null;
      },
      { shot, ...PICTURE, max: MAX_BYTES }
    );
    if (webp === null) throw new Error('the front page does not fit in a picture of 60 KB');
    writeFileSync(file, Buffer.from(webp, 'base64'));
  } finally {
    await browser.close();
    server.close();
  }
}
