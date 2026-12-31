import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  commitFolder,
  openCommit,
  publish,
  readBundle,
  readCommit,
  readRemote,
  writeBundle,
} from '../lib/templatesGit.mjs';
import { publishing, versionFiles, writeTree } from './support/publishedTemplates.mjs';

// Every step is a git process of its own.
vi.setConfig({ testTimeout: 60_000 });

let work;
let hub;
beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'kit-templates-git-'));
  hub = publishing(work);
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

const refs = () => hub.remote.run('for-each-ref', '--format=%(refname) %(objectname)').split('\n');
const list = () => JSON.parse(hub.remote.run('show', 'site-templates:templates.json'));
/** One run: `packs` is what this run packed, as id to version (and what it was made from). */
function runWith(templates, packs = {}) {
  const git = hub.scratch();
  const packed = new Map(
    Object.entries(packs).map(([id, [version, options]]) => [
      id,
      hub.pack(git, id, version, options),
    ])
  );
  return { done: publish(git, hub.url, templates, packed), packed };
}
const northwind = (version, withdrawn) => ({ id: 'northwind', version, withdrawn });
const TIME = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);

describe('the commit of a version', () => {
  it('has no parent and exactly the files of its folder, whatever an ignore file says', () => {
    const git = hub.scratch();
    const files = {
      ...versionFiles('northwind', '1.0.0'),
      'theme/.gitignore': '*\n',
      'theme/.nuxtrc': 'eldra.currencyPages=router\n',
      'theme/.eldra/manifest.json': '{}',
      'theme/node_modules.txt': 'line\r\nending\r\n',
      'theme/i18n/íslenska með bili.json': '{}',
      'theme/run.sh': '#!/bin/sh\n',
      'theme/empty': '',
    };
    const folder = writeTree(join(work, 'one'), files);
    chmodSync(join(folder, 'theme/run.sh'), 0o755);
    const commit = commitFolder(git, folder, 'northwind 1.0.0');

    expect(git.run('cat-file', 'commit', commit)).not.toMatch(/^parent/m);
    const read = readCommit(git, commit);
    expect([...read.keys()].sort()).toEqual(Object.keys(files).sort());
    for (const [path, content] of Object.entries(files)) {
      expect(read.get(path).content.toString(), path).toBe(content);
    }
    expect([...read].filter(([, file]) => file.executable).map(([path]) => path)).toEqual([
      'theme/run.sh',
    ]);
    expect(openCommit(git, commit, 'northwind', '1.0.0').theme.has('.nuxtrc')).toBe(true);
  });

  it('is never made with a link', () => {
    const folder = writeTree(join(work, 'one'), versionFiles('northwind', '1.0.0'));
    symlinkSync('/etc', join(folder, 'theme', 'dist'));
    expect(() => commitFolder(hub.scratch(), folder, 'x')).toThrow(/theme\/dist is no plain file/);
  });

  it.each(['.gitattributes', '.gitmodules'])('is refused with a %s in it', (name) => {
    const git = hub.scratch();
    const files = { ...versionFiles('northwind', '1.0.0'), [`theme/${name}`]: 'x' };
    const commit = commitFolder(git, writeTree(join(work, 'one'), files), 'x');
    expect(() => openCommit(git, commit, 'northwind', '1.0.0')).toThrow(/would change/);
  });

  it('is refused with a history, under another name, or without a theme', () => {
    const git = hub.scratch();
    const commit = hub.pack(git, 'northwind', '1.0.0');
    const child = git.run('commit-tree', `${commit}^{tree}`, '-p', commit, '-m', 'x');
    expect(() => openCommit(git, child, 'northwind', '1.0.0')).toThrow(/has a history/);
    expect(() => openCommit(git, commit, 'northwind', '1.0.1')).toThrow(/names northwind@1\.0\.0/);
    const { 'theme/package.json': _theme, ...rest } = versionFiles('northwind', '1.0.0');
    const bare = commitFolder(git, writeTree(join(work, 'bare'), rest), 'x');
    expect(() => openCommit(git, bare, 'northwind', '1.0.0')).toThrow(
      /has no theme\/package\.json/
    );
  });
});

