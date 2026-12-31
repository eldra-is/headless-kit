#!/usr/bin/env node
// Packs a site template into the npm package Core offers it from: `package.json` (its description),
// `picture.webp`, `manifest.json`, `demo/` when it has demo data, and `theme.tar.gz`, the theme as a
// project of its own with a lockfile. The project is an archive in the archive because npm leaves
// lockfiles and dotfiles out.
//
//   node scripts/pack-template.mjs <id> [--out <dir>] [--local]
//
// Before it answers, the packed file itself is unpacked in an empty directory and built the way
// Eldra's build servers do: a frozen install, `eldra-theme validate` and `manifest`, and a real
// `nuxi generate`, against the starter's mock gateway.
//
// A release waits for the kit versions it names to be on npm. `--local` takes them from this
// workspace's dist (build first), carries them inside the project and does not wait: for trying a
// template, never for publishing.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { prepareTemplate } from '../packages/theme-cli/src/templateSetup.mjs';
import { fillPhotos } from './lib/demoFormat.mjs';
import { buildDemoSeeds, photoIds, scanSeeds, serializeSeeds } from './lib/demoSeeds.mjs';
import {
  packWorkspace,
  readJson,
  ROOT,
  run,
  useLocalPackages,
  writeJson,
} from './lib/localPackages.mjs';
import { startStarterGateway } from './lib/starterGateway.mjs';
import {
  archiveErrors,
  buildDependenciesOnly,
  copiedIntoTemplate,
  patchRefusals,
  publishedPackage,
} from './lib/templateFormat.mjs';
import { readTemplate } from './lib/templates.mjs';

const REGISTRY = 'https://registry.npmjs.org';
const WAIT_MS = 45 * 60_000;
/** What Core and the build servers take (site-deploy-worker `src/build/template.ts`). */
const MAX_PACKAGE_BYTES = 20 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: '.' }, local: { type: 'boolean', default: false } },
});
const [id] = positionals;
const tar = createRequire(join(ROOT, 'packages/theme-cli/package.json'))('tar');

const work = realpathSync(mkdtempSync(join(tmpdir(), 'headless-kit-template-')));
try {
  await main();
} catch (error) {
  console.error(error.stdout ?? '', error.stderr ?? '', error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}

async function main() {
  if (id === undefined) throw new Error('usage: pack-template.mjs <id> [--out <dir>] [--local]');
  const { dir, themeDir, pkg, errors } = readTemplate(id);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  const { themeId } = pkg.eldra.template;
  const commit = kitCommit();
  const out = resolve(options.out);
  mkdirSync(out, { recursive: true });

  const project = join(work, 'project');
  cpSync(themeDir, project, {
    recursive: true,
    filter: (path) => path === themeDir || copiedIntoTemplate(relative(themeDir, path)),
  });
  prepareTemplate(project, ROOT);
  const projectPackage = buildDependenciesOnly(readJson(join(project, 'package.json')));
  projectPackage.name = themeId;
  projectPackage.version = pkg.version;
  projectPackage.eldra.themeId = themeId;
  writeJson(join(project, 'package.json'), projectPackage);
  // A page once in the shop's own currency; the site's router writes it in the visitor's.
  writeFileSync(join(project, '.nuxtrc'), 'eldra.currencyPages=router\n');

  const kit = Object.entries({
    ...projectPackage.dependencies,
    ...projectPackage.devDependencies,
  }).filter(([name]) => name.startsWith('@eldrajs/'));
  if (options.local) {
    const kitDir = join(work, 'kit');
    mkdirSync(kitDir);
    const packed = packWorkspace(kitDir);
    await withoutStarter(packed.get('@eldrajs/theme-cli').tarball);
    useLocalPackages(project, packed);
  } else {
    for (const [name, version] of kit) await published(name, version);
  }

  run('pnpm', ['install', '--no-frozen-lockfile'], project);
  const lockfile = readFileSync(join(project, 'pnpm-lock.yaml'), 'utf8');
  if (!options.local)
    assert.doesNotMatch(lockfile, /\b(file|link):[./]/, 'the lockfile names a local file');
  console.log(`project: ${kit.length} kit packages, lockfile resolved`);

  run('pnpm', ['exec', 'eldra-theme', 'manifest'], project);
  const manifest = readFileSync(join(project, '.eldra', 'manifest.json'));
  assert(manifest.length <= MAX_MANIFEST_BYTES, 'the manifest is larger than 2 MB');
  assert.equal(JSON.parse(manifest).theme.id, themeId);
  await assertPatchIsAFix(pkg, JSON.parse(manifest));

  const staged = join(work, 'package');
  mkdirSync(staged);
  writeJson(join(staged, 'package.json'), publishedPackage(pkg, commit));
  writeFileSync(join(staged, 'manifest.json'), manifest);
  for (const file of ['picture.webp', 'README.md', 'CHANGELOG.md', 'LICENSE']) {
    copyFileSync(join(dir, file), join(staged, file));
  }
  if (existsSync(join(dir, 'demo')))
    await stageDemo(join(dir, 'demo'), join(staged, 'demo'), themeDir);
  await archive(project, join(staged, 'theme.tar.gz'), commit);

  const [{ filename }] = JSON.parse(
    run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work], staged)
  );
  const tarball = join(work, filename);
  const size = readFileSync(tarball).length;
  assert(size <= MAX_PACKAGE_BYTES, `${filename} is larger than 20 MB`);

  await prove(tarball, manifest);
  copyFileSync(tarball, join(out, filename));
  console.log(`${join(out, filename)} (${(size / 1024 / 1024).toFixed(1)} MB)`);
}

