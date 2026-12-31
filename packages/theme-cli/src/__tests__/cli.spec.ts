import {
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
import { fileURLToPath } from 'node:url';
import { scanTheme } from '@eldrajs/vite-plugin-theme/scan';
import { execa } from 'execa';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scaffoldBlock } from '../index';
import { startMockDeployApi, type MockDeployApi } from './mockDeployApi';
import { startMockGateway, type MockGateway } from './mockGateway';

const MANIFEST = JSON.stringify({
  manifestVersion: 2,
  theme: {
    id: 'test-theme',
    name: 'test-theme',
    version: '0.0.1',
    framework: 'nuxt',
    sdk: { core: '0.1.0', vitePlugin: '0.1.0' },
  },
  blocks: [],
  routes: [],
  tokens: { colors: {}, fonts: {}, spacing: {} },
});

interface ThemePackage {
  name: string;
  packageManager: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  eldra: { themeId: string; defaultLocale: string };
}

const CLI = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
const KIT = fileURLToPath(new URL('../../../..', import.meta.url));
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const kitVersion = (directory: string): string =>
  readJson<{ version: string }>(join(KIT, 'packages', directory, 'package.json')).version;
const run = (args: string[], cwd: string, env: Record<string, string> = {}) =>
  execa('node', [CLI, ...args], { cwd, env, reject: false });

/** citty's help goes through a logger that says nothing when it believes it runs in a test. */
const helpOf = async (command: string[]): Promise<string> => {
  const { stdout } = await run([...command, '--help'], KIT, { NODE_ENV: '', TEST: '', VITEST: '' });
  return stdout;
};

