import { writeFileSync } from 'node:fs';
import { openStorybook } from './storybook.mjs';

const WIDTH = 1280;
const PICTURE = { width: 640, height: 800 };
const MAX_BYTES = 60 * 1024;

/**
 * Draws the picture merchants pick a template or a look by: the top of the front page, from the
 * Storybook the previews were just taken of, as the WebP of at most 60 KB Core takes.
 */
export async function writePicture(themeDir, file, look = null) {
  const storybook = await openStorybook(themeDir);
  try {
    const height = (WIDTH * PICTURE.height) / PICTURE.width;
    const page = await storybook.browser.newPage({
      reducedMotion: 'reduce',
      viewport: { width: WIDTH, height: Math.round(height) },
    });
    await storybook.show(page, 'pages-home--default', look);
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
    await storybook.close();
  }
}
