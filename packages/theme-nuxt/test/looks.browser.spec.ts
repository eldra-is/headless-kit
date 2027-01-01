/**
 * Looks (WS-2675) in a small theme of its own (`fixtures/looks` over `fixtures/basic`): the generated
 * page is in the site's look before any script runs, the merchant's colours stay, and Studio's preview
 * changes it in place.
 */
import { chromium, type Browser, type Frame, type Page } from '@playwright/test';
import { execa } from 'execa';
import { createServer, type Server } from 'node:http';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startMockGateway } from './mockGateway';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures', import.meta.url));
const nuxi = join(packageDir, 'node_modules', '.bin', 'nuxi');
const ORG_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const MERCHANT_COLOUR = '#aa3300';
const themeTokens = JSON.parse(readFileSync(join(fixtures, 'basic', 'tokens.json'), 'utf8')) as {
  colors: Record<string, { value: string }>;
};
/** As Core answers: the theme's, the look's and the merchant's values in one. */
const resolved = (primary: string) => ({
  ...themeTokens,
  colors: { primary: { ...themeTokens.colors.primary, value: primary } },
});

interface Served {
  origin: string;
  server: Server;
}

let root: string;
let browser: Browser;
let studio: Served;
const servers: Server[] = [];
/** What each build printed. */
const printed = new Map<string, string>();

beforeAll(async () => {
  browser = await chromium.launch();
  studio = await serve((_path) => '<!doctype html><iframe id="theme" width="1200" height="800">');
  root = mkdtempSync(join(tmpdir(), 'eldra-looks-'));
  for (const fixture of ['basic', 'looks']) {
    cpSync(join(fixtures, fixture), root, {
      recursive: true,
      filter: (path) => !/\/(\.nuxt|\.output|\.eldra|node_modules)$/.test(path),
    });
  }
  const module = pathToFileURL(join(packageDir, 'dist', 'module.mjs')).href;
  writeFileSync(
    join(root, 'nuxt.config.ts'),
    `import eldra from ${JSON.stringify(module)};
export default defineNuxtConfig({
  modules: [eldra],
  css: ['~/assets/main.css'],
  nitro: { prerender: { crawlLinks: false, failOnError: false, routes: ['/'] } },
  eldra: { locale: 'is', studioOrigins: [${JSON.stringify(studio.origin)}] },
});
`
  );
  mkdirSync(join(root, 'node_modules', '@eldrajs'), { recursive: true });
  for (const name of ['nuxt', '@eldrajs/theme-vue', '@eldrajs/theme-core']) {
    symlinkSync(join(packageDir, 'node_modules', name), join(root, 'node_modules', name), 'dir');
  }
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await Promise.all(servers.map((server) => new Promise((done) => server.close(done))));
  rmSync(root, { recursive: true, force: true });
});

/** The theme as a site of this platform answer, in a folder of its own. */
async function generate(
  name: string,
  design: { designTokens?: Record<string, unknown>; look?: string } = {},
  env: Record<string, string> = {}
): Promise<string> {
  const gateway = await startMockGateway(design);
  try {
    for (const left of ['.nuxt', '.output'])
      rmSync(join(root, left), { recursive: true, force: true });
    const built = await execa(nuxi, ['generate'], {
      cwd: root,
      env: {
        ELDRA_GATEWAY_URL: gateway.url,
        ELDRA_ORG_ID: ORG_ID,
        ELDRA_BUILD_TARGET: 'preview',
        ...env,
      },
      reject: false,
      all: true,
    });
    expect(built.exitCode, built.all).toBe(0);
    printed.set(name, built.all);
    const site = join(root, 'sites', name);
    cpSync(join(root, '.output', 'public'), site, { recursive: true });
    return site;
  } finally {
    await new Promise((done) => gateway.server.close(done));
  }
}

const htmlTag = (site: string, file = 'index.html') =>
  /<html[^>]*>/.exec(readFileSync(join(site, file), 'utf8'))![0];

/** How the page looks, and what it says in which order. */
const drawn = () => {
  const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
  return {
    look: document.documentElement.dataset.eldraLook,
    header: style('.top').position,
    title: style('.hero h1').fontSize,
    panel: style('.hero').backgroundColor,
    step: document.querySelector<HTMLElement>('.hero')!.dataset.step,
  };
};
const words = () => {
  const app = document.querySelector('#__nuxt')!.cloneNode(true) as Element;
  app.querySelectorAll('style').forEach((style) => style.remove());
  return app.textContent;
};

