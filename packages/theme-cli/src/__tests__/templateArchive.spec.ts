import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Header } from 'tar';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initThemeFromTemplate } from '../commands/init';
import { archiveFolder, parseList } from '../siteTemplates.mjs';
import { fetchList, fetchTemplate, readArchive } from '../templateArchive.mjs';

type EntryType = 'File' | 'Directory' | 'SymbolicLink' | 'Link' | 'CharacterDevice' | 'FIFO';
interface Entry {
  path: string;
  content?: string;
  type?: EntryType;
  linkpath?: string;
  mode?: number;
}

/** An archive written byte by byte, so it can hold what no packing tool would write. */
function archive(entries: Entry[], end = true): Buffer {
  const blocks = entries.flatMap(({ path, content = '', type = 'File', linkpath, mode }) => {
    const body = Buffer.from(content);
    const block = Buffer.alloc(512);
    const header = new Header({ path, type, linkpath, mode: mode ?? 0o644, size: body.length });
    expect(header.encode(block), 'the path fits a plain header').toBe(false);
    return [block, body, Buffer.alloc((512 - (body.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(end ? 1024 : 0)]));
}

const limits = { files: 10, bytes: 100_000 };
const read = (entries: Entry[]) => readArchive(archive(entries), limits);

describe('readArchive', () => {
  it('answers the files by path, directories left out', () => {
    const files = read([
      { path: 'a/', type: 'Directory' },
      { path: './a/b.txt', content: 'hello' },
      { path: 'run.sh', content: 'x', mode: 0o755 },
      { path: 'empty' },
    ]);
    expect([...files.keys()]).toEqual(['a/b.txt', 'run.sh', 'empty']);
    expect(files.get('a/b.txt')?.content.toString()).toBe('hello');
    expect(files.get('run.sh')?.executable).toBe(true);
    expect(files.get('a/b.txt')?.executable).toBe(false);
  });

  it.each<[string, Entry[]]>([
    ['a path above it', [{ path: '../evil' }]],
    ['a path above it further in', [{ path: 'a/../../evil' }]],
    ['an absolute path', [{ path: '/etc/evil' }]],
    ['a path that is not in its plain form', [{ path: 'a//b' }]],
    ['a Windows path', [{ path: 'a\\..\\evil' }]],
    ['a control character', [{ path: 'a\u0007b' }]],
    ['a directory above it', [{ path: '../up/', type: 'Directory' }]],
    ['a symbolic link', [{ path: 'a', type: 'SymbolicLink', linkpath: '/etc' }]],
    ['a hard link', [{ path: 'a', type: 'Link', linkpath: 'b' }]],
    ['a device', [{ path: 'a', type: 'CharacterDevice' }]],
    ['a pipe', [{ path: 'a', type: 'FIFO' }]],
    ['a file twice', [{ path: 'a' }, { path: './a' }]],
    ['too many files', Array.from({ length: 11 }, (_, index) => ({ path: `f${index}` }))],
    ['too much', [{ path: 'a', content: 'x'.repeat(100_000) }]],
  ])('refuses %s', (_name, entries) => {
    expect(() => read([{ path: 'fine' }, ...entries])).toThrow(/not safe to unpack/);
  });

  it('refuses a type of entry it does not know', () => {
    const plain = Buffer.alloc(512 + 1024);
    new Header({ path: 'sparse', type: 'File', mode: 0o644, size: 0 }).encode(plain);
    plain[156] = 'S'.charCodeAt(0);
    plain.write('        ', 148, 'latin1');
    const sum = plain.subarray(0, 512).reduce((total, byte) => total + byte, 0);
    plain.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
    expect(() => readArchive(gzipSync(plain), limits)).toThrow(/not safe to unpack/);
  });

  it('refuses what is no archive, or only the start of one', () => {
    expect(() => readArchive(Buffer.from('hello'), limits)).toThrow(/not a gzip file/);
    expect(() => readArchive(gzipSync('x'.repeat(2000)), limits)).toThrow(/not safe to unpack/);
    const whole = archive([{ path: 'a', content: 'x'.repeat(5000) }], false);
    expect(() => readArchive(whole.subarray(0, whole.length - 20), limits)).toThrow();
    const header = Buffer.alloc(512);
    new Header({ path: 'a', type: 'File', mode: 0o644, size: 5000 }).encode(header);
    const cut = gzipSync(Buffer.concat([header, Buffer.alloc(600, 'x')]));
    expect(() => readArchive(cut, limits)).toThrow(/not safe to unpack/);
  });

  it('stops unzipping at its limit', () => {
    expect(() => readArchive(gzipSync(Buffer.alloc(50_000_000)), limits)).toThrow(/100000 bytes/);
  });
});

const commitOf = (digit: string): string => digit.repeat(40);

function themeFiles(id: string, version: string): Entry[] {
  return [
    {
      path: 'package.json',
      content: JSON.stringify({ name: id, eldra: { themeId: id, defaultLocale: 'en-US' } }),
    },
    {
      path: '.eldra/manifest.json',
      content: JSON.stringify({ theme: { id, name: id }, messages: { defaultLocale: 'en-US' } }),
    },
    { path: 'i18n/en-US.json', content: '{}' },
    { path: 'i18n/is-IS.json', content: '{}' },
    { path: 'pnpm-workspace.yaml', content: 'overrides:\n' },
    { path: 'version.txt', content: `${id} ${version}` },
  ];
}

interface Change {
  about?: Record<string, unknown>;
  theme?: Entry[];
  folder?: string;
}

/** The archive GitHub answers for a version's commit. */
function versionArchive(id: string, version: string, commit: string, change: Change = {}): Buffer {
  const about = { formatVersion: 1, id, version, themeId: id, ...change.about };
  const folder = change.folder ?? archiveFolder(commit);
  return archive([
    { path: folder, type: 'Directory' },
    { path: `${folder}template.json`, content: JSON.stringify(about) },
    { path: `${folder}manifest.json`, content: '{}' },
    ...(change.theme ?? themeFiles(id, version)).map((entry) => ({
      ...entry,
      path: `${folder}theme/${entry.path}`,
    })),
  ]);
}

const at = (version: string, digit: string, withdrawn?: boolean) => ({
  version,
  commit: commitOf(digit),
  releasedAt: '2026-12-31T14:00:00Z',
  ...(withdrawn && { withdrawn }),
});
type Listed = ReturnType<typeof at>;
const listOf = (templates: Record<string, Listed[]>) => ({
  formatVersion: 1,
  templates: Object.entries(templates).map(([id, versions]) => ({ id, versions })),
});

const LIST_URL =
  'https://raw.githubusercontent.com/eldra-is/headless-kit/site-templates/templates.json';

/** GitHub, as far as the templates are read from it. */
function github(
  list: unknown,
  archives: Record<string, Buffer> = {},
  asked: string[] = []
): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    asked.push(url);
    expect(init.redirect).toBe('manual');
    const found =
      url === LIST_URL
        ? list && JSON.stringify(list)
        : archives[url.replace('https://codeload.github.com/eldra-is/headless-kit/tar.gz/', '')];
    return found === undefined
      ? new Response('no', { status: 404 })
      : new Response(typeof found === 'string' ? found : new Uint8Array(found as Buffer));
  }) as typeof fetch;
}

