import assert from 'node:assert/strict';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareTemplate } from '../../packages/theme-cli/src/templateSetup.mjs';
import { fillPhotos } from './demoFormat.mjs';
import { buildDemoSeeds, photoIds, scanSeeds, serializeSeeds } from './demoSeeds.mjs';
import {
  packWorkspace,
  readJson,
  ROOT,
  run,
  useLocalPackages,
  writeJson,
} from './localPackages.mjs';
import { startThemeGateway } from './themeGateway.mjs';
import { buildDependenciesOnly, copiedIntoTemplate, publishedTemplate } from './templateFormat.mjs';
import { assertPatchIsAFix, generate } from './templateRelease.mjs';
import { assertArchiveSize, commitFolder, gitIn, openCommit } from './templatesGit.mjs';
import { writtenFiles } from './templates.mjs';

// What a published version of a site template is made of (`packTemplate`): its description with the
// kit commit and the breakpoints, its picture, manifest and demo data, and in `theme/` the theme as a
// project of its own with a lockfile, ready to build.

const REGISTRY = 'https://registry.npmjs.org';
const WAIT_MS = 45 * 60_000;
const tar = createRequire(join(ROOT, 'packages/theme-cli/package.json'))('tar');

/**
 * Packs one template from this commit, as the orphan commit it is published as, and proves it.
 * `local` is this commit's kit packages (`localKit`), taken in place of npm's.
 */
