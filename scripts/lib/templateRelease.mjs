import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import { compareVersions, versionsOf } from '../../packages/theme-cli/src/siteTemplates.mjs';
import { writeFiles } from '../../packages/theme-cli/src/templateArchive.mjs';
import { ROOT, run } from './localPackages.mjs';
import { themeSupport } from './themeGateway.mjs';
import {
  changedSincePublished,
  copiedIntoTemplate,
  notRaised,
  patchRefusals,
  refusedPatch,
} from './templateFormat.mjs';
import { openPublished, publishedCommit } from './templatesGit.mjs';
import { writtenFiles } from './templates.mjs';

/**
 * The published version a template's new version is held against: the newest one before it with the
 * same major and minor, for a patch. `previous` is null when there is none, and `reason` says why.
 */
export function previousVersion(list, id, version) {
  const [major, minor, patch] = version.split('.');
  const versions = versionsOf(list, id);
  if (versions.length === 0) {
    return { previous: null, reason: 'it was never published, so there is nothing to compare' };
  }
  if (patch === '0') {
    return {
      previous: null,
      reason: `${version} is no patch: shops are offered it, so it may change anything`,
    };
  }
  const line = `${major}.${minor}`;
  const previous = versions.find(
    (published) =>
      published.version.startsWith(`${line}.`) && compareVersions(published.version, version) < 0
  );
  return previous === undefined
    ? { previous: null, reason: `${line} has no version before ${version} to compare with` }
    : { previous: previous.version };
}

/** What `patchRefusals` compares. */
export const shapeOf = ({ manifest, template }) => ({
  ...manifest,
  breakpoints: template.breakpoints,
});

/** Holds a packed patch against the version before it, and says in one line what it found. */
export function assertPatchIsAFix(git, published, packed) {
  const { id, version } = packed.template;
  const { previous, reason } = previousVersion(published.list, id, version);
  if (previous === null) return { previous, said: reason };
  const before = openPublished(git, published, id, previous);
  const refusals = patchRefusals(shapeOf(before), shapeOf(packed));
  if (refusals.length > 0) throw new Error(refusedPatch(version, previous, refusals));
  return { previous, before, said: `${version} changes no shape since ${previous}` };
}

/** The versions of `withdrawn` that were never published: a slip would withdraw nothing. */
export const unknownWithdrawn = ({ id, withdrawn = [] }, list) =>
  withdrawn.filter((version) => !versionsOf(list, id).some((entry) => entry.version === version));

/** Builds a theme's project against a gateway, which may be in this process, and answers the site. */
export async function generate(project, gateway, env = {}) {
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
      ...env,
    },
  });
  return join(project, '.output', 'public');
}

/** Where in the theme a page that is drawn otherwise leaves its screenshots, for CI to upload. */
const LOOK_FAILURES = 'test-results/template-look';

/**
 * Holds one template of this commit against what is published, and answers what it found in one line,
 * with a `notice` when it changed in a way no site gets. Throws when the change is refused, and when
 * the comparison cannot be made.
 *
 * - A version that is published already may not say or show anything else than it does there.
 * - A new version that is a patch has the shape and the look of the version before it.
 *
 * `packed` answers this commit's packed version, and is asked only when there is something to compare
 * it with. `base` is the commit the change is made from.
 */
export async function checkTemplate({
  id,
  template,
  dir,
  themeDir,
  git,
  published,
  packed,
  base,
  work,
  log = console.log,
}) {
  const { version } = template;
  const unknown = unknownWithdrawn(template, published.list);
  if (unknown.length > 0) {
    throw new Error(`withdrawn names ${unknown.join(', ')}, which was never published`);
  }
  if (publishedCommit(published, id, version) !== undefined) {
    const changes = changedSincePublished(openPublished(git, published, id, version), {
      template,
      files: writtenFiles(dir, template),
    });
    if (changes.length > 0) throw new Error(notRaised(template, changes));
    const said = `${version} is published, and nothing it says or shows has changed`;
    if (base === undefined || !themeChanged(themeDir, base)) return { said };
    return {
      said,
      notice:
        `${relative(ROOT, themeDir)} changes, but no site on the template ${id} gets it: they ` +
        `stay on ${version} as it was published until \`version\` in ` +
        `templates/${id}/template.json is raised.`,
    };
  }

  if (previousVersion(published.list, id, version).previous === null) {
    return { said: previousVersion(published.list, id, version).reason };
  }
  const after = await packed();
  const { previous, before, said } = assertPatchIsAFix(git, published, after);
  log(`${id}: ${said}; drawing both`);

  const support = await themeSupport(themeDir);
  try {
    const { startLookGateway, compareLook } = await support.load('templateLook.ts');
    const gateway = await startLookGateway();
    try {
      const failures = join(themeDir, LOOK_FAILURES, id);
      rmSync(failures, { recursive: true, force: true });
      const projects = Object.entries({ before, after }).map(([side, opened]) => {
        const project = join(work, side);
        if (existsSync(project)) throw new Error(`${project} is there already`);
        mkdirSync(project, { recursive: true });
        writeFiles(opened.theme, project);
        run('pnpm', ['install', '--frozen-lockfile'], project);
        return { side, project, manifest: opened.manifest };
      });
      let pages = 0;
      const differences = [];
      // A patch has the looks of the version before it (`patchRefusals`), and may change none of them.
      for (const look of after.manifest.looks?.looks.map((entry) => entry.id) ?? [null]) {
        const sites = [];
        for (const { side, project, manifest } of projects) {
          gateway.serve(manifest);
          const site = join(work, `${side}-site`);
          rmSync(site, { recursive: true, force: true });
          const env = {
            ELDRA_BUILD_TARGET: 'production',
            ...(look === null ? {} : { ELDRA_LOOK: look }),
          };
          cpSync(await generate(project, gateway, env), site, { recursive: true });
          sites.push(site);
          log(`${id}: ${side} built${look === null ? '' : ` in ${look}`}`);
        }
        const shots = look === null ? failures : join(failures, look);
        const compared = await compareLook(...sites, shots);
        pages += compared.pages;
        differences.push(...compared.differences.map((difference) => ({ ...difference, look })));
      }
      if (differences.length > 0) {
        const where = differences.map(
          ({ path, width, differing, size, region, look }) =>
            `  ${path} at ${width}${look === null ? '' : ` in ${look}`}: ${differing} pixels (${region ?? size})`
        );
        throw new Error(
          `${version} is a patch, which reaches every shop by itself, but it is not drawn as ` +
            `${previous} is:\n${where.join('\n')}\nThe screenshots are in ` +
            `${failures}. If the change is meant, raise it to a minor version.`
        );
      }
      return {
        said: `${version} has the shape and the look of ${previous} (${pages} page views)`,
      };
    } finally {
      await gateway.close();
    }
  } finally {
    await support.close();
  }
}

/** Whether a change since `base` reaches the files a template is packed from. */
function themeChanged(themeDir, base) {
  const from = run('git', ['merge-base', base, 'HEAD'], themeDir).trim();
  return run('git', ['diff', '--name-only', '--relative', from, '--', '.'], themeDir)
    .split('\n')
    .some((path) => path !== '' && copiedIntoTemplate(path));
}
