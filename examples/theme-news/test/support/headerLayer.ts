import type { Page } from '@playwright/test';

/** Where every control of the header that can be seen stands in the window, by its name. */
export function headerBoxes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const boxes: Record<string, string> = {};
    const controls = document.querySelectorAll('header :is(a, button, input, svg, img)');
    controls.forEach((element, at) => {
      if (!element.checkVisibility({ visibilityProperty: true })) return;
      const { x, y, width, height } = element.getBoundingClientRect();
      if (width <= 1 || height <= 1) return;
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '';
      boxes[`${at} ${element.tagName} ${name}`] = [x, y, width, height]
        .map((value) => value.toFixed(1))
        .join(' ');
    });
    return boxes;
  });
}

export interface Bar {
  box: string;
  opacity: number;
  radius: number;
  /** The lowest contrast of the header's words on the bar, with black and with white behind it and no blur. */
  contrast: number;
}

/** The bar that floats over the page, drawn by the header's `::after`. */
export function floatingBar(page: Page): Promise<Bar> {
  return page.evaluate(() => {
    const header = document.querySelector('header')!;
    const layer = getComputedStyle(header, '::after');
    const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const light = (...colours: string[]): number => {
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const words = light(getComputedStyle(header).color);
    const ratios = ['#000', '#fff'].map((behind) => {
      const ground = light(behind, layer.backgroundColor);
      return (Math.max(words, ground) + 0.05) / (Math.min(words, ground) + 0.05);
    });
    return {
      box: [layer.top, layer.left, layer.width, layer.height].join(' '),
      opacity: Number(layer.opacity),
      radius: parseFloat(layer.borderTopLeftRadius),
      contrast: Math.min(...ratios),
    };
  });
}

/** Scrolls and answers, frame by frame, with the different colours the header's parts have. */
export function coloursWhileScrolling(page: Page, to: number): Promise<string[][]> {
  return page.evaluate(async (y) => {
    const parts = [...document.querySelectorAll('header :is(a, button, svg, span)')].filter(
      (element) => element.checkVisibility() && element.getBoundingClientRect().width > 1
    );
    const frames: string[][] = [];
    scrollTo(0, y);
    for (const from = performance.now(); performance.now() - from < 600;) {
      await new Promise(requestAnimationFrame);
      frames.push([...new Set(parts.map((part) => getComputedStyle(part).color))]);
    }
    return frames;
  }, to);
}
