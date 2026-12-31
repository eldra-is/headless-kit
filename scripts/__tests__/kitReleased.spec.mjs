import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { kitPackagesOf, unreleasedKit } from '../lib/kitReleased.mjs';
import { gitIn, scratchRepository } from '../lib/templatesGit.mjs';
import { writeTree } from './support/publishedTemplates.mjs';

let work;
let root;
let git;
let remote;
const pkg = (name, change = {}) => JSON.stringify({ name, version: '1.2.0', ...change });
const commit = (files) => {
  writeTree(root, files);
  git.run('add', '-f', '.');
  git.run('commit', '-q', '--no-gpg-sign', '-m', 'x');
};
const release = (tag) => git.run('push', '-q', remote, `HEAD:refs/tags/${tag}`);

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'kit-released-'));
  root = join(work, 'kit');
  remote = scratchRepository(join(work, 'remote.git')).dir;
  writeTree(root, { 'README.md': '' });
  git = gitIn(root);
  git.run('init', '-q');
  commit({
    'release-please-config.json': JSON.stringify({
      packages: {
        'packages/ui': { component: 'ui' },
        'packages/sdk': { component: 'sdk' },
        'packages/vue': { component: 'vue' },
      },
    }),
    'packages/ui/package.json': pkg('@eldrajs/ui', {
      dependencies: { '@eldrajs/sdk': 'workspace:^' },
    }),
    'packages/ui/src/button.ts': '1',
    'packages/sdk/package.json': pkg('@eldrajs/sdk'),
    'packages/vue/package.json': pkg('@eldrajs/vue'),
    'theme/package.json': JSON.stringify({
      dependencies: { nuxt: '^4', '@eldrajs/ui': 'workspace:*' },
      devDependencies: { '@eldrajs/vue': 'workspace:*' },
    }),
  });
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

const packages = () => kitPackagesOf(root, join(root, 'theme'), []);
const unreleased = (options) => unreleasedKit(git, remote, packages(), options);

describe('kitPackagesOf', () => {
  it("answers what the project uses and what that uses, not the starter's own test packages", () => {
    expect(packages().map(({ tag }) => tag)).toEqual(['ui-v1.2.0', 'sdk-v1.2.0']);
    const all = kitPackagesOf(root, join(root, 'theme'), ['@eldrajs/vue']);
    expect(all.map(({ dir }) => dir)).toContain('packages/vue');
  });
});

describe('unreleasedKit', () => {
  it('takes a commit whose packages are all released as they are', async () => {
    release('ui-v1.2.0');
    release('sdk-v1.2.0');
    expect(await unreleased()).toEqual([]);
    commit({
      'packages/ui/CHANGELOG.md': 'x',
      'packages/ui/README.md': 'x',
      'packages/ui/src/__tests__/button.spec.ts': 'x',
      'packages/ui/src/button.stories.ts': 'x',
      'packages/ui/package.json': pkg('@eldrajs/ui', {
        dependencies: { '@eldrajs/sdk': 'workspace:^' },
        devDependencies: { vite: '^8' },
      }),
      'packages/vue/src/index.ts': 'x',
      'theme/app.vue': 'x',
    });
    expect(await unreleased()).toEqual([]);
  });

  it('names a package that ships something else than its release', async () => {
    release('ui-v1.2.0');
    release('sdk-v1.2.0');
    commit({ 'packages/ui/src/button.ts': '2', 'packages/ui/src/link.ts': '2' });
    expect(await unreleased()).toEqual([
      '@eldrajs/ui has changes since 1.2.0 (packages/ui/src/button.ts and 1 more)',
    ]);
    commit({ 'packages/sdk/package.json': pkg('@eldrajs/sdk', { dependencies: { nuxt: '4' } }) });
    expect((await unreleased())[1]).toMatch(/@eldrajs\/sdk has changes since 1\.2\.0/);
  });

  it('waits for the tags of a release that was just merged, and names what never comes', async () => {
    release('ui-v1.2.0');
    expect(await unreleased()).toEqual(['@eldrajs/sdk 1.2.0 has no release']);
    const said = [];
    const log = (line) => {
      said.push(line);
      release('sdk-v1.2.0');
    };
    expect(await unreleased({ waitMs: 60_000, everyMs: 10, log })).toEqual([]);
    expect(said).toEqual(['waiting for refs/tags/sdk-v1.2.0']);
  });
});
