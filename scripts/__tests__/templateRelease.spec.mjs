import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkTemplate, previousVersion } from '../lib/templateRelease.mjs';
import { gitIn, openCommit, publish, readRemote } from '../lib/templatesGit.mjs';
import { about, publishing, versionFiles, writeTree } from './support/publishedTemplates.mjs';

let work;
beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'kit-templates-spec-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('previousVersion', () => {
  const listOf = (...versions) => ({
    templates: [{ id: 'northwind', versions: versions.map((version) => ({ version })) }],
  });

  it('takes the newest version before a patch in its own line, a withdrawn one too', () => {
    const list = listOf('2.0.0', '1.3.4', '1.2.12', '1.2.10', '1.2.9', '1.2.0', '1.1.9');
    list.templates[0].versions[3].withdrawn = true;
    expect(previousVersion(list, 'northwind', '1.2.11')).toEqual({ previous: '1.2.10' });
  });

  it.each([
    ['nothing was ever published', '1.0.1', null, /never published/],
    ['only another template was', '1.0.1', { templates: [] }, /never published/],
    ['it is a minor version', '1.1.0', listOf('1.0.0'), /no patch/],
    ['its line is new', '1.1.1', listOf('1.0.0'), /1\.1 has no version before 1\.1\.1/],
  ])('says there is nothing to compare when %s', (_name, version, list, reason) => {
    expect(previousVersion(list, 'northwind', version)).toEqual({
      previous: null,
      reason: expect.stringMatching(reason),
    });
  });
});

describe('checkTemplate', () => {
  /** The template's folder in this repository, as version 1.0.0 was published from it. */
  let dir;
  let hub;
  let git;
  let published;
  beforeEach(() => {
    hub = publishing(work);
    git = hub.scratch();
    const packed = new Map([['northwind', hub.pack(git, 'northwind', '1.0.0')]]);
    publish(git, hub.url, [{ id: 'northwind', version: '1.0.0' }], packed);
    git = hub.scratch();
    published = readRemote(git, hub.url);
    dir = writeTree(join(work, 'northwind'), versionFiles('northwind', '1.0.0'));
  });
  const check = (change = {}, rest = {}) =>
    checkTemplate({
      id: 'northwind',
      template: { ...about('northwind', '1.0.0', change), source: '../../theme' },
      dir,
      themeDir: work,
      git,
      published,
      packed: () => {
        throw new Error('packed for nothing');
      },
      log: () => {},
      ...rest,
    });

  it('takes a published version that is as it was, whatever order its keys are in', async () => {
    expect(await check()).toEqual({ said: expect.stringMatching(/1\.0\.0 is published/) });
    const { name, ...others } = about('northwind', '1.0.0');
    const template = { name, source: 'x', withdrawn: ['1.0.0'], ...others };
    expect((await check({}, { template })).notice).toBeUndefined();
  });

  it.each([
    ['what it says', () => {}, { name: { 'en-US': 'Shop' } }, /template\.json \(name\)/],
    ['that it is ready', () => {}, { ready: true }, /template\.json \(ready\)/],
    [
      'its picture',
      () => writeFileSync(join(dir, 'picture.webp'), 'other'),
      {},
      /did: picture\.webp\./,
    ],
    [
      'its demo data',
      () => writeFileSync(join(dir, 'demo', 'catalog.json'), '{ }'),
      {},
      /did: demo\/catalog\.json\./,
    ],
    [
      'a photo more',
      () => writeFileSync(join(dir, 'demo', 'images', 'cup.webp'), 'x'),
      {},
      /did: demo\/images\/cup\.webp\./,
    ],
    [
      'its demo data taken away',
      () => rmSync(join(dir, 'demo'), { recursive: true }),
      {},
      /demo\/CREDITS\.md, demo\/catalog\.json/,
    ],
  ])('refuses %s without a new version', async (_name, edit, change, names) => {
    edit();
    const refused = check(change);
    await expect(refused).rejects.toThrow(names);
    await expect(refused).rejects.toThrow(/Raise `version` .* and write `notes`/);
  });

  it('refuses a look’s picture drawn otherwise', async () => {
    const looks = [{ id: 'calm', picture: 'picture-calm.webp' }];
    const files = { 'picture-calm.webp': 'RIFF0000WEBP calm' };
    const packed = new Map([
      ['calmer', hub.pack(git, 'calmer', '1.0.0', { template: { looks }, files })],
    ]);
    publish(git, hub.url, [{ id: 'calmer', version: '1.0.0' }], packed);
    git = hub.scratch();
    published = readRemote(git, hub.url);
    writeFileSync(join(dir, 'picture-calm.webp'), files['picture-calm.webp']);
    const template = about('calmer', '1.0.0', { looks });
    const calmer = () => check({}, { id: 'calmer', template, git, published });
    expect((await calmer()).said).toMatch(/nothing it says or shows/);
    writeFileSync(join(dir, 'picture-calm.webp'), 'other');
    await expect(calmer()).rejects.toThrow(/did: picture-calm\.webp\./);
  });

  it('lets its README change', async () => {
    writeFileSync(join(dir, 'README.md'), '# More');
    await check();
  });

  it('holds a version that is only tagged to the same', async () => {
    await expect(
      check({ ready: true }, { published: { ...published, list: null } })
    ).rejects.toThrow(/ready/);
  });

  it('refuses a withdrawn version that was never published', async () => {
    await expect(check({ withdrawn: ['0.9.0'] })).rejects.toThrow(/withdrawn names 0\.9\.0/);
  });

  it('refuses a patch that changes a shape, with this commit as it is packed', async () => {
    const next = async (version) => {
      const fields = [{ fieldId: 'title', type: 'string' }];
      const commit = hub.pack(git, 'northwind', version, { fields });
      return check({ version }, { packed: () => openCommit(git, commit, 'northwind', version) });
    };
    await expect(next('1.0.1')).rejects.toThrow(/since 1\.0\.0: hero changed.*minor version/);
    expect((await next('1.1.0')).said).toMatch(/no patch/);
  });

  it('says that a change to the theme alone reaches no site until the version is raised', async () => {
    const themeDir = join(work, 'theme');
    mkdirSync(join(themeDir, 'test'), { recursive: true });
    const theme = gitIn(themeDir);
    const commit = (path) => {
      writeFileSync(join(themeDir, path), 'x');
      theme.run('add', '.');
      theme.run('commit', '-q', '--no-gpg-sign', '-m', path);
      return theme.run('rev-parse', 'HEAD');
    };
    theme.run('init', '-q');
    const base = commit('app.vue');
    const testOnly = commit('test/a.spec.ts');
    expect((await check({}, { themeDir, base })).notice).toBeUndefined();
    commit('nuxt.config.ts');
    expect((await check({}, { themeDir, base: testOnly })).notice).toMatch(
      /no site on the template northwind gets it.*`version`.*is raised/
    );
  });
});

describe('readRemote', () => {
  it('fails when the repository cannot be read: not knowing is not the same as nothing published', () => {
    const git = publishing(work).scratch();
    expect(() => readRemote(git, join(work, 'nowhere.git'))).toThrow();
  });
});