export async function packTemplate(entry, { git, commit, published, work, local }) {
  const { id, dir, themeDir, template } = entry;
  const { themeId, version } = template;
  const project = join(work, 'project');
  cpSync(themeDir, project, {
    recursive: true,
    filter: (path) => path === themeDir || copiedIntoTemplate(relative(themeDir, path)),
  });
  prepareTemplate(project, ROOT);
  const projectPackage = buildDependenciesOnly(readJson(join(project, 'package.json')));
  projectPackage.name = themeId;
  projectPackage.version = version;
  projectPackage.eldra.themeId = themeId;
  writeJson(join(project, 'package.json'), projectPackage);
  // A page once in the shop's own currency; the site's router writes it in the visitor's.
  writeFileSync(join(project, '.nuxtrc'), 'eldra.currencyPages=router\n');

  const kit = Object.entries({
    ...projectPackage.dependencies,
    ...projectPackage.devDependencies,
  }).filter(([name]) => name.startsWith('@eldrajs/'));
  if (local) useLocalPackages(project, local);
  else for (const [name, wanted] of kit) await onNpm(name, wanted);

  run('pnpm', ['install', '--no-frozen-lockfile'], project);
  const lockfile = readFileSync(join(project, 'pnpm-lock.yaml'), 'utf8');
  if (!local)
    assert.doesNotMatch(lockfile, /\b(file|link):[./]/, 'the lockfile names a local file');
  console.log(`${id}: ${kit.length} kit packages, lockfile resolved`);

  run('pnpm', ['exec', 'eldra-theme', 'manifest'], project);
  const manifest = readFileSync(join(project, '.eldra', 'manifest.json'));
  assert.equal(JSON.parse(manifest).theme.id, themeId);
  const breakpoints = breakpointsOf(project, work);
  const folder = join(work, 'version');
  mkdirSync(folder);
  writeJson(join(folder, 'template.json'), publishedTemplate(template, commit, breakpoints));
  writeFileSync(join(folder, 'manifest.json'), manifest);
  if (existsSync(join(dir, 'demo'))) await checkDemo(id, join(dir, 'demo'), themeDir);
  for (const [path, content] of writtenFiles(dir, template)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
  copyFileSync(join(ROOT, 'LICENSE'), join(folder, 'LICENSE'));
  publishedPart(project, join(folder, 'theme'));
  const packed = commitFolder(git, folder, `${id} ${version}\n\nBuilt from ${commit}.`);
  const opened = openCommit(git, packed, id, version);
  const size = (assertArchiveSize(git, packed) / 1024 / 1024).toFixed(1);
  console.log(`${id}: ${opened.files.size} files, ${size} MB as an archive`);
  if (published !== undefined) {
    console.log(`${id}: ${assertPatchIsAFix(git, published, opened).said}`);
  }
  for (const left of [project, folder]) rmSync(left, { recursive: true });

  await prove(git, packed, entry, work);
  return packed;
}

/** What of the built project is published: what was packed of the theme, and the lockfile. */
function publishedPart(project, folder) {
  cpSync(project, folder, {
    recursive: true,
    filter: (path) => {
      const inside = relative(project, path);
      return (
        inside === '' || (copiedIntoTemplate(inside) && !inside.startsWith('.eldra/web-studio'))
      );
    },
  });
}

/** This commit's kit packages, packed from their dist. */
export async function localKit(work) {
  const kitDir = join(work, 'kit');
  mkdirSync(kitDir);
  const packed = packWorkspace(kitDir);
  await withoutStarter(packed.get('@eldrajs/theme-cli').tarball, work);
  return packed;
}

/** Holds the demo data's seeds to the theme's own scan, with and without the photos. */
async function checkDemo(id, demo, themeDir) {
  const catalog = readJson(join(demo, 'catalog.json'));
  const written = readFileSync(join(demo, 'seeds.json'), 'utf8');
  if (serializeSeeds(await buildDemoSeeds(id)) !== written) {
    throw new Error(`demo/seeds.json is old: node scripts/build-demo-seeds.mjs ${id}`);
  }
  for (const ids of [photoIds(catalog), {}]) {
    const errors = scanSeeds(themeDir, fillPhotos(JSON.parse(written), ids));
    if (errors.length > 0) throw new Error(`demo/seeds.json: ${errors.join('\n')}`);
  }
  console.log(`${id}: ${catalog.products.length} demo products, seeds pass the theme's scan`);
}

/** Takes the starter out of a packed theme-cli: it is most of its size, and a build never runs `init`. */
async function withoutStarter(tarball, work) {
  const cwd = join(work, 'theme-cli');
  mkdirSync(cwd);
  await tar.extract({ file: tarball, cwd });
  rmSync(join(cwd, 'package', 'template'), { recursive: true });
  await tar.create({ file: tarball, cwd, gzip: true, portable: true }, ['package']);
}

/** Waits until npm answers this version: one released a moment ago takes a while to show. */
async function onNpm(name, version) {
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

/**
 * The layout breakpoints of the packed theme, which its manifest may not have. Read by this commit's
 * CLI in a process of its own, because it runs the theme's Nuxt.
 */
function breakpointsOf(project, work) {
  const cli = pathToFileURL(join(ROOT, 'packages/theme-cli/dist/index.js')).href;
  const out = join(work, 'breakpoints.json');
  run(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `import { writeFileSync } from 'node:fs';
       import { writeThemeManifest } from ${JSON.stringify(cli)};
       const { breakpoints } = await writeThemeManifest({
         themeDir: ${JSON.stringify(project)}, out: ${JSON.stringify(join(work, 'manifest.json'))},
       });
       writeFileSync(${JSON.stringify(out)}, JSON.stringify(breakpoints));
       process.exit(0);`,
    ],
    project
  );
  return readJson(out);
}

/**
 * The pages that prove a build: the front page and every page the theme itself starts a site with, and
 * a product's when the template needs a shop.
 */
export function provenPages({ pageSeeds = [] }, { features }, { productPath }) {
  const shop = features.includes('ECOMMERCE');
  assert(
    shop === (productPath !== null),
    `features ${shop ? 'names' : 'does not name'} ECOMMERCE, and the theme ${shop ? 'has no' : 'has a'} shop`
  );
  return ['.', ...pageSeeds.map(({ slug }) => `/${slug}`), ...(shop ? [productPath] : [])];
}

/** Builds one version as Eldra's build servers do, from nothing but its commit. */
async function prove(git, commit, { id, themeDir, template }, work) {
  const checkout = join(work, 'proof');
  mkdirSync(checkout);
  const clone = gitIn(checkout);
  clone.run('init', '-q');
  clone.run('fetch', '-q', '--depth=1', pathToFileURL(git.dir).href, commit);
  clone.run('checkout', '-q', 'FETCH_HEAD');
  const project = join(checkout, 'theme');

  run('pnpm', ['install', '--frozen-lockfile'], project);
  console.log(`${id}: proof: frozen install ok`);
  console.log(`${id}: proof: ${run('pnpm', ['exec', 'eldra-theme', 'validate'], project).trim()}`);
  run('pnpm', ['exec', 'eldra-theme', 'manifest'], project);
  assert(
    readFileSync(join(project, '.eldra', 'manifest.json')).equals(
      readFileSync(join(checkout, 'manifest.json'))
    ),
    'the project writes another manifest than is published beside it'
  );
  console.log(`${id}: proof: manifest is the same`);

  const gateway = await startThemeGateway(themeDir);
  try {
    await generate(project, gateway, { ELDRA_SAME_ORIGIN_API: 'on' });
  } finally {
    await gateway.close();
  }
  if (!template.features.includes('ECOMMERCE')) {
    // An organisation without a shop is refused these, so a site that asks for them is not finished.
    const asked = gateway.requests.filter((path) =>
      /^\/(catalog|inventory|shopping-cart|customer)\//.test(path)
    );
    assert.deepEqual(asked, [], 'the build asks for a shop the template says it does not need');
  }
  const page = (path) =>
    readFileSync(join(project, '.output', 'public', path, 'index.html'), 'utf8');
  const shown = provenPages(readJson(join(checkout, 'manifest.json')), template, gateway);
  for (const path of shown) {
    const html = page(path);
    assert.match(html, /<main id="main"/, `${path} has no main`);
    assert.match(html, /data-eldra-block/, `${path} draws no block`);
    assert.doesNotMatch(html, /data-eldra-invalid-layout/, `${path} has a layout it cannot draw`);
    assert.doesNotMatch(html, /data-eldra-missing-block/, `${path} lacks a block`);
  }
  const built = join(project, '.output', 'public');
  assert(existsSync(join(built, '.eldra', 'manifest.json')), 'the build has no manifest');
  console.log(`${id}: proof: generate ok, ${shown.length} pages drawn`);
  rmSync(checkout, { recursive: true });
}