/** The commit the package is made from, which Core names in the build. */
function kitCommit() {
  const commit = run('git', ['rev-parse', 'HEAD'], ROOT).trim();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`"${commit}" is not a full git commit`);
  if (!options.local && run('git', ['status', '--porcelain'], ROOT).trim() !== '') {
    throw new Error('there are uncommitted changes, so no commit says what would be packed');
  }
  return commit;
}

/** The demo data as Core reads it, once its seeds pass the theme's own scan with and without photos. */
async function stageDemo(from, to, themeDir) {
  const catalog = readJson(join(from, 'catalog.json'));
  const written = readFileSync(join(from, 'seeds.json'), 'utf8');
  if (serializeSeeds(await buildDemoSeeds(id)) !== written) {
    throw new Error(`demo/seeds.json is old: node scripts/build-demo-seeds.mjs ${id}`);
  }
  for (const ids of [photoIds(catalog), {}]) {
    const errors = scanSeeds(themeDir, fillPhotos(JSON.parse(written), ids));
    if (errors.length > 0) throw new Error(`demo/seeds.json: ${errors.join('\n')}`);
  }
  mkdirSync(to);
  for (const name of ['catalog.json', 'seeds.json', 'CREDITS.md', 'images']) {
    cpSync(join(from, name), join(to, name), { recursive: true });
  }
  console.log(`demo: ${catalog.products.length} products, seeds pass the theme's scan`);
}

/** Takes the starter out of a packed theme-cli: it is most of its size, and a build never runs `init`. */
async function withoutStarter(tarball) {
  const cwd = join(work, 'theme-cli');
  mkdirSync(cwd);
  await tar.extract({ file: tarball, cwd });
  rmSync(join(cwd, 'package', 'template'), { recursive: true });
  await tar.create({ file: tarball, cwd, gzip: true, portable: true }, ['package']);
}

/** Waits until npm answers this version: one released a moment ago takes a while to show. */
async function published(name, version) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const response = await fetch(`${REGISTRY}/${name}/${version}`);
    if (response.ok) return;
    if (response.status !== 404) throw new Error(`${name}: npm answered ${response.status}`);
    if (Date.now() > deadline) throw new Error(`${name}@${version} is not on npm`);
    console.log(`waiting for ${name}@${version} on npm`);
    await new Promise((done) => setTimeout(done, 30_000));
  }
}

