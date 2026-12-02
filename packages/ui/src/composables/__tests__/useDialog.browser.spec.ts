// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, type Rollup } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const packageRoot = fileURLToPath(new URL('../../../', import.meta.url));
const drawerPath = fileURLToPath(new URL('../../components/drawer/Drawer.vue', import.meta.url));

const ENTRY = `
import { createApp, h, nextTick, ref } from 'vue';
import Drawer from ${JSON.stringify(drawerPath)};
const mounted = ref(true);
const open = ref(true);
const drawer = ref(null);
window.closeAndUnmount = async () => {
  drawer.value.close('button');
  mounted.value = false;
  await nextTick();
};
window.remountOpen = async () => {
  mounted.value = true;
  open.value = true;
  await nextTick();
};
window.closeDrawer = () => drawer.value.close('button');
createApp({
  render: () =>
    mounted.value
      ? h(Drawer, {
          ref: drawer,
          title: 'Edit',
          modelValue: open.value,
          'onUpdate:modelValue': (value) => { open.value = value; },
        })
      : null,
}).mount('#app');
`;

async function bundle(): Promise<string> {
  const output = (await build({
    configFile: false,
    root: packageRoot,
    logLevel: 'silent',
    plugins: [
      vue(),
      {
        name: 'dialog-entry',
        resolveId: (id) => (id === 'dialog-entry' ? '\0dialog-entry' : undefined),
        load: (id) => (id === '\0dialog-entry' ? ENTRY : undefined),
      },
    ],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input: 'dialog-entry', output: { format: 'iife' } },
    },
  })) as Rollup.RollupOutput[] | Rollup.RollupOutput;
  const outputs = Array.isArray(output) ? output : [output];
  const chunk = outputs[0]!.output.find((item) => item.type === 'chunk');
  return (chunk as Rollup.OutputChunk).code;
}

let browser: Browser;
let script: string;

beforeAll(async () => {
  browser = await chromium.launch();
  script = await bundle();
}, 120_000);

afterAll(async () => {
  await browser?.close();
});

async function openPage(): Promise<Page> {
  const page = await browser.newPage();
  await page.setContent('<main style="height:3000px">Page</main><div id="app"></div>');
  await page.addScriptTag({ content: script });
  await page.waitForSelector('dialog[open]');
  return page;
}

const pageOverflow = (page: Page) => page.evaluate(() => document.documentElement.style.overflow);

describe('useDialog scroll lock in a real browser', () => {
  it('releases the page when the dialog unmounts before its close event arrives', async () => {
    const page = await openPage();
    expect(await pageOverflow(page)).toBe('hidden');

    // Chromium fires `close` a task after close(); the unmount lands first, in a microtask.
    await page.evaluate(() =>
      (window as unknown as { closeAndUnmount(): Promise<void> }).closeAndUnmount()
    );
    await page.waitForTimeout(50);
    expect(await pageOverflow(page)).toBe('');

    await page.evaluate(() =>
      (window as unknown as { remountOpen(): Promise<void> }).remountOpen()
    );
    await page.waitForSelector('dialog[open]');
    await page.evaluate(() => (window as unknown as { closeDrawer(): void }).closeDrawer());
    await page.waitForFunction(() => document.querySelector('dialog')?.open === false);
    await page.waitForTimeout(50);
    expect(await pageOverflow(page)).toBe('');
    await page.close();
  });
});
