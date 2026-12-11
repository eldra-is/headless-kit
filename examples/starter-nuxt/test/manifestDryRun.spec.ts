import { execa } from 'execa';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORG_ID, startMockGateway, type MockGateway } from './support/mockGateway';

/**
 * **`eldra-theme manifest` writes exactly the manifest `nuxi generate` emits** (WS-1538).
 *
 * An Eldra Sandbox build of a newly connected theme has to install the theme's page schema, block
 * schemas and starting pages before the generate can read them, and those come from the manifest.
 * So the build gets the manifest first, from the dry run, has Eldra install it, and only then
 * generates. If the two manifests ever differ, what Eldra installed is not what the deploy of the
 * build then carries.
 *
 * The copy starts with no `.eldra/manifest.json`, as a theme's first build does, and goes through
 * the real order: the dry run writes the history file, then the generate reads it as its previous
 * manifest. Both run with gateway credentials, as they do in the build container; the dry run must
 * not have made a single request of its own.
 */

const templateDir = fileURLToPath(new URL('..', import.meta.url));
const nuxi = join(templateDir, 'node_modules', '.bin', 'nuxi');
// The CLI by package name, built (`dist/cli.js`), as `test/starter.spec.ts` runs it.
const cli = join(
  dirname(createRequire(import.meta.url).resolve('@eldrajs/theme-cli/package.json')),
  'dist',
  'cli.js'
);
const SKIPPED_FROM_COPY = new Set(['node_modules', '.nuxt', '.output', '.git', 'storybook-static']);

let gateway: MockGateway;
let scratch: string;
let root: string;
let dryRun: { exitCode: number | undefined; stdout: string; stderr: string; ms: number };
let dryManifest = '';
let generated: { exitCode: number | undefined; stdout: string; stderr: string };
let requestsDuringDryRun: string[] = [];
let builtByDryRun = false;

describe('eldra-theme manifest', () => {
  beforeAll(async () => {
    gateway = await startMockGateway();
    scratch = mkdtempSync(join(tmpdir(), 'eldra-manifest-dry-run-'));
    root = join(scratch, 'site');
    cpSync(templateDir, root, {
      recursive: true,
      filter: (source) => {
        const [first] = relative(templateDir, source).split(sep);
        return first === undefined || !SKIPPED_FROM_COPY.has(first);
      },
    });
    symlinkSync(join(templateDir, 'node_modules'), join(root, 'node_modules'), 'dir');
    rmSync(join(root, '.eldra', 'manifest.json'));
    rmSync(join(root, '.eldra', 'block-types.d.ts'), { force: true });

    const env = {
      ELDRA_GATEWAY_URL: gateway.url,
      ELDRA_ORG_ID: ORG_ID,
      ELDRA_BUILD_TARGET: 'preview',
    };
    const started = Date.now();
    const manifest = await execa('node', [cli, 'manifest'], {
      cwd: root,
      env,
      reject: false,
      timeout: 120_000,
    });
    dryRun = {
      exitCode: manifest.exitCode,
      stdout: manifest.stdout,
      stderr: manifest.stderr,
      ms: Date.now() - started,
    };
    requestsDuringDryRun = [...gateway.requests];
    const written = join(root, '.eldra', 'manifest.json');
    dryManifest = existsSync(written) ? readFileSync(written, 'utf8') : '';
    builtByDryRun = existsSync(join(root, '.output'));

    const run = await execa(nuxi, ['generate'], {
      cwd: root,
      env,
      reject: false,
      timeout: 600_000,
    });
    generated = { exitCode: run.exitCode, stdout: run.stdout, stderr: run.stderr };
  }, 900_000);

  afterAll(async () => {
    await gateway?.close();
    if (scratch !== undefined) rmSync(scratch, { recursive: true, force: true });
  });

  it('writes .eldra/manifest.json without a gateway request or a build', () => {
    expect(dryRun.exitCode, `${dryRun.stdout}\n${dryRun.stderr}`).toBe(0);
    expect(dryRun.stdout).toContain('40 blocks');
    expect(requestsDuringDryRun).toEqual([]);
    // No Vite build: nothing in `.output`.
    expect(builtByDryRun).toBe(false);
    // oxlint-disable-next-line no-console -- the dry run's wall clock, for the record
    console.info(`[manifest dry run] ${dryRun.ms} ms`);
  });

  it('is byte for byte the manifest nuxi generate emits after it', () => {
    expect(generated.exitCode, `${generated.stdout}\n${generated.stderr}`).toBe(0);
    expect(dryManifest).not.toBe('');
    expect(readFileSync(join(root, '.output', 'public', '.eldra', 'manifest.json'), 'utf8')).toBe(
      dryManifest
    );
    expect(readFileSync(join(root, '.eldra', 'manifest.json'), 'utf8')).toBe(dryManifest);
  });

  it('is the manifest this starter tracks, seeds and all', () => {
    expect(dryManifest).toBe(readFileSync(join(templateDir, '.eldra', 'manifest.json'), 'utf8'));
    const parsed = JSON.parse(dryManifest) as {
      templates?: unknown[];
      pageSeeds?: unknown[];
      formSeeds?: unknown[];
      templateRoles?: unknown;
      theme?: { framework?: string };
    };
    expect(parsed.theme?.framework).toBe('nuxt');
    expect(parsed.templates?.length).toBeGreaterThan(0);
    expect(parsed.pageSeeds?.length).toBeGreaterThan(0);
    expect(parsed.formSeeds?.length).toBeGreaterThan(0);
    expect(parsed.templateRoles).toBeDefined();
  });
});
