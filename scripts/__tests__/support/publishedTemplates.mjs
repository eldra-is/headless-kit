import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { commitFolder, scratchRepository } from '../../lib/templatesGit.mjs';

export const WEBP = 'RIFF0000WEBP picture';

export const about = (id, version, change = {}) => ({
  formatVersion: 1,
  id,
  version,
  themeId: id,
  name: { 'is-IS': 'Búð', 'en-US': 'Shop' },
  ...change,
});

/** The files of a published version, small. */
export const versionFiles = (
  id,
  version,
  { from = 'a', fields = [], template = {}, files = {} } = {}
) => ({
  'template.json': JSON.stringify({
    ...about(id, version, template),
    commit: from.repeat(40),
    breakpoints: { tablet: 768, normal: 1024 },
  }),
  'manifest.json': JSON.stringify({ blocks: [{ apiId: 'hero', version: 1, fields }] }),
  'picture.webp': WEBP,
  'README.md': '# Shop',
  LICENSE: 'MIT',
  'demo/catalog.json': '{}',
  'demo/seeds.json': '{}',
  'demo/CREDITS.md': 'CC0',
  'demo/images/mug.webp': WEBP,
  'theme/package.json': JSON.stringify({ name: id, eldra: { themeId: id } }),
  'theme/made-from.txt': from,
  ...files,
});

export function writeTree(dir, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

/** A bare repository in place of GitHub's, a scratch one, and what packs a version into it. */
export function publishing(work) {
  const remote = scratchRepository(join(work, 'published.git'));
  const scratch = () => scratchRepository(mkdtempSync(join(work, 'scratch-')));
  const pack = (git, id, version, options) =>
    commitFolder(
      git,
      writeTree(mkdtempSync(join(work, 'version-')), versionFiles(id, version, options)),
      `${id} ${version}`
    );
  return { remote, url: remote.dir, scratch, pack };
}