describe('parseList', () => {
  const parse = (value: unknown) => parseList(Buffer.from(JSON.stringify(value)));
  it('answers the versions of each template, newest first by number', () => {
    const list = parse(listOf({ shop: [at('1.9.0', 'a', true), at('1.10.0', 'b')] }));
    expect(list.templates).toEqual([
      { id: 'shop', versions: [at('1.10.0', 'b'), at('1.9.0', 'a', true)] },
    ]);
  });

  const many = (count: number) => Array.from({ length: count }, (_, n) => at(`1.0.${n}`, 'a'));
  it('takes 50 templates of 200 versions', () => {
    const full = Object.fromEntries(Array.from({ length: 50 }, (_, n) => [`s${n}`, many(1)]));
    expect(parse(listOf(full)).templates).toHaveLength(50);
    expect(() => parse(listOf({ ...full, more: many(1) }))).toThrow(/form/);
    expect(parse(listOf({ shop: many(200) })).templates[0]!.versions).toHaveLength(200);
    expect(() => parse(listOf({ shop: many(201) }))).toThrow(/form/);
  });

  it.each<[string, unknown]>([
    ['another form', { ...listOf({}), formatVersion: 2 }],
    ['an id that is a path', listOf({ '../shop': [at('1.0.0', 'a')] })],
    ['a version that is none', listOf({ shop: [at('latest', 'a')] })],
    ['a version twice', listOf({ shop: [at('1.0.0', 'a'), at('1.0.0', 'b')] })],
    ['a branch for a commit', listOf({ shop: [{ ...at('1.0.0', 'a'), commit: 'main' }] })],
    ['no templates', { formatVersion: 1 }],
  ])('refuses %s', (_name, value) => {
    expect(() => parse(value)).toThrow(/update the CLI/);
  });

  it('refuses more than 1 MB', () => {
    expect(() => parseList(Buffer.alloc(1024 * 1024 + 1, ' '))).toThrow(/1 MB/);
  });
});