/** A patch release rolls out by itself, so it is held against the version before it. */
async function assertPatchIsAFix(pkg, manifest) {
  const [major, minor, patch] = pkg.version.split('.').map(Number);
  if (options.local || patch === 0) return;
  const response = await fetch(`${REGISTRY}/${pkg.name}`);
  if (!response.ok) throw new Error(`${pkg.name}: npm answered ${response.status}`);
  const before = Object.keys((await response.json()).versions)
    .filter((version) => version.startsWith(`${major}.${minor}.`))
    .map((version) => Number(version.split('.')[2]))
    .filter((candidate) => candidate < patch);
  if (before.length === 0) return;
  const previous = `${major}.${minor}.${Math.max(...before)}`;
  const target = join(work, 'previous');
  mkdirSync(target);
  run(
    'npm',
    ['pack', `${pkg.name}@${previous}`, '--ignore-scripts', '--pack-destination', target],
    work
  );
  const file = `${pkg.name.replace('@', '').replace('/', '-')}-${previous}.tgz`;
  await tar.extract({ file: join(target, file), cwd: target });
  const refusals = patchRefusals(readJson(join(target, 'package', 'manifest.json')), manifest);
  if (refusals.length > 0) {
    throw new Error(
      `${pkg.version} is a patch, which reaches every shop by itself, but since ${previous}: ` +
        `${refusals.join(', ')}. Release a minor version.`
    );
  }
}

/** The project at the archive's root, with the commit's date so a second packing is the same file. */
async function archive(project, file, commit) {
  await tar.create(
    {
      cwd: project,
      file,
      gzip: { level: 9 },
      portable: true,
      mtime: new Date(run('git', ['show', '-s', '--format=%cI', commit], ROOT).trim()),
      filter: (path) => copiedIntoTemplate(path) && !path.startsWith('.eldra/web-studio'),
    },
    readdirSync(project)
      .filter((name) => copiedIntoTemplate(name))
      .sort()
  );
  const entries = [];
  await tar.list({
    file,
    onReadEntry: ({ path, type, size }) => entries.push({ path, type, size }),
  });
  const errors = archiveErrors(entries);
  if (errors.length > 0) throw new Error(`theme.tar.gz: ${errors.join(', ')}`);
}

/** Builds the packed file as Eldra's build servers do, from nothing but the file itself. */
async function prove(tarball, manifest) {
  const unpacked = join(work, 'proof');
  const project = join(unpacked, 'src');
  mkdirSync(project, { recursive: true });
  await tar.extract({ file: tarball, cwd: unpacked });
  const root = join(unpacked, 'package');
  for (const file of ['package.json', 'picture.webp', 'manifest.json', 'theme.tar.gz']) {
    assert(existsSync(join(root, file)), `${file} is missing from the package`);
  }
  await tar.extract({ file: join(root, 'theme.tar.gz'), cwd: project });

  run('pnpm', ['install', '--frozen-lockfile'], project);
  console.log('proof: frozen install ok');
  console.log(`proof: ${run('pnpm', ['exec', 'eldra-theme', 'validate'], project).trim()}`);
  run('pnpm', ['exec', 'eldra-theme', 'manifest'], project);
  assert(
    readFileSync(join(project, '.eldra', 'manifest.json')).equals(manifest),
    'the project writes another manifest than the package has'
  );
  console.log('proof: manifest is the same');

  const { source } = readTemplate(id).pkg.eldra.template;
  const gateway = await startStarterGateway(resolve(ROOT, 'templates', id, source));
  try {
    // The gateway answers in this process, so the build may not block it.
    await promisify(execFile)('pnpm', ['run', 'generate'], {
      cwd: project,
      maxBuffer: 64 * 1024 * 1024,
      env: {
        ...process.env,
        CI: 'true',
        ELDRA_GATEWAY_URL: gateway.url,
        ELDRA_ORG_ID: gateway.orgId,
        ELDRA_SITE_ID: '7d3f1c52-0000-4000-8000-000000000001',
        ELDRA_SITE_URL: 'https://shop.example.com',
        ELDRA_STUDIO_ORIGIN: 'https://eldra.app',
        ELDRA_SAME_ORIGIN_API: 'on',
      },
    });
  } finally {
    await gateway.close();
  }
  const page = (path) =>
    readFileSync(join(project, '.output', 'public', path, 'index.html'), 'utf8');
  for (const path of ['.', gateway.productPath]) {
    const html = page(path);
    assert.match(html, /<main id="main"/, `${path} has no main`);
    assert.match(html, /data-eldra-block/, `${path} draws no block`);
    assert.doesNotMatch(html, /data-eldra-invalid-layout/, `${path} has a layout it cannot draw`);
  }
  assert.doesNotMatch(page('.'), /data-eldra-missing-block/, 'a block is missing');
  const built = join(project, '.output', 'public');
  assert(existsSync(join(built, '.eldra', 'manifest.json')), 'the build has no manifest');
  console.log('proof: generate ok');
}
