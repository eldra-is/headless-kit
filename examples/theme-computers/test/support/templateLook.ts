import { chromium, type Browser } from '@playwright/test';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { LOOK_PATHS } from './lookContent';
import { comparePixels, fullPage, pageOptions, settle, type PixelDifference } from './pagePixels';
import { startStaticServer } from './staticServer';

/**
 * Two versions of a site template, built and drawn with the same content on the same machine:
 * `scripts/check-template-release.mjs` refuses a patch release that draws a single pixel otherwise.
 * The content is the theme's own (`lookContent.ts`).
 */

const WIDTHS = [1280, 390];

export interface VersionManifest {
  tokens: unknown;
  messages?: { locales: Record<string, Record<string, string>> };
}

export { startLookGateway } from './lookContent';

export interface LookGateway {
  url: string;
  orgId: string;
  /** From now on the gateway is that of a shop on this version: its tokens and its texts. */
  serve(manifest: VersionManifest): void;
  close(): Promise<void>;
}

export interface LookDifference extends Omit<PixelDifference, 'diff'> {
  path: string;
  width: number;
}

/**
 * The pages that are drawn differently by two generated sites. Both screenshots of each and their
 * difference are left in `folder`.
 */
export async function compareLook(
  before: string,
  after: string,
  folder: string
): Promise<{ pages: number; differences: LookDifference[] }> {
  const sites = [await startStaticServer(before), await startStaticServer(after)];
  const browser = await chromium.launch();
  const differences: LookDifference[] = [];
  try {
    for (const path of LOOK_PATHS) {
      for (const width of WIDTHS) {
        const shots = join(folder, `${path.replace(/[^a-z0-9-]+/gi, '_')}-${width}`);
        const result = await differsEveryTime(async () => {
          rmSync(shots, { recursive: true, force: true });
          const [old, now] = [
            await draw(browser, `${sites[0]!.origin}${path}`, width),
            await draw(browser, `${sites[1]!.origin}${path}`, width),
          ];
          return comparePixels(browser, { before: old, after: now }, shots);
        });
        if (result !== null) differences.push({ path, width, ...result });
      }
    }
  } finally {
    await browser.close();
    await Promise.all(sites.map((site) => site.close()));
  }
  return { pages: LOOK_PATHS.length * WIDTHS.length, differences };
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

async function draw(browser: Browser, url: string, width: number): Promise<Buffer> {
  const context = await browser.newContext(pageOptions(width));
  try {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    // Two pages that are both missing look the same.
    if (response?.status() !== 200) {
      throw new Error(`${new URL(url).pathname} answered ${response?.status()}`);
    }
    await settle(page);
    return await fullPage(page, width);
  } finally {
    await context.close();
  }
}