const BOLD = {
  look: 'bold',
  header: 'absolute',
  title: '96px',
  panel: 'rgb(79, 70, 229)',
  step: '1',
};
const CALM = {
  look: 'calm',
  header: 'static',
  title: '48px',
  panel: 'rgb(219, 228, 238)',
  step: '4',
};
const MERCHANT = 'rgb(170, 51, 0)';

async function withoutScripts<T>(site: string, read: () => T): Promise<T> {
  const { origin } = await serveSite(site);
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(origin);
    return await page.evaluate(read);
  } finally {
    await page.close();
  }
}

describe('a theme with looks', () => {
  it('is in its default look, with its own tokens, when the platform says nothing', async () => {
    const site = await generate('bold');
    expect(htmlTag(site)).toContain('data-eldra-look="bold"');
    // The document a page without a prerender starts from.
    expect(htmlTag(site, '200.html')).toContain('data-eldra-look="bold"');
    expect(await withoutScripts(site, drawn)).toEqual(BOLD);
    const manifest = JSON.parse(readFileSync(join(site, '.eldra', 'manifest.json'), 'utf8'));
    expect(manifest.looks).toEqual(JSON.parse(readFileSync(join(root, 'looks.json'), 'utf8')));
  }, 240_000);

  it('says which look a failed read of the design left the site in', async () => {
    const said = (name: string) =>
      /could not read which look was chosen in Studio: this site is built in "([^"]+)", (the [^,]+),/
        .exec(printed.get(name) ?? '')
        ?.slice(1);
    expect(said('bold')).toEqual(['bold', 'the theme’s default look']);
    await generate('named', {}, { ELDRA_LOOK: 'calm' });
    expect(said('named')).toEqual(['calm', 'the look this build names']);
    await generate('read', { designTokens: resolved(MERCHANT_COLOUR), look: 'calm' });
    expect(said('read')).toBeUndefined();
  }, 240_000);

  it('is in the look a build without a platform asks for, with that look’s tokens', async () => {
    const site = await generate('calm', {}, { ELDRA_LOOK: 'calm' });
    expect(await withoutScripts(site, drawn)).toEqual(CALM);
    const html = readFileSync(join(site, 'index.html'), 'utf8');
    expect(html).toContain('--eldra-container-content-max-width:56rem');
    // One markup and one reading order.
    expect(await withoutScripts(site, words)).toBe(
      await withoutScripts(join(root, 'sites', 'bold'), words)
    );
  }, 240_000);

  it('is in the look the merchant chose, and the merchant’s colour wins over the look’s', async () => {
    const site = await generate('chosen', {
      designTokens: resolved(MERCHANT_COLOUR),
      look: 'calm',
    });
    expect(await withoutScripts(site, drawn)).toEqual({ ...CALM, panel: MERCHANT });
  }, 240_000);

  it('is in its default look when the merchant chose one it does not have', async () => {
    const site = await generate('gone', { designTokens: resolved(MERCHANT_COLOUR), look: 'loud' });
    expect(await withoutScripts(site, drawn)).toEqual({ ...BOLD, panel: MERCHANT });
  }, 240_000);

  it('follows Studio’s preview in place', async () => {
    const { origin } = await serveSite(join(root, 'sites', 'bold'));
    const page = await browser.newPage();
    try {
      const frame = await openInStudio(page, origin);
      expect((await capabilities(page)).filter((one) => one === 'looks')).toEqual(['looks']);
      expect(await frame.evaluate(drawn)).toEqual(BOLD);

      await send(page, 'editor:design-tokens', {
        revision: 8,
        resolved: resolved('#dbe4ee'),
        look: 'calm',
      });
      await expect.poll(() => frame.evaluate(drawn)).toEqual(CALM);

      // A Studio from before looks names none, and one it does not know is no look.
      await send(page, 'editor:design-tokens', {
        revision: 9,
        resolved: resolved(MERCHANT_COLOUR),
      });
      await expect.poll(() => frame.evaluate(drawn)).toEqual({ ...CALM, panel: MERCHANT });
      await send(page, 'editor:design-tokens', {
        revision: 10,
        resolved: resolved('#4f46e5'),
        look: 'loud',
      });
      await expect.poll(() => frame.evaluate(drawn)).toEqual({ ...CALM, panel: BOLD.panel });

      // The head is written again on a page change, and keeps the look.
      await send(page, 'editor:navigate', { path: '/about' });
      await expect.poll(() => frame.evaluate(() => location.pathname)).toContain('/about');
      await page.waitForTimeout(300);
      expect(await frame.evaluate(() => document.documentElement.dataset.eldraLook)).toBe('calm');
    } finally {
      await page.close();
    }
  }, 120_000);

  it('goes back to the look before, and keeps it when Studio connects again', async () => {
    const { origin } = await serveSite(join(root, 'sites', 'bold'));
    const page = await browser.newPage();
    const push = (revision: number, look: string, primary: string) =>
      send(page, 'editor:design-tokens', { revision, resolved: resolved(primary), look });
    try {
      const frame = await openInStudio(page, origin);
      await push(8, 'calm', '#dbe4ee');
      await expect.poll(() => frame.evaluate(drawn)).toEqual(CALM);
      await push(9, 'bold', '#4f46e5');
      await expect.poll(() => frame.evaluate(drawn)).toEqual(BOLD);
      await push(10, 'calm', '#dbe4ee');
      await expect.poll(() => frame.evaluate(drawn)).toEqual(CALM);

      // Studio opens the connection again, and an older push of its arrives late.
      await forgetReady(page);
      await hello(page);
      expect(await capabilities(page)).toContain('looks');
      await push(9, 'bold', '#4f46e5');
      await page.waitForTimeout(300);
      expect(await frame.evaluate(drawn)).toEqual(CALM);

      // Loaded again, the page opens in the look it was built in until Studio's first push.
      await forgetReady(page);
      await frame.goto(origin);
      await hello(page);
      expect(await frame.evaluate(drawn)).toEqual(BOLD);
      await push(10, 'calm', '#dbe4ee');
      await expect.poll(() => frame.evaluate(drawn)).toEqual(CALM);
    } finally {
      await page.close();
    }
  }, 120_000);
});

