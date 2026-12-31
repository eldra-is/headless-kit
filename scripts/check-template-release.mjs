#!/usr/bin/env node
// Holds a site template's release against the published version before it. A patch reaches every shop
// on the template by itself, so it is refused when it changes what a shop's content is stored against
// or starts (`patchRefusals`), or when one page of it is drawn with one other pixel. A minor or major
// version is offered to shops, so it may change anything.
//
//   node scripts/check-template-release.mjs [--base <ref>] [--packed <dir>]
//
// `--base` looks only at the templates whose version is another than at that commit, which on a
// release pull request are the ones it releases. `--packed` takes the packages `template-smoke --out`
// left there instead of packing them again. Build first. Needs npm and Chromium, and fails when npm
// cannot be read: only an answer from npm says that there is no earlier version.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, run } from './lib/localPackages.mjs';
import { checkRelease } from './lib/templateRelease.mjs';
import { readTemplate, templateIds } from './lib/templates.mjs';

const { values: options } = parseArgs({
  options: { base: { type: 'string' }, packed: { type: 'string' } },
});
const work = mkdtempSync(join(tmpdir(), 'headless-kit-release-'));
try {
  for (const id of templateIds()) {
    const { pkg, themeDir } = readTemplate(id);
    if (options.base !== undefined && versionAt(options.base, id) === pkg.version) {
      console.log(`${pkg.name}: ${pkg.version} is not released by this change`);
      continue;
    }
    const tarball = () => {
      const file = `eldrajs-template-${id}-${pkg.version}.tgz`;
      if (options.packed !== undefined) return join(resolve(options.packed), file);
      const pack = join(ROOT, 'scripts/pack-template.mjs');
      run(process.execPath, [pack, id, '--local', '--out', work], ROOT);
      return join(work, file);
    };
    const said = await checkRelease({ pkg, themeDir, tarball, work: join(work, id) });
    console.log(`${pkg.name}: ${said}`);
  }
} catch (error) {
  console.error(error.stdout ?? '', error.stderr ?? '', error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}

/** A template's version at a commit, or undefined when it was not there. */
function versionAt(ref, id) {
  const path = `templates/${id}/package.json`;
  if (run('git', ['ls-tree', '--name-only', ref, '--', path], ROOT).trim() === '') return undefined;
  return JSON.parse(run('git', ['show', `${ref}:${path}`], ROOT)).version;
}
