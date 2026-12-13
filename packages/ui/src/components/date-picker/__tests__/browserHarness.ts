import { fileURLToPath } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, type Rollup } from 'vite';
import { compileKitCss } from '../../../test/kitCss';

/**
 * A page for a real-browser spec: `entry` (a module that mounts an app on `#app`) bundled by Vite
 * with the package's own SFCs, and styled by the package's own Tailwind build over the classes the
 * page renders once `prepare` has put it in the states the spec looks at.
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

const classesOnPage = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const names = new Set<string>();
    for (const el of document.querySelectorAll('[class]')) {
      for (const name of (el.getAttribute('class') ?? '').split(/\s+/)) if (name) names.add(name);
    }
    return [...names];
  });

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
  const seen = new Set(await classesOnPage(first));
  await prepare(first);
  for (const name of await classesOnPage(first)) seen.add(name);
  await first.close();
  const css = await compileKitCss(seen);
  return { open: () => load(css) };
}
