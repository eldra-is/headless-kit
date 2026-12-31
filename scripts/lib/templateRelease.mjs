import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import {
  compareVersions,
  downloadTemplate,
  openTemplate,
  templateReleases,
  writeFiles,
} from '../../packages/theme-cli/src/templatePackage.mjs';
import { ROOT, run } from './localPackages.mjs';
import { starterSupport } from './starterGateway.mjs';
import { patchRefusals, refusedPatch } from './templateFormat.mjs';

/**
 * The published version a release is held against: the newest one before it with the same major and
 * minor, for a patch. `previous` is null when there is none, and `reason` says why. When npm cannot
 * be read this throws: not knowing is not the same as nothing to compare.
 */
export async function previousRelease(name, version, request) {
  const [major, minor, patch] = version.split('.');
  const releases = await templateReleases(name, request);
  if (releases === null || releases.length === 0) {
    return {
      previous: null,
      reason: `${name} was never published, so there is nothing to compare`,
    };
  }
  if (patch === '0') {
    return {
      previous: null,
      reason: `${version} is no patch: shops are offered it, so it may change anything`,
    };
  }
  const previous = releases.find(
    (release) =>
      release.version.startsWith(`${major}.${minor}.`) &&
      compareVersions(release.version, version) < 0
  );
  if (previous !== undefined) return { previous };
  const line = `${major}.${minor}`;
  return { previous: null, reason: `${line} has no version before ${version} to compare with` };
}

/** A published version, downloaded and checked against its digest. */
export async function downloadRelease(name, release, request) {
  return openTemplate(await downloadTemplate(name, release, request), name, release.version);
}

/** What `patchRefusals` compares. */
export const shapeOf = ({ manifest, template }) => ({
  ...manifest,
  breakpoints: template.breakpoints,
});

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

/** Where a page that is drawn otherwise leaves its screenshots, for CI to upload. */
const LOOK_FAILURES = join(ROOT, 'examples/starter-nuxt/test-results/template-look');

/**
 * Holds a release against the version before it, and answers what it did in one line. Throws when the
 * release is refused, and when the comparison cannot be made. `tarball` answers the packed release's
 * file, and is asked only when there is something to compare it with.
 */
export async function checkRelease({ pkg, tarball, themeDir, work, request, log = console.log }) {
  const { name, version } = pkg;
  const { previous, reason } = await previousRelease(name, version, request);
  if (previous === null) return reason;
  const before = await downloadRelease(name, previous, request);
  const after = openTemplate(readFileSync(tarball()), name, version);
  const refusals = patchRefusals(shapeOf(before), shapeOf(after));
  if (refusals.length > 0) throw new Error(refusedPatch(version, previous.version, refusals));
  log(`${name}: ${version} changes no shape since ${previous.version}; drawing both`);

  const support = await starterSupport(themeDir);
  try {
    const { startLookGateway, compareLook } = await support.load('templateLook.ts');
    const gateway = await startLookGateway();
    try {
      const sites = [];
      for (const [side, opened] of Object.entries({ before, after })) {
        const project = join(work, side);
        if (existsSync(project)) throw new Error(`${project} is there already`);
        mkdirSync(project, { recursive: true });
        writeFiles(opened.theme, project);
        run('pnpm', ['install', '--frozen-lockfile'], project);
        gateway.serve(opened.manifest);
        sites.push(await generate(project, gateway, { ELDRA_BUILD_TARGET: 'production' }));
        log(`${name}: ${side} built`);
      }
      const failures = join(LOOK_FAILURES, basename(name));
      rmSync(failures, { recursive: true, force: true });
      const { pages, differences } = await compareLook(...sites, failures);
      if (differences.length > 0) {
        const where = differences.map(
          ({ path, width, differing, size, region }) =>
            `  ${path} at ${width}: ${differing} pixels (${region ?? size})`
        );
        throw new Error(
          `${version} is a patch, which reaches every shop by itself, but it is not drawn as ` +
            `${previous.version} is:\n${where.join('\n')}\nThe screenshots are in ` +
            `${failures}. If the change is meant, release a minor version (type the commit ` +
            '`feat`).'
        );
      }
      return `${version} has the shape and the look of ${previous.version} (${pages} page views)`;
    } finally {
      await gateway.close();
    }
  } finally {
    await support.close();
  }
}
