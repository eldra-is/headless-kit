import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Header } from 'tar';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initThemeFromTemplate } from '../commands/init';
import { readArchive, templateReleases } from '../templatePackage.mjs';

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

const NAME = '@eldrajs/template-shop';
const sha512 = (raw: Buffer): string =>
  `sha512-${createHash('sha512').update(raw).digest('base64')}`;

interface PackageChange {
  name?: string;
  themeId?: string;
  formatVersion?: number;
  theme?: Entry[];
}

function packageFile(version: string, change: PackageChange = {}): Buffer {
  const theme = archive(
    change.theme ?? [
      {
        path: 'package.json',
        content: JSON.stringify({
          name: 'shop',
          eldra: { themeId: 'shop', defaultLocale: 'en-US' },
        }),
      },
      {
        path: '.eldra/manifest.json',
        content: JSON.stringify({
          theme: { id: 'shop', name: 'shop' },
          messages: { defaultLocale: 'en-US' },
        }),
      },
      { path: 'i18n/en-US.json', content: '{}' },
      { path: 'i18n/is-IS.json', content: '{}' },
      { path: 'pnpm-workspace.yaml', content: 'overrides:\n' },
      { path: 'version.txt', content: version },
    ]
  );
  // Written in binary: an entry's content is text above.
  const files: Array<[string, Buffer]> = [
    [
      'package/package.json',
      Buffer.from(
        JSON.stringify({
          name: change.name ?? NAME,
          version,
          eldra: {
            template: {
              formatVersion: change.formatVersion ?? 1,
              id: 'shop',
              themeId: change.themeId ?? 'shop',
            },
          },
        })
      ),
    ],
    ['package/manifest.json', Buffer.from('{}')],
    ['package/theme.tar.gz', theme],
  ];
  const blocks = files.flatMap(([path, body]) => {
    const header = Buffer.alloc(512);
    new Header({ path, type: 'File', mode: 0o644, size: body.length }).encode(header);
    return [header, body, Buffer.alloc((512 - (body.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

interface Published {
  file: Buffer;
  integrity?: string;
  deprecated?: string;
}

/** npm, as far as a template is read from it. */
function npm(versions: Record<string, Published>, asked: string[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    asked.push(url);
    expect(init.redirect).toBe('manual');
    if (url === 'https://registry.npmjs.org/%40eldrajs%2Ftemplate-shop') {
      return Response.json({
        name: NAME,
        versions: Object.fromEntries(
          Object.entries(versions).map(([version, { file, integrity, deprecated }]) => [
            version,
            {
              deprecated,
              dist: {
                integrity: integrity ?? sha512(file),
                tarball: 'https://elsewhere.example.test/evil.tgz',
              },
            },
          ])
        ),
      });
    }
    const version =
      /^https:\/\/registry\.npmjs\.org\/@eldrajs\/template-shop\/-\/template-shop-(.+)\.tgz$/.exec(
        url
      )?.[1];
    const found = version === undefined ? undefined : versions[version];
    return found === undefined
      ? new Response('no', { status: 404 })
      : new Response(new Uint8Array(found.file));
  }) as typeof fetch;
}

describe('templateReleases', () => {
  it('lists plain versions, newest first by number', async () => {
    const file = Buffer.from('x');
    const request = npm({
      '0.0.0': { file },
      '1.9.0': { file, deprecated: 'broken' },
      '1.10.0': { file, integrity: 'sha1-abc' },
      '2.0.0-beta.1': { file },
    });
    expect(await templateReleases(NAME, request)).toEqual([
      { version: '1.10.0', integrity: '', deprecated: false },
      { version: '1.9.0', integrity: sha512(file), deprecated: true },
    ]);
  });

  it('answers null only when npm says there is no such package', async () => {
    const answers = (response: () => Promise<Response>) => response as unknown as typeof fetch;
    expect(
      await templateReleases(
        NAME,
        answers(async () => new Response('', { status: 404 }))
      )
    ).toBeNull();
    for (const response of [
      () => Promise.reject(new TypeError('fetch failed')),
      async () => new Response('', { status: 503 }),
      async () => new Response('', { status: 302, headers: { location: 'https://x.test' } }),
      async () => new Response('<html>'),
      async () => Response.json({ name: '@eldrajs/other', versions: {} }),
      async () => Response.json({ name: NAME }),
    ]) {
      await expect(templateReleases(NAME, answers(response))).rejects.toThrow(/npm/);
    }
  });

  it('asks for template packages only', async () => {
    await expect(templateReleases('left-pad', npm({}))).rejects.toThrow(/not a template package/);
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
  const versions = {
    '1.0.0': { file: packageFile('1.0.0') },
    '1.1.0': { file: packageFile('1.1.0') },
    '2.0.0': { file: packageFile('2.0.0'), deprecated: 'withdrawn' },
  };

  it('takes the newest version that is not withdrawn and keeps its theme id', async () => {
    const asked: string[] = [];
    const result = await initThemeFromTemplate(target(), 'shop', {
      request: npm(versions, asked),
    });
    expect(result).toEqual({
      themeId: 'shop',
      locale: 'en-US',
      workspace: undefined,
      version: '1.1.0',
      deprecated: false,
    });
    expect(readFileSync(join(target(), 'version.txt'), 'utf8')).toBe('1.1.0');
    expect(readJson('package.json')).toMatchObject({ name: 'shop', eldra: { themeId: 'shop' } });
    expect(readJson('.eldra/manifest.json').theme.id).toBe('shop');
    expect(readFileSync(join(target(), '.gitignore'), 'utf8')).toContain('node_modules');
    // Never the address in npm's answer.
    expect(asked).toEqual([
      'https://registry.npmjs.org/%40eldrajs%2Ftemplate-shop',
      'https://registry.npmjs.org/@eldrajs/template-shop/-/template-shop-1.1.0.tgz',
    ]);
  });

  it('takes the version it is asked for, a withdrawn one too, and says so', async () => {
    const request = npm(versions);
    expect(await initThemeFromTemplate(target(), 'shop@2.0.0', { request })).toMatchObject({
      version: '2.0.0',
      deprecated: true,
    });
  });

  it('takes another id and language when they are given', async () => {
    const options = { request: npm(versions), themeId: 'mine', locale: 'is-IS' };
    await initThemeFromTemplate(target(), 'shop@1.0.0', options);
    expect(readJson('package.json')).toMatchObject({
      name: 'mine',
      eldra: { themeId: 'mine', defaultLocale: 'is-IS' },
    });
    expect(readJson('.eldra/manifest.json').theme.id).toBe('mine');
  });

  it('leaves out its own workspace file inside another workspace', async () => {
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), '');
    const { workspace } = await initThemeFromTemplate(target(), 'shop', { request: npm(versions) });
    expect(workspace).toBe(dir);
    expect(existsSync(join(target(), 'pnpm-workspace.yaml'))).toBe(false);
  });

  it.each<[string, string, Record<string, Published>, RegExp]>([
    [
      'another file than the digest names',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0'), integrity: sha512(Buffer.from('x')) } },
      /digest/,
    ],
    [
      'a version without a sha512',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0'), integrity: 'sha1-x' } },
      /no sha512/,
    ],
    [
      'a version that is not there',
      'shop@3.0.0',
      versions,
      /no version 3\.0\.0; the newest is 2\.0\.0/,
    ],
    [
      'only withdrawn versions',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0'), deprecated: 'x' } },
      /no version to start from/,
    ],
    ['a range', 'shop@^1.0.0', versions, /is not a template/],
    ['a path', '../shop', versions, /is not a template/],
    [
      'another package in the file',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0', { name: 'x' }) } },
      /names x@1\.0\.0/,
    ],
    [
      'a form it does not know',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0', { formatVersion: 2 }) } },
      /update the CLI/,
    ],
    [
      'another theme id inside',
      'shop',
      { '1.0.0': { file: packageFile('1.0.0', { themeId: 'x' }) } },
      /theme's id/,
    ],
    [
      'a link in the theme',
      'shop',
      {
        '1.0.0': {
          file: packageFile('1.0.0', {
            theme: [{ path: 'a', type: 'SymbolicLink', linkpath: '/etc' }],
          }),
        },
      },
      /not safe/,
    ],
  ])('refuses %s and writes nothing', async (_name, template, published, message) => {
    await expect(
      initThemeFromTemplate(target(), template, { request: npm(published) })
    ).rejects.toThrow(message);
    expect(existsSync(target())).toBe(false);
  });

  it('refuses a directory with something in it before it asks npm', async () => {
    writeFileSync(join(dir, 'file'), '');
    const asked: string[] = [];
    await expect(
      initThemeFromTemplate(dir, 'shop', { request: npm(versions, asked) })
    ).rejects.toThrow(/not empty/);
    expect(asked).toEqual([]);
    expect(statSync(join(dir, 'file')).size).toBe(0);
  });
});
