import type { Page } from '@playwright/test';

/**
 * The lowest contrast of every word and icon that is seen in `selector` with the pixels right behind
 * it: what is drawn is measured, so a photo, a tint and a shade count as they look.
 */
export async function lowestContrast(
  page: Page,
  selector: string
): Promise<Record<string, number>> {
  const parts = await page.evaluate((within) => {
    const found: { name: string; colour: string; box: number[] }[] = [];
    for (const part of document.querySelectorAll(within)) {
      if (!part.checkVisibility()) continue;
      const name = part.getAttribute('aria-label') ?? part.textContent!.trim();
      const range = document.createRange();
      range.selectNodeContents(part);
      const icon = part.querySelector('svg');
      const drawn = icon ? [icon.getBoundingClientRect()] : [...range.getClientRects()];
      for (const { x, y, width, height } of drawn) {
        if (width < 2 || height < 2) continue;
        found.push({
          name,
          colour: getComputedStyle(part).color,
          box: [x + scrollX, y + scrollY, width, height],
        });
      }
    }
    return found;
  }, selector);
  const style = await page.addStyleTag({
    content: `:is(${selector}), :is(${selector}) * { color: transparent !important; transition: none !important }
      :is(${selector}) svg { visibility: hidden }`,
  });
  const shot = (await page.screenshot({ fullPage: true })).toString('base64');
  await style.evaluate((element) => (element as Element).remove());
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