describe('publish', () => {
  it('makes the tag, the branch and the list on the first run, and nothing on the second', () => {
    const { done, packed } = runWith([northwind('1.0.0')], { northwind: ['1.0.0'] });
    const commit = packed.get('northwind');
    expect(done).toHaveLength(2);
    expect(list()).toEqual({
      formatVersion: 1,
      templates: [{ id: 'northwind', versions: [{ version: '1.0.0', commit, releasedAt: TIME }] }],
    });
    expect(refs()).toEqual([
      expect.stringMatching(/^refs\/heads\/site-templates /),
      `refs/tags/site-template/northwind/1.0.0 ${commit}`,
    ]);
    expect(hub.remote.run('ls-tree', '-r', '--name-only', 'site-templates').split('\n')).toEqual([
      'README.md',
      'templates.json',
    ]);

    const before = refs();
    expect(runWith([northwind('1.0.0')]).done).toEqual([]);
    // Packed again for some reason: the published commit stays.
    expect(runWith([northwind('1.0.0')], { northwind: ['1.0.0', { from: 'b' }] }).done).toEqual([]);
    expect(refs()).toEqual(before);
  });

  it('keeps every version, newest first by number, and the history of the list', () => {
    for (const version of ['1.9.0', '1.10.0', '1.9.1']) {
      runWith([northwind(version)], { northwind: [version] });
    }
    expect(list().templates[0].versions.map(({ version }) => version)).toEqual([
      '1.10.0',
      '1.9.1',
      '1.9.0',
    ]);
    expect(hub.remote.run('rev-list', '--count', 'site-templates')).toBe('3');
  });

  it('completes a run that died between the tag and the list, with the commit it had tagged', () => {
    const git = hub.scratch();
    const tagged = hub.pack(git, 'northwind', '1.0.0', { from: 'a' });
    git.run('push', '-q', hub.url, `${tagged}:refs/tags/site-template/northwind/1.0.0`);

    const { done } = runWith([northwind('1.0.0')], { northwind: ['1.0.0', { from: 'b' }] });
    expect(done[0]).toMatch(/was tagged already, now listed/);
    expect(list().templates[0].versions[0].commit).toBe(tagged);
    expect(hub.remote.run('rev-parse', 'site-template/northwind/1.0.0')).toBe(tagged);
  });

  it('lists nothing for a tag that is no version', () => {
    const git = hub.scratch();
    const other = hub.pack(git, 'northwind', '2.0.0');
    git.run('push', '-q', hub.url, `${other}:refs/tags/site-template/northwind/1.0.0`);
    expect(() => runWith([northwind('1.0.0')])).toThrow(/names northwind@2\.0\.0/);
    expect(refs()).toHaveLength(1);
  });

  it('never moves a tag that appeared while it ran', () => {
    const first = hub.scratch();
    const commit = hub.pack(first, 'northwind', '1.0.0', { from: 'a' });
    const late = hub.scratch();
    const packed = new Map([['northwind', hub.pack(late, 'northwind', '1.0.0', { from: 'b' })]]);
    const { run } = late;
    late.run = (...args) => {
      if (args[0] === 'push') {
        first.run('push', '-q', hub.url, `${commit}:refs/tags/site-template/northwind/1.0.0`);
      }
      return run(...args);
    };
    expect(() => publish(late, hub.url, [northwind('1.0.0')], packed)).toThrow();
    expect(refs()).toEqual([`refs/tags/site-template/northwind/1.0.0 ${commit}`]);
  });

  it('publishes one template without touching another, and leaves out one that is not packed', () => {
    const shop = { id: 'shop', version: '1.0.0' };
    const { packed } = runWith([northwind('1.0.0'), shop], { northwind: ['1.0.0'] });
    expect(list().templates.map(({ id }) => id)).toEqual(['northwind']);
    const second = runWith([northwind('1.0.0'), shop], { shop: ['1.0.0'] });
    const [first, other] = list().templates;
    expect(first.versions[0].commit).toBe(packed.get('northwind'));
    expect(other).toEqual({
      id: 'shop',
      versions: [{ version: '1.0.0', commit: second.packed.get('shop'), releasedAt: TIME }],
    });
  });

  it('withdraws a version, and takes it back', () => {
    runWith([northwind('1.0.0')], { northwind: ['1.0.0'] });
    runWith([northwind('1.0.1')], { northwind: ['1.0.1'] });
    const withdrawn = () => list().templates[0].versions.map((entry) => entry.withdrawn);
    expect(runWith([northwind('1.0.1', ['1.0.0'])]).done).toHaveLength(1);
    expect(withdrawn()).toEqual([undefined, true]);
    expect(runWith([northwind('1.0.1', ['1.0.0'])]).done).toEqual([]);
    expect(runWith([northwind('1.0.1', [])]).done).toHaveLength(1);
    expect(withdrawn()).toEqual([undefined, undefined]);
  });

  it('drops a template whose folder is gone, and leaves its tags', () => {
    runWith([northwind('1.0.0')], { northwind: ['1.0.0'] });
    expect(runWith([]).done).toHaveLength(1);
    expect(list().templates).toEqual([]);
    expect(refs()).toHaveLength(2);
  });

  it('makes no branch when there is nothing to list', () => {
    expect(runWith([northwind('1.0.0')]).done).toEqual([]);
    expect(readRemote(hub.scratch(), hub.url).list).toBeNull();
  });
});

describe('a bundle', () => {
  it('hands the packed commits to a repository that has none of them', () => {
    const git = hub.scratch();
    const packed = ['northwind', 'shop'].map((id) => ({ id, commit: hub.pack(git, id, '1.0.0') }));
    const file = join(work, 'templates.bundle');
    writeBundle(git, packed, file);
    const other = hub.scratch();
    expect([...readBundle(other, file)]).toEqual(packed.map(({ id, commit }) => [id, commit]));
    expect(openCommit(other, packed[1].commit, 'shop', '1.0.0').files.size).toBe(11);
  });
});

describe('publish-templates.mjs', () => {
  const script = (...args) =>
    execFileSync('node', [join(import.meta.dirname, '../publish-templates.mjs'), ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, SITE_TEMPLATES_TOKEN: '', GITHUB_OUTPUT: '' },
    });
  it('pushes to GitHub only with the token of its workflow', () => {
    expect(() => script('push')).toThrow(/only the workflow publishes/);
  });
  it('pushes nothing on a dry run', () => {
    expect(script('push', '--dry-run', '--remote', hub.url)).toMatch(/nothing is pushed/);
    expect(refs()).toEqual(['']);
  });
});
