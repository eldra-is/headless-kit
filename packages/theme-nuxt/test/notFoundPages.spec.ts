import { execa } from 'execa';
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
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { matchesPage } from '../src/runtime/notFoundPages';
import { startMockGateway } from './mockGateway';

describe('matchesPage', () => {
  it.each([
    ['/is-IS/404', [{ path: '/:slug(.*)*' }], true],
    ['/is-IS/404', [{ path: '/' }, { path: '/404' }], false],
    ['/is-IS/404', [{ path: '/:locale/404' }], true],
    ['/is-IS/404', [{ path: '/:locale(is-IS|en)?/404' }], true],
    ['/is-IS/404', [{ path: '/:locale(de|en)?/404' }], false],
    ['/is-IS/404', [{ path: '/:locale()', children: [{ path: ':slug()' }] }], true],
    ['/is-IS/404', [{ path: '/shop', children: [{ path: ':slug(.*)*' }] }], false],
    ['/is-IS/404', [{ path: '/products/:slug()' }], false],
    ['/is-IS/404', [{ path: '/404', alias: '/is-IS/404' }], true],
    ['/is-IS/404', [{ path: '/v.:a-:b' }], false],
    ['/v.1-2', [{ path: '/v.:a-:b' }], true],
  ])('%s, by %j: %s', (path, pages, matches) => {
    expect(matchesPage(path, pages)).toBe(matches);
  });
});

const packageDir = fileURLToPath(new URL('..', import.meta.url));

/** A theme of these pages that stops its build on an error, as a site of an organisation in two languages. */
async function generate<T>(
  pages: Record<string, string>,
  options: { sellsNothing?: boolean },
  read: (publicDir: string, printed: string) => T,
  exitCode = 0
): Promise<T> {
  const root = mkdtempSync(join(tmpdir(), 'eldra-not-found-'));
  const gateway = await startMockGateway({
    missingPageSchema: true,
    missingRouteTemplateSchema: true,
    ...options,
  });
  try {
    cpSync(join(packageDir, 'test/fixtures/basic'), root, {
      recursive: true,
      filter: (path) => !/\/(\.nuxt|\.output|\.eldra|node_modules|pages)$/.test(path),
    });
    mkdirSync(join(root, 'app/pages'), { recursive: true });
    for (const [name, content] of Object.entries(pages)) {
      writeFileSync(
        join(root, 'app/pages', name),
        content.startsWith('<') ? content : `<template><p>${content}</p></template>`
      );
    }
    writeFileSync(
      join(root, 'nuxt.config.ts'),
      `import eldra from ${JSON.stringify(pathToFileURL(join(packageDir, 'dist/module.mjs')).href)};
export default defineNuxtConfig({
  modules: [eldra],
  nitro: { prerender: { crawlLinks: false, failOnError: true, routes: ['/', '/404'] } },
  eldra: { locale: 'is', studioOrigins: ['https://studio.example.test'] },
});
`
    );
    mkdirSync(join(root, 'node_modules/@eldrajs'), { recursive: true });
    for (const name of ['nuxt', '@eldrajs/theme-vue', '@eldrajs/theme-core']) {
      symlinkSync(join(packageDir, 'node_modules', name), join(root, 'node_modules', name), 'dir');
    }
    const built = await execa(join(packageDir, 'node_modules/.bin/nuxi'), ['generate'], {
      cwd: root,
      env: {
        ELDRA_GATEWAY_URL: gateway.url,
        ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        ELDRA_BUILD_TARGET: 'preview',
      },
      reject: false,
      all: true,
    });
    expect(built.exitCode, built.all).toBe(exitCode);
    return read(join(root, '.output/public'), built.all);
  } finally {
    await new Promise((done) => gateway.server.close(done));
    rmSync(root, { recursive: true, force: true });
  }
}

describe('the not-found page of a build', () => {
  it('is in every language where a page answers it there', async () => {
    const site = await generate(
      { 'index.vue': 'Home', '[...slug].vue': 'Not here' },
      { sellsNothing: true },
      (dir) => ({
        english: readFileSync(join(dir, 'en-US/404.html'), 'utf8'),
        home: readFileSync(join(dir, 'index.html'), 'utf8'),
      })
    );
    expect(site.english).toContain('Not here');
    expect(site.home).toContain('sellsNothing:true');
  }, 300_000);

  it('does not stop the build of a theme without such a page', async () => {
    const site = await generate({ 'index.vue': 'Home', '404.vue': 'Not here' }, {}, (dir) => ({
      english: existsSync(join(dir, 'en-US')),
      home: readFileSync(join(dir, 'index.html'), 'utf8'),
    }));
    expect(site.english).toBe(false);
    expect(site.home).not.toContain('sellsNothing');
  }, 300_000);

  const refusing = (statusCode: number) => ({
    'index.vue': 'Home',
    '404.vue': 'Not here',
    '[...slug].vue': `<script setup>throw createError({ statusCode: ${statusCode} });</script><template><p /></template>`,
  });

  it('does not stop the build of a theme whose catch-all page answers 404 there', async () => {
    const site = await generate(refusing(404), {}, (dir) => ({
      english: existsSync(join(dir, 'en-US/404')) || existsSync(join(dir, 'en-US/404.html')),
      first: readFileSync(join(dir, '404/index.html'), 'utf8'),
    }));
    expect(site.english).toBe(false);
    expect(site.first).toContain('Not here');
  }, 300_000);

  it('stops the build when that page breaks', async () => {
    const printed = await generate(refusing(500), {}, (_dir, all) => all, 1);
    expect(printed).toContain('/en-US/404 (500');
  }, 300_000);
});
