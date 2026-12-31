import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// What turns a copy of `examples/starter-nuxt` into a theme that installs and builds outside this
// workspace. Shared by `scripts/copy-template.mjs` (on `prepack`, so the published `template/`
// carries the versions it was packed with) and `src/commands/init.ts` (when it copies the starter
// straight from the workspace). Plain ESM for the same reason as `templateExclude.mjs`.

/** Files a CLI version is pinned in, so the deploy job runs the CLI the theme was made with. */
const PIPELINE_FILES = [
  '.github/workflows/eldra-deploy.yml',
  '.gitlab-ci.yml',
  'bitbucket-pipelines.yml',
];

/**
 * The theme's `.gitignore`, written by `init`: npm leaves a `.gitignore` out of every tarball, so a
 * file in the template would never arrive. `dist` has no slash because `nuxi generate` leaves a
 * link there, which `dist/` does not match. `.eldra/manifest.json` is version history and
 * `.eldra/block-types.d.ts` is what a typecheck reads, so `.eldra` itself is committed.
 */
export const THEME_GITIGNORE = `node_modules
.nuxt
.output
.data
dist
storybook-static
coverage
test-results
playwright-report
.eldra/web-studio/
.env
.env.*
!.env.example
*.log
.DS_Store
`;

/**
 * Rewrites what only means something inside the kit's workspace: `workspace:` ranges become the
 * versions of the packages beside them, `packageManager` is the kit's own, the pipelines pin this
 * CLI, and `pnpm-workspace.yaml` carries the kit's build approvals and security overrides.
 *
 * @param {string} themeDir the copied template
 * @param {string} kitDir the root of the kit's workspace
 */
export function prepareTemplate(themeDir, kitDir) {
  const kit = readJson(join(kitDir, 'package.json'));
  const versions = workspaceVersions(kitDir);

  const packagePath = join(themeDir, 'package.json');
  const { name, version, private: isPrivate, type, ...rest } = readJson(packagePath);
  for (const group of [rest.dependencies, rest.devDependencies]) {
    for (const [dependency, range] of Object.entries(group ?? {})) {
      if (!range.startsWith('workspace:')) continue;
      const published = versions.get(dependency);
      if (published === undefined) {
        throw new Error(`template: no package in ${kitDir} is named ${dependency}`);
      }
      group[dependency] = `^${published}`;
    }
  }
  writeJson(packagePath, {
    name,
    version,
    private: isPrivate,
    type,
    packageManager: kit.packageManager,
    ...rest,
  });

  for (const file of PIPELINE_FILES) {
    const path = join(themeDir, file);
    if (!existsSync(path)) continue;
    const pinned = readFileSync(path, 'utf8').replaceAll(
      '@eldrajs/theme-cli@latest',
      `@eldrajs/theme-cli@${versions.get('@eldrajs/theme-cli')}`
    );
    writeFileSync(path, pinned);
  }

  writeFileSync(
    join(themeDir, 'pnpm-workspace.yaml'),
    themeWorkspaceYaml(readFileSync(join(kitDir, 'pnpm-workspace.yaml'), 'utf8'))
  );
}

/**
 * A theme's `pnpm-workspace.yaml`, taken from the kit's so the two cannot drift. Without it pnpm 11
 * stops every script (`ERR_PNPM_IGNORED_BUILDS`), and the build tools bring in versions with known
 * advisories the kit itself has overridden.
 *
 * @param {string} kitYaml
 */
export function themeWorkspaceYaml(kitYaml) {
  return [
    '# Packages allowed to run an install script.',
    ...yamlBlock(kitYaml, 'allowBuilds'),
    '',
    '# pnpm waits a day before it takes a new version. Eldra publishes its packages together, so',
    '# they are taken at once.',
    'minimumReleaseAgeExclude:',
    "  - '@eldrajs/*'",
    '',
    '# Fixed versions of build tools whose dependents still ask for one with a known advisory.',
    ...yamlBlock(kitYaml, 'overrides'),
    '',
  ].join('\n');
}

/** A top-level mapping of the kit's `pnpm-workspace.yaml`, without its comments. */
function yamlBlock(yaml, key) {
  const lines = yaml.split('\n');
  const start = lines.indexOf(`${key}:`);
  if (start === -1) throw new Error(`template: the kit's pnpm-workspace.yaml has no ${key}`);
  const block = [lines[start]];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const entry = line.replace(/(^|\s+)#.*$/, '').trimEnd();
    if (entry !== '') block.push(entry);
  }
  return block;
}

/** The nearest directory above `dir` that is a pnpm workspace root, if any. */
export function enclosingWorkspace(dir) {
  for (let parent = dirname(dir); ; parent = dirname(parent)) {
    if (existsSync(join(parent, 'pnpm-workspace.yaml'))) return parent;
    if (parent === dirname(parent)) return undefined;
  }
}

function workspaceVersions(kitDir) {
  const versions = new Map();
  for (const directory of readdirSync(join(kitDir, 'packages'))) {
    const path = join(kitDir, 'packages', directory, 'package.json');
    if (!existsSync(path)) continue;
    const { name, version } = readJson(path);
    versions.set(name, version);
  }
  return versions;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}
