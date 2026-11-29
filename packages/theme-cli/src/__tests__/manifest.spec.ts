import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EldraThemeOptions } from '@eldrajs/vite-plugin-theme';
import { scanThemeOptions, serializeManifest } from '@eldrajs/vite-plugin-theme/scan';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ManifestError,
  writeThemeManifest,
  type ManifestLoadNuxt,
  type ManifestNuxt,
} from '../commands/manifest';

function makeTheme(root: string): void {
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'tmp-theme', version: '0.0.1', eldra: { themeId: 'tmp-theme' } })
  );
  mkdirSync(join(root, 'blocks'), { recursive: true });
}

/**
 * A stand-in for the theme's `loadNuxt`: modules run in `ready()`, where theme-nuxt calls
 * `eldra:theme-options` with `options` (or nothing at all, for `options: undefined`).
 */
function fakeNuxt(options: EldraThemeOptions | undefined, readyError?: Error) {
  const events: string[] = [];
  let loadedWith: Parameters<ManifestLoadNuxt>[0] | undefined;
  const loadNuxt: ManifestLoadNuxt = async (opts) => {
    loadedWith = opts;
    const hooks: Array<(value: EldraThemeOptions) => void> = [];
    const nuxt: ManifestNuxt = {
      hook(name, callback) {
        events.push(`hook:${name}`);
        hooks.push(callback);
      },
      async ready() {
        events.push('ready');
        if (readyError) throw readyError;
        if (options !== undefined) for (const hook of hooks) hook(options);
      },
      async close() {
        events.push('close');
      },
    };
    return nuxt;
  };
  return { loadNuxt, events, loadedWith: () => loadedWith };
}

describe('writeThemeManifest', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'eldra-manifest-test-'));
    makeTheme(root);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('writes the plugin scan of the options theme-nuxt reports, and closes Nuxt', async () => {
    const options: EldraThemeOptions = {
      framework: 'nuxt',
      themeDir: root,
      customPages: [{ path: '/about', title: 'About' }],
    };
    const nuxt = fakeNuxt(options);

    const result = await writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt });

    expect(result.path).toBe(join(root, '.eldra', 'manifest.json'));
    const expected = scanThemeOptions(options, root).manifest;
    expect(expected).not.toBeNull();
    expect(readFileSync(result.path, 'utf8')).toBe(serializeManifest(expected!));
    expect(JSON.parse(readFileSync(result.path, 'utf8')).theme.framework).toBe('nuxt');
    // The hook is in place before the modules run, and Nuxt is closed afterwards.
    expect(nuxt.events).toEqual(['hook:eldra:theme-options', 'ready', 'close']);
    // No build, and theme-nuxt told to make no platform reads.
    expect(nuxt.loadedWith()).toEqual({
      cwd: root,
      dev: false,
      ready: false,
      overrides: { eldra: { manifestOnly: true } },
    });
  });

  it('writes to --out, relative to the theme', async () => {
    const nuxt = fakeNuxt({ framework: 'nuxt', themeDir: root });
    const result = await writeThemeManifest({
      themeDir: root,
      out: 'dist/manifest.json',
      loadNuxt: nuxt.loadNuxt,
    });
    expect(result.path).toBe(join(root, 'dist', 'manifest.json'));
    expect(existsSync(result.path)).toBe(true);
    expect(existsSync(join(root, '.eldra', 'manifest.json'))).toBe(false);
  });

  it('resolves declared values when it scans, as a build does', async () => {
    let calls = 0;
    const nuxt = fakeNuxt({
      framework: 'nuxt',
      themeDir: root,
      formSeeds: () => {
        calls += 1;
        return [];
      },
    });
    await writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt });
    expect(calls).toBe(1);
  });

  it('refuses when theme-nuxt never reports its options, and still closes Nuxt', async () => {
    const nuxt = fakeNuxt(undefined);
    await expect(writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt })).rejects.toThrow(
      ManifestError
    );
    await expect(writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt })).rejects.toThrow(
      /eldra:theme-options/
    );
    expect(nuxt.events.at(-1)).toBe('close');
    expect(existsSync(join(root, '.eldra', 'manifest.json'))).toBe(false);
  });

  it('closes Nuxt when loading the config fails', async () => {
    const nuxt = fakeNuxt(undefined, new Error('nuxt.config.ts: boom'));
    await expect(writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt })).rejects.toThrow(
      'nuxt.config.ts: boom'
    );
    expect(nuxt.events).toEqual(['hook:eldra:theme-options', 'ready', 'close']);
  });

  it('fails with the scan errors and writes nothing for an invalid theme', async () => {
    mkdirSync(join(root, 'blocks', 'hero'));
    writeFileSync(join(root, 'blocks', 'hero', 'block.json'), '{ "apiId": "hero" }');
    const nuxt = fakeNuxt({ framework: 'nuxt', themeDir: root });
    await expect(writeThemeManifest({ themeDir: root, loadNuxt: nuxt.loadNuxt })).rejects.toThrow(
      /^eldra theme validation failed:/
    );
    expect(existsSync(join(root, '.eldra', 'manifest.json'))).toBe(false);
  });

  it('says so when the directory is not a theme project', async () => {
    rmSync(join(root, 'package.json'));
    await expect(writeThemeManifest({ themeDir: root })).rejects.toThrow(/no package\.json in /);
  });

  it('fails, naming Nuxt, when the theme has none installed', async () => {
    // Our own message when `nuxt/kit` does not resolve from the theme; Nuxt's own when it does
    // (through pnpm's `NODE_PATH`, as under `pnpm exec`) but finds no Nuxt for the directory.
    await expect(writeThemeManifest({ themeDir: root })).rejects.toThrow(/nuxt/i);
  });
});
