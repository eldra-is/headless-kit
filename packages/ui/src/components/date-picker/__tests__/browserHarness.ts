import { fileURLToPath } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, type Rollup } from 'vite';
import { compileKitCss } from '../../../test/kitCss';

/**
 * A page for a real-browser spec: `entry` (a module that mounts an app on `#app`) bundled by Vite
 * with the package's own SFCs, and styled by the package's own Tailwind build over every class the
 * page rendered while `prepare` walked it through the states the spec looks at.
 */

const packageRoot = fileURLToPath(new URL('../../../../', import.meta.url));
export const sourcePath = (file: string): string =>
  JSON.stringify(fileURLToPath(new URL(file, import.meta.url)));

export async function bundle(entry: string): Promise<string> {
  const output = (await build({
    configFile: false,
    root: packageRoot,
    logLevel: 'silent',
    plugins: [
      vue(),
      {
        name: 'browser-spec-entry',
        resolveId: (id) => (id === 'browser-spec-entry' ? '\0browser-spec-entry' : undefined),
        load: (id) => (id === '\0browser-spec-entry' ? entry : undefined),
      },
    ],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input: 'browser-spec-entry', output: { format: 'iife' } },
    },
  })) as Rollup.RollupOutput[] | Rollup.RollupOutput;
  const outputs = Array.isArray(output) ? output : [output];
  const chunk = outputs[0]!.output.find((item) => item.type === 'chunk');
  return (chunk as Rollup.OutputChunk).code;
}

/** Records every class the page renders from now on, including on elements later removed. */
const watchClasses = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const seen = new Set<string>();
    const take = (el: Element) => {
      for (const name of (el.getAttribute('class') ?? '').split(/\s+/)) if (name) seen.add(name);
    };
    const scan = (root: Element) => {
      take(root);
      root.querySelectorAll('[class]').forEach(take);
    };
    scan(document.documentElement);
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') take(record.target as Element);
        record.addedNodes.forEach((node) => node instanceof Element && scan(node));
      }
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    (window as never as { classesSeen: Set<string> }).classesSeen = seen;
  });

const classesSeen = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...(window as never as { classesSeen: Set<string> }).classesSeen]);

export interface Harness {
  open(): Promise<Page>;
}

export async function harness(
  browser: Browser,
  entry: string,
  ready: string,
  prepare: (page: Page) => Promise<void>
): Promise<Harness> {
  const script = await bundle(entry);
  const load = async (styles: string): Promise<Page> => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    await page.setContent(`<style>${styles}</style><div id="app"></div>`);
    await page.addScriptTag({ content: script });
    await page.waitForSelector(ready);
    return page;
  };
  const first = await load('');
  await watchClasses(first);
  await prepare(first);
  const seen = new Set(await classesSeen(first));
  await first.close();
  const css = await compileKitCss(seen);
  return { open: () => load(css) };
}
