#!/usr/bin/env node
// Holds every site template against its published versions (`checkTemplate`). A published version never
// changes: what it says or shows is refused without a new `version`, and a change to the theme alone
// gets a notice, because no site gets it until then. A new version that is a patch reaches every shop
// on the template by itself, so it is refused when it changes what a shop's content is stored against
// or starts (`patchRefusals`), or when one page of it is drawn with one other pixel. A minor or major
// version is offered to shops, so it may change anything.
//
//   node scripts/check-template-release.mjs [--only <id>] [--base <ref>] [--packed <file>] [--remote <url>]
//
// `--base` is the commit the change is made from, for the notice. `--packed` takes what
// `template-smoke --out` left there instead of packing again. Build first. Needs GitHub and Chromium,
// and fails when GitHub cannot be read: only its own answer says that nothing was published.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPOSITORY_URL } from '../packages/theme-cli/src/siteTemplates.mjs';
import { ROOT, run } from './lib/localPackages.mjs';
import { checkTemplate } from './lib/templateRelease.mjs';
import { openCommit, readBundle, readRemote, scratchRepository } from './lib/templatesGit.mjs';
import { readTemplates } from './lib/templates.mjs';

const { values: options } = parseArgs({
  options: {
    only: { type: 'string' },
    base: { type: 'string' },
    packed: { type: 'string' },
    remote: { type: 'string', default: REPOSITORY_URL },
  },
});
const work = mkdtempSync(join(tmpdir(), 'headless-kit-release-'));
try {
  const git = scratchRepository(join(work, 'git'));
  const published = readRemote(git, options.remote);
  let commits;
  const packedCommits = () => {
    if (commits === undefined) {
      const file = options.packed === undefined ? join(work, 'packed') : resolve(options.packed);
      if (options.packed === undefined) {
        const script = join(ROOT, 'scripts/publish-templates.mjs');
        run(
          process.execPath,
          [
            script,
            'pack',
            '--local',
            '--out',
            file,
            ...(options.only ? ['--only', options.only] : []),
          ],
          ROOT
        );
      }
      commits = readBundle(git, file);
    }
    return commits;
  };
  const templates = readTemplates().templates.filter(
    ({ id }) => options.only === undefined || id === options.only
  );
  if (templates.length === 0) throw new Error(`there is no template ${options.only}`);
  for (const entry of templates) {
    const { id, template } = entry;
    try {
      const { said, notice } = await checkTemplate({
        ...entry,
        git,
        published,
        packed: () => openCommit(git, packedCommits().get(id), id, template.version),
        base: options.base,
        work: join(work, id),
      });
      console.log(`${id}: ${said}`);
      if (notice !== undefined) console.log(`::notice title=Template ${id}::${notice}`);
    } catch (error) {
      console.error(
        String(error.stdout ?? ''),
        String(error.stderr ?? ''),
        `${id}: ${error.message}`
      );
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(String(error.stdout ?? ''), String(error.stderr ?? ''), error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
