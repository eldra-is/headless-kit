import type { Page } from '@playwright/test';

export interface Ink {
  /** From the edge of the header's ground to the first and the last thing drawn on it. */
  left: number;
  right: number;
  /** How far the middle of `centred` is from the middle of the ground. */
  off: number;
}

/** The room a person sees at the ends of the header: what is drawn is measured, not the boxes. */
export async function headerInk(page: Page, centred?: string): Promise<Ink> {
  const ground = await page.evaluate(() => {
    const header = document.querySelector('header')!;
    const { x, y, width, height } = header.getBoundingClientRect();
    const layer = getComputedStyle(header, '::after');
    return {
      clip: { x, y: Math.max(0, y), width, height },
      left: parseFloat(layer.left),
      right: width - parseFloat(layer.right),
    };
  });
  /** The first and last column in which the two pictures of the header differ. */
  const between = async (drawn: string, gone: string): Promise<[number, number]> => {
    const shots: string[] = [];
    for (const content of [drawn, gone]) {
      const style = await page.addStyleTag({
        content: `${content} * { transition: none !important } main img { visibility: hidden }`,
      });
      shots.push((await page.screenshot({ clip: ground.clip })).toString('base64'));
      await style.evaluate((element) => (element as Element).remove());
    }
    return page.evaluate(
      async ({ shots, wide }) => {
        const [one, other] = await Promise.all(
          shots.map(async (shot) => {
            const image = new Image();
            image.src = `data:image/png;base64,${shot}`;
            await image.decode();
            const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
            canvas.drawImage(image, 0, 0);
            return canvas.getImageData(0, 0, image.width, image.height);
          })
        );
        const { data, width } = one!;
        let first = width;
        let last = 0;
        for (let at = 0; at < data.length; at += 4) {
          const change = [0, 1, 2].reduce(
            (sum, part) => sum + Math.abs(data[at + part]! - other!.data[at + part]!),
            0
          );
          if (change < 90) continue;
          const column = (at / 4) % width;
          first = Math.min(first, column);
          last = Math.max(last, column + 1);
        }
        return [(first * wide) / width, (last * wide) / width] as [number, number];
      },
      { shots, wide: ground.clip.width }
    );
  };
  const none = 'header * { visibility: hidden !important }';
  const [first, last] = await between('', none);
  const [from, to] =
    centred === undefined
      ? [ground.left, ground.right]
      : await between(`${none} ${centred}, ${centred} * { visibility: visible !important }`, none);
  return {
    left: first - ground.left,
    right: ground.right - last,
    off: (from + to) / 2 - (ground.left + ground.right) / 2,
  };
}
