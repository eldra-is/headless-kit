import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, BrowserContextOptions, Page } from '@playwright/test';

/**
 * Drawing a page of a generated site so two of them can be compared pixel for pixel: the draft
 * preview against the live page (`../previewParity.browser.spec.ts`), and a site template's new
 * version against the one before it (`./templateLook.ts`).
 */

/** The browser both pages are drawn in. */
export function pageOptions(width: number): BrowserContextOptions {
  return {
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    locale: 'en-US',
    timezoneId: 'Atlantic/Reykjavik',
  };
}

/**
 * Nothing in flight, every font loaded, and two frames drawn — and with `images`, every image on
 * the page loaded and decoded first. A lazily loaded image below the fold starts loading only when
 * it nears the viewport, which a full-page screenshot makes a race; so for the pixels both pages'
 * images are switched to eager loading, the same change on both sides, before anything is drawn.
 */
export async function settle(page: Page, images = false): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async (eager) => {
    if (eager) {
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    }
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, images);
  await page.waitForLoadState('networkidle');
  // The storefront's own refresh is over: no busy region, no dimmed or spinning block, no
  // "Updating…" status (the treatment `prerenderRefresh.browser.spec.ts` samples).
  await page.waitForFunction(
    () =>
      document.querySelectorAll(
        '#__nuxt [aria-busy="true"], .eldra\\:eldra-revalidating, [data-part="spinner"]'
      ).length === 0 &&
      ![...document.querySelectorAll('[role="status"]')].some((node) =>
        /Updating/i.test(node.textContent ?? '')
      ),
    undefined,
    { timeout: 15_000 }
  );
  // The same condition on both pages, whatever the machine's speed: the app has hydrated, no async
  // data entry has a read in flight, and the whole document (head, body, every attribute) has not
  // changed for `QUIET_MS` — measured from the last change, not from a fixed point. A head-only
  // check let a busy machine capture a page whose head manager or header had not yet written
  // (an `og:url` and a header height a beat behind the other page).
  await page.waitForFunction(
    () => {
      const nuxt = (
        document.getElementById('__nuxt') as unknown as {
          __vue_app__?: {
            config: {
              globalProperties: {
                $nuxt?: {
                  isHydrating?: boolean;
                  _asyncDataPromises?: Record<string, Promise<unknown> | undefined>;
                };
              };
            };
          };
        }
      ).__vue_app__?.config.globalProperties.$nuxt;
      return (
        nuxt !== undefined &&
        nuxt.isHydrating !== true &&
        Object.values(nuxt._asyncDataPromises ?? {}).every((promise) => promise === undefined)
      );
    },
    undefined,
    { timeout: 30_000 }
  );
  await page.waitForLoadState('networkidle');
  await page.evaluate(
    (quiet) =>
      new Promise<void>((resolve, reject) => {
        let timer: ReturnType<typeof setTimeout>;
        const done = (): void => {
          observer.disconnect();
          clearTimeout(giveUp);
          resolve();
        };
        const observer = new MutationObserver(() => {
          clearTimeout(timer);
          timer = setTimeout(done, quiet);
        });
        observer.observe(document.documentElement, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        timer = setTimeout(done, quiet);
        const giveUp = setTimeout(() => {
          observer.disconnect();
          reject(new Error(`the document did not stay unchanged for ${quiet} ms within 30 s`));
        }, 30_000);
      }),
    QUIET_MS
  );
  await page.waitForLoadState('networkidle');
}

/** How long the document must stay unchanged before a page counts as settled. */
const QUIET_MS = 750;

/**
 * A full-page screenshot.
 *
 * Captured beyond the viewport, as `fullPage: true` does, but only once the viewport already is the
 * document's height and the page has settled at that size. A capture beyond the viewport draws the
 * page afresh, which is what keeps a session's paint history (a block re-rendered from the draft)
 * out of the pixels. But Playwright's `fullPage: true` grows the view in that same capture, and the
 * taller view changes the layer tree: on `/` at 1280 the open search popover needed its own layer
 * only because the page scrolled under it. The frame is drawn before or after that change lands, a
 * race decided on every load, and the popover's suggestion chips sit on a fractional pixel, so
 * their rounded borders came out a step of anti-aliasing apart, about 60 pixels, on whichever page
 * lost the race (WS-1450). Grown first, the capture changes nothing about the page it draws.
 *
 * What `animations: 'disabled'` and `caret: 'hide'` did is done here: a finite animation is
 * finished, an infinite one cancelled, and the caret made transparent, the same on both pages.
 */