describe('eldra-theme CLI', () => {
  let dir: string;
  let deployApi: MockDeployApi | null;
  let gateway: MockGateway | null;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'eldra-cli-'));
    deployApi = null;
    gateway = null;
  });

  afterEach(async () => {
    await deployApi?.close();
    await gateway?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('init copies the starter into an empty directory and refuses a non-empty target', async () => {
    const target = join(dir, 'theme');
    const initialized = await run(['init', target], dir);
    expect(initialized.exitCode).toBe(0);
    expect(existsSync(join(target, 'package.json'))).toBe(true);
    const repeated = await run(['init', target], dir);
    expect(repeated.exitCode).toBe(1);
    expect(repeated.stderr).toContain('is not empty');
  });

  it('init writes the versions of the packages beside it, never a workspace: range', async () => {
    const target = join(dir, 'theme');
    expect((await run(['init', target], dir)).exitCode).toBe(0);
    const pkg = readJson<ThemePackage>(join(target, 'package.json'));
    const eldra = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }).filter(([name]) =>
      name.startsWith('@eldrajs/')
    );
    expect(eldra.length).toBeGreaterThan(5);
    for (const [name, range] of eldra) {
      expect(range, name).toBe(`^${kitVersion(name.replace('@eldrajs/', ''))}`);
    }
    expect(pkg.packageManager).toBe(
      readJson<ThemePackage>(join(KIT, 'package.json')).packageManager
    );
  });

  it('init pins its own version in every deploy pipeline', async () => {
    const target = join(dir, 'theme');
    await run(['init', target], dir);
    for (const file of [
      '.github/workflows/eldra-deploy.yml',
      '.gitlab-ci.yml',
      'bitbucket-pipelines.yml',
    ]) {
      const text = readFileSync(join(target, file), 'utf8');
      expect(text, file).toContain(
        `npx --yes @eldrajs/theme-cli@${kitVersion('theme-cli')} deploy`
      );
      expect(text, file).not.toContain('theme-cli@latest');
    }
  });

  it('init names the theme after its directory, or as told', async () => {
    const named = join(dir, 'Blómabúð Þóru 2');
    expect((await run(['init', named], dir)).exitCode).toBe(0);
    const pkg = readJson<ThemePackage>(join(named, 'package.json'));
    expect(pkg.name).toBe('blomabud-thoru-2');
    expect(pkg.eldra).toEqual({ themeId: 'blomabud-thoru-2', defaultLocale: 'en-US' });
    expect(readJson<{ theme: object }>(join(named, '.eldra/manifest.json')).theme).toMatchObject({
      id: 'blomabud-thoru-2',
      name: 'blomabud-thoru-2',
    });

    const told = join(dir, 'web');
    const result = await run(['init', told, '--theme-id', 'flowers', '--locale', 'is-IS'], dir);
    expect(result.stdout).toContain('id "flowers"');
    expect(readJson<ThemePackage>(join(told, 'package.json')).eldra).toEqual({
      themeId: 'flowers',
      defaultLocale: 'is-IS',
    });
    expect((await run(['validate'], told)).exitCode).toBe(0);
  });

  it.each([
    ['catalog', [], 'pass --theme-id'],
    ['123', [], 'pass --theme-id'],
    ['theme', ['--theme-id', 'My Theme'], 'not a valid theme id'],
    ['theme', ['--locale', 'de-DE'], 'en-US or is-IS'],
  ])('init %s %j is refused before anything is written', async (name, args, message) => {
    const result = await run(['init', join(dir, name), ...args], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(message);
    expect(existsSync(join(dir, name))).toBe(false);
  });

  it('init keeps build output and secrets out of a first commit, and .eldra in it', async () => {
    const target = join(dir, 'theme');
    await run(['init', target], dir);
    await execa('git', ['init', '--quiet'], { cwd: target });
    writeFileSync(join(target, '.env'), 'ELDRA_BUILD_TOKEN=secret');
    for (const output of ['node_modules/a', '.nuxt', '.output/public']) {
      mkdirSync(join(target, output), { recursive: true });
      writeFileSync(join(target, output, 'x.js'), '');
    }
    // What `nuxi generate` leaves: a link, which `dist/` would not match.
    symlinkSync(join(target, '.output/public'), join(target, 'dist'));
    await execa('git', ['add', '.'], { cwd: target });
    const { stdout } = await execa('git', ['ls-files'], { cwd: target });
    const files = stdout.split('\n');
    expect(files.filter((file) => /^(node_modules|\.nuxt|\.output|dist|\.env)/.test(file))).toEqual(
      []
    );
    expect(files).toEqual(
      expect.arrayContaining(['.gitignore', '.eldra/manifest.json', '.eldra/block-types.d.ts'])
    );
  });

  it("init inside a pnpm workspace leaves pnpm-workspace.yaml to the workspace's root", async () => {
    const alone = join(dir, 'alone');
    await run(['init', alone], dir);
    expect(existsSync(join(alone, 'pnpm-workspace.yaml'))).toBe(true);

    writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'packages: [apps/*]\n');
    const target = join(dir, 'apps', 'web');
    const result = await run(['init', target], dir);
    expect(result.stdout).toContain('inside the pnpm workspace');
    expect(existsSync(join(target, 'pnpm-workspace.yaml'))).toBe(false);
  });

  it.each([
    [['init']],
    [['validate']],
    [['manifest']],
    [['types']],
    [['deploy']],
    [['scaffold', 'block']],
  ])('%j --help names the command, not the path of the script', async (command) => {
    const help = await helpOf(command);
    expect(help).toContain(`${command.join(' ')} [OPTIONS]`);
    expect(help).not.toContain('cli.js');
  });

  it('validate --help says what --remote does', async () => {
    expect(await helpOf(['validate'])).toMatch(/--remote`?\s+check field types/);
  });

  it('validate warns once about blocks without a preview picture, and passes', async () => {
    writeThemePackage(dir);
    await run(['scaffold', 'block', 'promo'], dir);
    await run(['scaffold', 'block', 'banner'], dir);
    const missing = await run(['validate'], dir);
    expect(missing.exitCode).toBe(0);
    expect(missing.stderr.match(/no preview picture/g)).toHaveLength(1);
    expect(missing.stderr).toMatch(/for (promo, banner|banner, promo):/);

    for (const block of ['promo', 'banner'])
      writeFileSync(join(dir, 'blocks', block, 'preview.png'), 'png');
    expect((await run(['validate'], dir)).stderr).not.toContain('preview picture');
  });

  it('scaffold block writes a valid block and validate accepts it', async () => {
    writeThemePackage(dir);
    const scaffolded = await run(['scaffold', 'block', 'promo-banner'], dir);
    expect(scaffolded.exitCode).toBe(0);
    for (const file of ['block.json', 'Block.vue', 'mock.json']) {
      expect(existsSync(join(dir, 'blocks', 'promo-banner', file))).toBe(true);
    }
    const block = JSON.parse(
      readFileSync(join(dir, 'blocks', 'promo-banner', 'block.json'), 'utf8')
    ) as {
      apiId: string;
      version: number;
    };
    expect(block).toMatchObject({ apiId: 'promo-banner', version: 1 });

    const validated = await run(['validate'], dir);
    expect(validated.exitCode).toBe(0);
    expect(validated.stdout).toContain('1 block valid');
  });

  it('scaffoldBlock exposes a deterministic programmatic API and rejects unsafe ids', () => {
    writeThemePackage(dir);
    expect(scaffoldBlock({ themeDir: dir, apiId: 'cta' }).created).toHaveLength(3);
    expect(() => scaffoldBlock({ themeDir: dir, apiId: 'Bad Id' })).toThrow(/apiId/);
    expect(() => scaffoldBlock({ themeDir: dir, apiId: 'cta' })).toThrow(/already exists/);
  });

  it('validate exits 1 naming eldra.themeId when the theme does not declare one', async () => {
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'tmp-theme', version: '0.0.1' })
    );
    mkdirSync(join(dir, 'blocks'), { recursive: true });
    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('package.json: eldra.themeId — required');
  });

  it('validate exits 1 for an invalid eldra.themeId', async () => {
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'tmp-theme', version: '0.0.1', eldra: { themeId: 'Tmp Theme' } })
    );
    mkdirSync(join(dir, 'blocks'), { recursive: true });
    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('package.json: eldra.themeId');
  });

  it('validate exits 1 with a precise scanner error', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'broken' });
    const path = join(dir, 'blocks', 'broken', 'block.json');
    const block = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    block.fields = [];
    writeFileSync(path, `${JSON.stringify(block)}\n`);

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('blocks/broken/block.json: fields');
  });

  // `validate` runs the same scanner the Vite plugin does
  // (`@eldrajs/vite-plugin-theme/scan`), so these two only prove the relation
  // rule reaches the CLI — the rule's own cases live in that package's tests.
  it('validate accepts a reference field targeting catalog collections', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'product-carousel',
      fields: [
        {
          fieldId: 'sourceCollection',
          name: 'Collection',
          type: 'reference',
          relation: { allowCollections: true },
        },
      ],
    });

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('1 block valid');
  });

  it('validate rejects a relation that names no target', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'product-carousel',
      fields: [
        { fieldId: 'sourceCollection', name: 'Collection', type: 'reference', relation: {} },
      ],
    });

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      'relation requires one of allowedTagIds, allowProducts or allowCollections'
    );
  });

  // Same reasoning as the two above: the `showWhen` grammar's own cases live in
  // `vite-plugin-theme`'s tests; this only proves its refusals reach the CLI.
  it('validate rejects a showWhen naming a field that is not a sibling', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'product-carousel',
      fields: [
        { fieldId: 'heading', name: 'Heading', type: 'string' },
        {
          fieldId: 'sourceHandle',
          name: 'Collection handle',
          type: 'string',
          showWhen: { field: 'variant', in: ['collection'] },
        },
      ],
    });

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      'fields[1].showWhen.field — references unknown sibling "variant"'
    );
  });

  it('validate rejects defaults on field types that CMS does not support', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'cta',
      fields: [
        {
          fieldId: 'variant',
          name: 'Variant',
          type: 'select',
          default: 'primary',
          metadata: { options: ['primary', 'subtle'] },
        },
      ],
    });

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('fields[0].default — type "select" does not support defaults');
  });

  it('validate requires a version bump for a storage-incompatible field change against local history', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'promo' });
    const previous = scanTheme({ themeDir: dir }).manifest!;
    mkdirSync(join(dir, '.eldra'), { recursive: true });
    writeFileSync(join(dir, '.eldra', 'manifest.json'), JSON.stringify(previous));

    const path = join(dir, 'blocks', 'promo', 'block.json');
    const block = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    block.fields = [
      {
        fieldId: 'title',
        name: 'Title',
        type: 'text',
        isTitle: true,
        localized: true,
        validators: { required: true },
      },
    ];
    writeFileSync(path, `${JSON.stringify(block)}\n`);

    const withoutBump = await run(['validate'], dir);
    expect(withoutBump.exitCode).toBe(1);
    expect(withoutBump.stderr).toContain(
      'blocks/promo/block.json: field title changed type (string → text); bump "version" to 2 so Core retires the previous content'
    );

    block.version = 2;
    writeFileSync(path, `${JSON.stringify(block)}\n`);
    const withBump = await run(['validate'], dir);
    expect(withBump.exitCode).toBe(0);
    expect(withBump.stdout).toContain('1 block valid');
  });

  it('validate skips the local-history check when .eldra/manifest.json is absent', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'promo' });
    const path = join(dir, 'blocks', 'promo', 'block.json');
    const block = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    block.fields = [
      {
        fieldId: 'title',
        name: 'Title',
        type: 'text',
        isTitle: true,
        localized: true,
        validators: { required: true },
      },
    ];
    writeFileSync(path, `${JSON.stringify(block)}\n`);

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(0);
  });

  // `validate` runs the same scanner the Vite plugin does
  // (`@eldrajs/vite-plugin-theme/scan`), so this only proves the message
  // catalogue's errors reach the CLI — the rule's own cases live in that
  // package's tests.
  it('validate reports an invalid i18n/<tag>.json message key', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'hero' });
    mkdirSync(join(dir, 'i18n'), { recursive: true });
    writeFileSync(join(dir, 'i18n', 'en-US.json'), JSON.stringify({ Header: { menu: 'Menu' } }));

    const result = await run(['validate'], dir);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('i18n/en-US.json: "Header.menu" — key must match');
  });

  it('validate --remote warns and uses the bundled list when the endpoint is unavailable', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'hero' });
    gateway = await startMockGateway({ fieldTypes: null });

    const result = await run(['validate', '--remote'], dir, gatewayEnv(gateway.url));
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain('remote field-type check unavailable');
  });

  it('validate --remote rejects a field type absent from the remote registry', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'odd',
      fields: [{ fieldId: 'projection', name: 'Projection', type: 'holo-projection' }],
    });
    gateway = await startMockGateway({ fieldTypes: ['string', 'text'] });

    const result = await run(['validate', '--remote'], dir, gatewayEnv(gateway.url));
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('unknown field type "holo-projection"');
  });

  it('types fetches definitions with X-Org-Id and supports schema/output flags', async () => {
    gateway = await startMockGateway({ dts: 'export interface CMSPage { title: string }' });
    const orgId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    const result = await run(
      ['types', '--schemas', 'page,hero', '--out', 'generated/eldra.d.ts'],
      dir,
      { ELDRA_GATEWAY_URL: gateway.url, ELDRA_ORG_ID: orgId }
    );

    expect(result.exitCode).toBe(0);
    expect(readFileSync(join(dir, 'generated', 'eldra.d.ts'), 'utf8')).toContain('CMSPage');
    expect(gateway.lastOrgId).toBe(orgId);
    const requestUrl = new URL(gateway.lastRequestUrl!, gateway.url);
    expect(requestUrl.searchParams.get('schemas')).toBe('page,hero');
    expect(requestUrl.searchParams.get('moduleName')).toBe('Eldra');
    expect(requestUrl.searchParams.get('sdkAugmentation')).toBe('true');
  });

  it('types writes the SDK augmentation the server emits through unchanged', async () => {
    const dts =
      'export interface EldraProductExtensions_ {\n  "clothing"?: ClothingData<0>;\n}\n' +
      "declare module '@eldrajs/sdk' {\n  interface EldraProductExtensions extends EldraProductExtensions_ {}\n}\n";
    gateway = await startMockGateway({ dts });
    const result = await run(['types', '--out', 'generated/eldra.d.ts'], dir, {
      ELDRA_GATEWAY_URL: gateway.url,
      ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    });

    expect(result.exitCode).toBe(0);
    expect(readFileSync(join(dir, 'generated', 'eldra.d.ts'), 'utf8')).toBe(dts);
  });

  it('types --no-sdk-augmentation does not ask the gateway for the SDK augmentation', async () => {
    gateway = await startMockGateway({ dts: 'export interface CMSPage { title: string }' });
    const result = await run(['types', '--no-sdk-augmentation'], dir, {
      ELDRA_GATEWAY_URL: gateway.url,
      ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    });

    expect(result.exitCode).toBe(0);
    const requestUrl = new URL(gateway.lastRequestUrl!, gateway.url);
    expect(requestUrl.searchParams.has('sdkAugmentation')).toBe(false);
    expect(requestUrl.searchParams.get('moduleName')).toBe('Eldra');
  });

  it('types --blocks writes .eldra/block-types.d.ts from block.json with no gateway', async () => {
    writeThemePackage(dir);
    scaffoldBlock({
      themeDir: dir,
      apiId: 'hero',
      fields: [
        {
          fieldId: 'heading',
          name: 'Heading',
          type: 'string',
          validators: { required: true },
        },
      ],
    });

    const result = await run(['types', '--blocks'], dir);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(join(dir, '.eldra', 'block-types.d.ts'));
    const written = readFileSync(join(dir, '.eldra', 'block-types.d.ts'), 'utf8');
    expect(written).toContain('// generated by @eldrajs/vite-plugin-theme — do not edit');
    expect(written).toContain('hero: {');
    expect(written).toContain('heading: string;');
  });

  it('types --blocks emits a MessageKey union from i18n/<tag>.json when the theme ships messages', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'hero' });
    mkdirSync(join(dir, 'i18n'), { recursive: true });
    writeFileSync(
      join(dir, 'i18n', 'en-US.json'),
      JSON.stringify({ header: { menu: 'Menu' }, cart: { empty: { title: 'Empty' } } })
    );
    writeFileSync(join(dir, 'i18n', 'is-IS.json'), JSON.stringify({ header: { menu: 'Valmynd' } }));

    const result = await run(['types', '--blocks'], dir);

    expect(result.exitCode).toBe(0);
    const written = readFileSync(join(dir, '.eldra', 'block-types.d.ts'), 'utf8');
    expect(written).toContain("type MessageKey = 'cart.empty.title' | 'header.menu';");
  });

  it('types --blocks exits 1 with a scanner error and writes nothing', async () => {
    writeThemePackage(dir);
    scaffoldBlock({ themeDir: dir, apiId: 'broken' });
    const path = join(dir, 'blocks', 'broken', 'block.json');
    const block = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    block.fields = [];
    writeFileSync(path, `${JSON.stringify(block)}\n`);

    const result = await run(['types', '--blocks'], dir);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('blocks/broken/block.json: fields');
    expect(existsSync(join(dir, '.eldra', 'block-types.d.ts'))).toBe(false);
  });

  it('deploy keeps the CLI process alive through upload and polling', async () => {
    const buildDir = join(dir, '.output', 'public');
    mkdirSync(join(buildDir, '.eldra'), { recursive: true });
    writeFileSync(join(buildDir, 'index.html'), '<!doctype html><h1>site</h1>');
    writeFileSync(join(buildDir, '.eldra', 'manifest.json'), MANIFEST);
    deployApi = await startMockDeployApi({
      statuses: ['QUEUED', 'SUCCESS'],
      previewUrl: 'https://theme.pages.dev',
    });

    const result = await run(['deploy'], dir, {
      ELDRA_API_URL: deployApi.url,
      ELDRA_DEPLOY_TOKEN: 'tok-cli',
      ELDRA_DEPLOY_POLL_INTERVAL_MS: '1',
    });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('deployed: https://theme.pages.dev');
    expect(deployApi.posts).toHaveLength(1);
    expect(deployApi.posts[0]!.auth).toBe('Bearer tok-cli');
    expect(deployApi.getCount).toBe(2);
  });
});

function writeThemePackage(dir: string): void {
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'tmp-theme', version: '0.0.1', eldra: { themeId: 'tmp-theme' } })
  );
}

function gatewayEnv(url: string): Record<string, string> {
  return {
    ELDRA_GATEWAY_URL: url,
    ELDRA_ORG_ID: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  };
}
