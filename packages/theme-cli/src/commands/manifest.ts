import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanThemeOptions, serializeManifest } from '@eldrajs/vite-plugin-theme/scan';
import type { EldraThemeOptions } from '@eldrajs/vite-plugin-theme';

/**
 * The slice of a loaded Nuxt instance this command uses. Typed here rather than imported: this
 * package is framework-free, and the Nuxt it drives is the theme's own (`nuxt/kit`, resolved from
 * the theme directory), never a dependency of the CLI.
 */
export interface ManifestNuxt {
  hook(name: 'eldra:theme-options', callback: (options: EldraThemeOptions) => void): unknown;
  ready(): Promise<unknown>;
  close(): Promise<unknown>;
}

export type ManifestLoadNuxt = (options: {
  cwd: string;
  dev: boolean;
  ready: boolean;
  overrides: Record<string, unknown>;
}) => Promise<ManifestNuxt>;

export interface ManifestOptions {
  themeDir: string;
  /** Where to write the manifest; defaults to `<themeDir>/.eldra/manifest.json`. */
  out?: string;
  /** For tests: stands in for the theme's own `nuxt/kit` `loadNuxt`. */
  loadNuxt?: ManifestLoadNuxt;
}

export interface ManifestResult {
  path: string;
  blockCount: number;
  /** The theme's layout breakpoints, which its manifest does not have. */
  breakpoints: { tablet: number; normal: number };
}

export class ManifestError extends Error {
  override name = 'ManifestError';
}

/**
 * Writes the theme manifest a `nuxi generate` would emit, without building: loads the theme's
 * Nuxt config with `@eldrajs/theme-nuxt` in `manifestOnly` mode (no platform reads), takes the
 * options the module hands the Vite plugin from its `eldra:theme-options` hook, and runs the
 * plugin's own scan over them, with the previous `.eldra/manifest.json` as history.
 */
export async function writeThemeManifest(opts: ManifestOptions): Promise<ManifestResult> {
  const themeDir = resolve(opts.themeDir);
  const out = resolve(themeDir, opts.out ?? join('.eldra', 'manifest.json'));
  const loadNuxt = opts.loadNuxt ?? (await themeLoadNuxt(themeDir));

  let themeOptions: EldraThemeOptions | undefined;
  const nuxt = await loadNuxt({
    cwd: themeDir,
    dev: false,
    // Modules are installed by `ready()`, so the hook is registered before theme-nuxt calls it.
    ready: false,
    overrides: { eldra: { manifestOnly: true } },
  });
  try {
    nuxt.hook('eldra:theme-options', (options) => {
      themeOptions = options;
    });
    await nuxt.ready();
  } finally {
    await nuxt.close();
  }
  if (themeOptions === undefined) {
    throw new ManifestError(
      'manifest: @eldrajs/theme-nuxt did not report its theme options; is it in nuxt.config ' +
        'modules, at a version with the eldra:theme-options hook?'
    );
  }

  const scan = scanThemeOptions(themeOptions, themeOptions.themeDir ?? themeDir);
  if (scan.errors.length > 0 || scan.manifest === null) {
    throw new ManifestError(`eldra theme validation failed:\n  ${scan.errors.join('\n  ')}`);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, serializeManifest(scan.manifest));
  return {
    path: out,
    blockCount: scan.manifest.blocks.length,
    breakpoints: scan.breakpoints,
  };
}

/** `loadNuxt` from the theme's own Nuxt, which is what `nuxi generate` there would run. */
async function themeLoadNuxt(themeDir: string): Promise<ManifestLoadNuxt> {
  const packageJson = join(themeDir, 'package.json');
  if (!existsSync(packageJson)) {
    throw new ManifestError(`manifest: no package.json in ${themeDir}`);
  }
  let kitPath: string;
  try {
    kitPath = createRequire(packageJson).resolve('nuxt/kit');
  } catch {
    throw new ManifestError(
      `manifest: nuxt is not installed in ${themeDir}; the dry run loads the theme's own Nuxt ` +
        '(install its dependencies first)'
    );
  }
  const kit = (await import(pathToFileURL(kitPath).href)) as { loadNuxt?: unknown };
  if (typeof kit.loadNuxt !== 'function') {
    throw new ManifestError(`manifest: ${kitPath} exports no loadNuxt`);
  }
  return kit.loadNuxt as ManifestLoadNuxt;
}