export async function fullPage(page: Page, width: number): Promise<Buffer> {
  await settle(page, true);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height });
  await settle(page, true);
  await page.addStyleTag({
    content: '*, *::before, *::after { caret-color: transparent !important; }',
  });
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().endTime === Infinity) animation.cancel();
      else animation.finish();
    }
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const cdp = await page.context().newCDPSession(page);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width, height, scale: 1 },
    captureBeyondViewport: true,
  });
  return Buffer.from(data, 'base64');
}

export interface PixelDifference {
  differing: number;
  size: string;
  /** The smallest rectangle holding every differing pixel, `x,y wxh`; none when nothing differs. */
  region?: string;
  /** A PNG of the first screenshot with every differing pixel painted magenta. */
  diff?: string;
}

/**
 * How many pixels of `a` and `b` differ, decoded and compared by Chromium itself — a canvas reads
 * both PNGs back as RGBA, so no image library is needed. Different sizes count every pixel.
 */
async function differingPixels(browser: Browser, a: Buffer, b: Buffer): Promise<PixelDifference> {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    return await page.evaluate(
      async ([left, right]) => {
        const decode = async (base64: string): Promise<ImageData> => {
          const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
          const bitmap = await createImageBitmap(blob);
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context2d = canvas.getContext('2d')!;
          context2d.drawImage(bitmap, 0, 0);
          return context2d.getImageData(0, 0, bitmap.width, bitmap.height);
        };
        const [one, two] = await Promise.all([decode(left), decode(right)]);
        const size = `${one.width}x${one.height} vs ${two.width}x${two.height}`;
        if (one.width !== two.width || one.height !== two.height) {
          return { differing: Math.max(one.width * one.height, two.width * two.height), size };
        }
        let differing = 0;
        let [minX, minY, maxX, maxY] = [one.width, one.height, -1, -1];
        const marked = new ImageData(new Uint8ClampedArray(one.data), one.width, one.height);
        for (let i = 0; i < one.data.length; i += 4) {
          if (
            one.data[i] !== two.data[i] ||
            one.data[i + 1] !== two.data[i + 1] ||
            one.data[i + 2] !== two.data[i + 2] ||
            one.data[i + 3] !== two.data[i + 3]
          ) {
            differing += 1;
            const x = (i / 4) % one.width;
            const y = Math.floor(i / 4 / one.width);
            [minX, minY] = [Math.min(minX, x), Math.min(minY, y)];
            [maxX, maxY] = [Math.max(maxX, x), Math.max(maxY, y)];
            marked.data.set([255, 0, 255, 255], i);
          }
        }
        if (differing === 0) return { differing, size };
        const canvas = new OffscreenCanvas(one.width, one.height);
        canvas.getContext('2d')!.putImageData(marked, 0, 0);
        const png = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
        let binary = '';
        for (const byte of png) binary += String.fromCharCode(byte);
        return {
          differing,
          size,
          region: `${minX},${minY} ${maxX - minX + 1}x${maxY - minY + 1}`,
          diff: btoa(binary),
        };
      },
      [a.toString('base64'), b.toString('base64')] as const
    );
  } finally {
    await context.close();
  }
}

/**
 * The difference of two screenshots, by name. When there is one, both and the difference are left in
 * `folder` as PNGs.
 */
export async function comparePixels(
  browser: Browser,
  shots: Record<string, Buffer>,
  folder: string
): Promise<Omit<PixelDifference, 'diff'>> {
  const [first, second] = Object.values(shots);
  const { diff, ...result } = await differingPixels(browser, first!, second!);
  if (result.differing !== 0) {
    mkdirSync(folder, { recursive: true });
    for (const [name, shot] of Object.entries(shots)) {
      writeFileSync(join(folder, `${name}.png`), shot);
    }
    if (diff !== undefined) writeFileSync(join(folder, 'diff.png'), Buffer.from(diff, 'base64'));
  }
  return result;
}

/**
 * The last of three comparisons that all found a difference, or null once one found none. On a busy
 * machine Chromium now and then draws a rounded border a step of anti-aliasing otherwise (WS-1450),
 * which a fresh draw does not repeat; a change of the theme is there every time.
 */
export async function differsEveryTime<T extends { differing: number }>(
  compare: () => Promise<T>
): Promise<T | null> {
  let result = await compare();
  for (let redraws = 2; redraws > 0 && result.differing !== 0; redraws -= 1) {
    result = await compare();
  }
  return result.differing === 0 ? null : result;
}