describe('fetchList', () => {
  const answers = (response: () => Promise<Response>) => response as unknown as typeof fetch;
  it('answers null only when GitHub says there is no list', async () => {
    expect(await fetchList(github(undefined))).toBeNull();
    for (const response of [
      () => Promise.reject(new TypeError('fetch failed')),
      async () => new Response('', { status: 503 }),
      async () => new Response('', { status: 302, headers: { location: 'https://x.test' } }),
      async () => new Response(new Uint8Array(1024 * 1024 + 1)),
    ]) {
      await expect(fetchList(answers(response))).rejects.toThrow(/GitHub/);
    }
    await expect(fetchList(answers(async () => new Response('<html>')))).rejects.toThrow(
      /cannot be read/
    );
  });

  it('downloads no more of an archive than a template may have', async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
    });
    await expect(
      fetchTemplate(
        'shop',
        at('1.0.0', 'a'),
        answers(async () => new Response(endless))
      )
    ).rejects.toThrow(/larger than/);
    expect(sent).toBeLessThan(45);
  });
});

describe('init --template', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'eldra-template-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const target = () => join(dir, 'my-site');
  const readJson = (path: string) => JSON.parse(readFileSync(join(target(), path), 'utf8'));
  const list = listOf({
    shop: [at('2.0.0', 'c', true), at('1.1.0', 'b'), at('1.0.0', 'a')],
    cafe: [at('1.0.0', 'd')],
  });
  const archives = {
    [commitOf('a')]: versionArchive('shop', '1.0.0', commitOf('a')),
    [commitOf('b')]: versionArchive('shop', '1.1.0', commitOf('b')),
    [commitOf('c')]: versionArchive('shop', '2.0.0', commitOf('c')),
  };

  it('takes the newest version that is not withdrawn and keeps its theme id', async () => {
    const asked: string[] = [];
    const result = await initThemeFromTemplate(target(), 'shop', {
      request: github(list, archives, asked),
    });
    expect(result).toEqual({
      themeId: 'shop',
      locale: 'en-US',
      workspace: undefined,
      version: '1.1.0',
      withdrawn: false,
    });
    expect(readFileSync(join(target(), 'version.txt'), 'utf8')).toBe('shop 1.1.0');
    expect(existsSync(join(target(), 'template.json'))).toBe(false);
    expect(readJson('package.json')).toMatchObject({ name: 'shop', eldra: { themeId: 'shop' } });
    expect(readJson('.eldra/manifest.json').theme.id).toBe('shop');
    expect(readFileSync(join(target(), '.gitignore'), 'utf8')).toContain('node_modules');
    expect(asked).toEqual([
      LIST_URL,
      `https://codeload.github.com/eldra-is/headless-kit/tar.gz/${commitOf('b')}`,
    ]);
  });

  it('takes the version it is asked for, a withdrawn one too, and says so', async () => {
    const request = github(list, archives);
    expect(await initThemeFromTemplate(target(), 'shop@2.0.0', { request })).toMatchObject({
      version: '2.0.0',
      withdrawn: true,
    });
  });

  it('takes another id and language when they are given', async () => {
    const options = { request: github(list, archives), themeId: 'mine', locale: 'is-IS' };
    await initThemeFromTemplate(target(), 'shop@1.0.0', options);
    expect(readJson('package.json')).toMatchObject({
      name: 'mine',
      eldra: { themeId: 'mine', defaultLocale: 'is-IS' },
    });
    expect(readJson('.eldra/manifest.json').theme.id).toBe('mine');
  });

  it('leaves out its own workspace file inside another workspace', async () => {
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), '');
    const { workspace } = await initThemeFromTemplate(target(), 'shop', {
      request: github(list, archives),
    });
    expect(workspace).toBe(dir);
    expect(existsSync(join(target(), 'pnpm-workspace.yaml'))).toBe(false);
  });

  const one = (change: Change): Buffer => versionArchive('shop', '1.0.0', commitOf('a'), change);
  it.each<[string, Buffer, RegExp]>([
    ["another commit's archive", one({ folder: archiveFolder(commitOf('b')) }), /another one's/],
    ['another version', one({ about: { version: '1.0.1' } }), /names shop@1\.0\.1/],
    ['a form it does not know', one({ about: { formatVersion: 2 } }), /update the CLI/],
    ['another theme id inside', one({ about: { themeId: 'x' } }), /theme's id/],
    ['no theme', one({ theme: [] }), /has no theme\/package\.json/],
    [
      'a link in the theme',
      one({ theme: [{ path: 'a', type: 'SymbolicLink', linkpath: '/etc' }] }),
      /not safe/,
    ],
    [
      'a description larger than a template may have',
      one({ about: { notes: 'x'.repeat(256 * 1024) } }),
      /template\.json is larger than/,
    ],
    ['what is no archive', Buffer.from('hello'), /not a gzip file/],
  ])('refuses %s and writes nothing', async (_name, file, message) => {
    const request = github(list, { [commitOf('a')]: file });
    await expect(initThemeFromTemplate(target(), 'shop@1.0.0', { request })).rejects.toThrow(
      message
    );
    expect(existsSync(target())).toBe(false);
  });

  it.each<[string, string, unknown, RegExp]>([
    ['any template before one is published', 'shop', undefined, /not published any site template/],
    ['a template that is not there', 'bakery', list, /no template "bakery"; there is cafe, shop/],
    ['any template when the list is empty', 'shop', listOf({}), /"shop"; none is published/],
    [
      'a version that is not there',
      'shop@4.0.0',
      list,
      /no version 4\.0\.0; the newest is 2\.0\.0/,
    ],
    [
      'only withdrawn versions',
      'shop',
      listOf({ shop: [at('1.0.0', 'a', true)] }),
      /no version to start from/,
    ],
    ['a commit that is gone', 'cafe', list, /cafe@1\.0\.0 is not on GitHub/],
    ['a range', 'shop@^1.0.0', list, /is not a template/],
    ['a path', '../shop', list, /is not a template/],
  ])('says so of %s and writes nothing', async (_name, template, listed, message) => {
    await expect(
      initThemeFromTemplate(target(), template, { request: github(listed, archives) })
    ).rejects.toThrow(message);
    expect(existsSync(target())).toBe(false);
  });

  it('refuses a directory with something in it before it asks npm', async () => {
    writeFileSync(join(dir, 'file'), '');
    const asked: string[] = [];
    await expect(
      initThemeFromTemplate(dir, 'shop', { request: github(list, archives, asked) })
    ).rejects.toThrow(/not empty/);
    expect(asked).toEqual([]);
    expect(statSync(join(dir, 'file')).size).toBe(0);
  });
});