type Hosted = Window & { ready?: { capabilities: string[] } };

/** The theme in Studio's frame, connected. */
async function openInStudio(page: Page, theme: string): Promise<Frame> {
  await page.goto(studio.origin);
  await page.evaluate((src) => {
    window.addEventListener('message', ({ data }) => {
      if (data?.type === 'theme:ready') (window as Hosted).ready = data.payload;
    });
    document.querySelector<HTMLIFrameElement>('#theme')!.src = src;
  }, theme);
  await hello(page);
  return page.frames().find((frame) => frame.url().startsWith(theme))!;
}

const hello = (page: Page) =>
  expect
    .poll(async () => {
      await send(page, 'editor:hello', { capabilities: [] });
      return (await capabilities(page)).length;
    })
    .toBeGreaterThan(0);

const forgetReady = (page: Page) => page.evaluate(() => void delete (window as Hosted).ready);

const capabilities = (page: Page) =>
  page.evaluate(() => (window as Hosted).ready?.capabilities ?? []);

const send = (page: Page, type: string, payload: unknown) =>
  page.evaluate(
    (message) => {
      document
        .querySelector<HTMLIFrameElement>('#theme')!
        .contentWindow!.postMessage({ ...message, id: crypto.randomUUID() }, '*');
    },
    { protocol: 'eldra-bridge', version: 1, type, payload }
  );

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
};

const serveSite = (site: string) =>
  serve((path) => {
    const file = join(site, normalize(extname(path) === '' ? `${path}/index.html` : path));
    return existsSync(file) ? readFileSync(file) : null;
  });

function serve(answer: (path: string) => string | Buffer | null): Promise<Served> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const body = answer(pathname);
    response
      .writeHead(body === null ? 404 : 200, { 'content-type': TYPES[extname(pathname) || '.html'] })
      .end(body ?? '');
  });
  servers.push(server);
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      done({ server, origin: `http://127.0.0.1:${port}` });
    })
  );
}
