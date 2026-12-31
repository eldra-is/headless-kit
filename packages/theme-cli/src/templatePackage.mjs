import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { Parser } from 'tar';

// Reads Eldra's site templates (`@eldrajs/template-<id>`) from npm, with the rules Core reads them by
// (web-studio-core `pkg/templatepkg`: registry.go, archive.go, template.go; change them together).
// The host, the package names, the sizes and the digest are pinned, no redirect is followed and no
// address in npm's answer is fetched. Plain ESM because `eldra-theme init --template` and the kit's
// own release scripts share it.

const REGISTRY = 'https://registry.npmjs.org';
const NAME = /^@eldrajs\/template-[a-z0-9-]{1,40}$/;
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
// The last of the 86 characters carries two bits, so there is one way to write a digest.
const INTEGRITY = /^sha512-[A-Za-z0-9+/]{85}[AQgw]==$/;
const MB = 1024 * 1024;
const MAX_VERSION_LIST_BYTES = 5 * MB;
const MAX_PACKAGE_BYTES = 20 * MB;
const PACKAGE_LIMITS = { files: 2_000, bytes: 64 * MB };
const THEME_LIMITS = { files: 10_000, bytes: 200 * MB };

/** Numeric order of two `x.y.z` versions. */
export function compareVersions(a, b) {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number));
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/**
 * The published versions of a template, newest first, or `null` when npm has no such package.
 * Anything else than an answer from npm is an error, never "no versions".
 */
export async function templateReleases(name, request = fetch) {
  if (!NAME.test(name)) throw new Error(`${name} is not a template package`);
  const raw = await get(`/${encodeURIComponent(name)}`, MAX_VERSION_LIST_BYTES, 30_000, request);
  if (raw === null) return null;
  let list;
  try {
    list = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new Error(`${name}: npm's list of versions cannot be read`);
  }
  if (list?.name !== name || typeof list.versions !== 'object' || list.versions === null) {
    throw new Error(`${name}: npm answered something else than its versions`);
  }
  return (
    Object.entries(list.versions)
      // 0.0.0 is the placeholder a new package name is claimed with.
      .filter(([version]) => VERSION.test(version) && version !== '0.0.0')
      .map(([version, listed]) => ({
        version,
        integrity: sha512Of(listed?.dist?.integrity),
        deprecated: Boolean(listed?.deprecated),
      }))
      .sort((a, b) => compareVersions(b.version, a.version))
  );
}

function sha512Of(integrity) {
  const digests = String(integrity ?? '')
    .split(/\s+/)
    .filter((digest) => digest.startsWith('sha512-'));
  return digests.length === 1 && INTEGRITY.test(digests[0]) ? digests[0] : '';
}

/** A version's package file, only when it is the one its digest names. */
export async function downloadTemplate(name, { version, integrity }, request = fetch) {
  if (!NAME.test(name) || !VERSION.test(version)) {
    throw new Error(`${name}@${version} is not a template version`);
  }
  if (!INTEGRITY.test(integrity)) throw new Error(`${name}@${version} has no sha512 digest on npm`);
  const file = `${name.split('/')[1]}-${version}.tgz`;
  const raw = await get(`/${name}/-/${file}`, MAX_PACKAGE_BYTES, 120_000, request);
  if (raw === null) throw new Error(`${name}@${version} is not on npm`);
  if (`sha512-${createHash('sha512').update(raw).digest('base64')}` !== integrity) {
    throw new Error(`${name}@${version}: the file is not the one npm's digest names`);
  }
  return raw;
}

/** One address of the registry whole, at most `limit` bytes; `null` when it is not there. */
async function get(path, limit, timeout, request) {
  let response;
  const chunks = [];
  try {
    response = await request(`${REGISTRY}${path}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
    });
    if (response.status === 404) return null;
    if (response.status === 200) {
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > limit) throw new Error(`the answer is larger than ${limit} bytes`);
        chunks.push(chunk);
      }
    }
  } catch (error) {
    throw new Error(`npm could not be read (${error.cause?.message ?? error.message})`, {
      cause: error,
    });
  }
  if (response.status !== 200) throw new Error(`npm answered ${response.status} for ${path}`);
  return Buffer.concat(chunks);
}

/**
 * The files of a `.tar.gz` by path, or an error when any entry of it could be unsafe to unpack: a
 * link or anything else that is no file or directory, a path outside the archive, a file twice, or
 * more than its limits. Nothing is written.
 */
export function readArchive(raw, limits) {
  const unsafe = (reason) => new Error(`the archive is not safe to unpack: ${reason}`);
  let unzipped;
  try {
    unzipped = gunzipSync(raw, { maxOutputLength: limits.bytes });
  } catch (error) {
    throw unsafe(
      error.code === 'ERR_BUFFER_TOO_LARGE'
        ? `it unpacks to more than ${limits.bytes} bytes`
        : 'it is not a gzip file'
    );
  }
  const parser = new Parser({ strict: true });
  parser.push(unzipped);
  parser.end();
  const files = new Map();
  let file;
  for (;;) {
    let event;
    try {
      event = parser.next();
    } catch (error) {
      throw unsafe(`it cannot be read (${error.message})`);
    }
    if (event === undefined || event.type === 'end') break;
    if (event.type === 'body') file?.chunks.push(event.data);
    if (event.type !== 'entry') continue;
    const { entry } = event;
    const path = entry.ignore ? null : entryPath(entry);
    if (path === null) throw unsafe(`"${entry.path}" is no file or directory inside it`);
    file = undefined;
    if (path === '') continue;
    if (files.has(path)) throw unsafe(`"${path}" is in it twice`);
    if (files.size === limits.files) throw unsafe(`it has more than ${limits.files} files`);
    file = { chunks: [], executable: ((entry.mode ?? 0) & 0o100) !== 0 };
    files.set(path, file);
  }
  return new Map(
    [...files].map(([path, { chunks, executable }]) => [
      path,
      { content: Buffer.concat(chunks), executable },
    ])
  );
}

/** An entry's path inside the archive, `''` for a directory, `null` for what may not be in one. */
function entryPath({ path, type }) {
  const isDirectory = type === 'Directory';
  if (!isDirectory && type !== 'File' && type !== 'OldFile') return null;
  let name = path.replace(/^\.\//, '');
  if (isDirectory) name = name.replace(/\/$/, '');
  if (isDirectory && (name === '' || name === '.')) return '';
  const inside =
    name !== '' &&
    name !== '.' &&
    !name.startsWith('/') &&
    !name.includes('\\') &&
    !/\p{Cc}/u.test(name) &&
    posix.normalize(name) === name &&
    name.split('/')[0] !== '..';
  if (!inside) return null;
  return isDirectory ? '' : name;
}

/** A template's package file, read and checked: its description, its manifest and the theme's files. */
export function openTemplate(raw, name, version) {
  const files = readArchive(raw, PACKAGE_LIMITS);
  const file = (path) => {
    const found = files.get(`package/${path}`);
    if (found === undefined) throw new Error(`${name}@${version} has no ${path}`);
    return found.content;
  };
  const about = parse(file('package.json'), `${name}@${version}: package.json`);
  if (about.name !== name || about.version !== version) {
    throw new Error(`${name}@${version}: its package.json names ${about.name}@${about.version}`);
  }
  const template = about.eldra?.template;
  if (template?.formatVersion !== 1) {
    throw new Error(`${name}@${version} is in a form this version does not read; update the CLI`);
  }
  const theme = readArchive(file('theme.tar.gz'), THEME_LIMITS);
  const project = theme.get('package.json');
  if (project === undefined) throw new Error(`${name}@${version}: the theme has no package.json`);
  const { themeId } = parse(project.content, 'the theme: package.json').eldra ?? {};
  if (typeof themeId !== 'string' || themeId !== template.themeId) {
    throw new Error(`${name}@${version}: the theme's id is not "${template.themeId}"`);
  }
  return { template, manifest: parse(file('manifest.json'), 'manifest.json'), theme };
}

function parse(content, what) {
  try {
    return JSON.parse(content.toString('utf8'));
  } catch {
    throw new Error(`${what} cannot be read`);
  }
}

/** Writes files of `readArchive` into `dir`, and never over one that is there. */
export function writeFiles(files, dir) {
  mkdirSync(dir, { recursive: true });
  for (const [path, { content, executable }] of files) {
    const target = join(dir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, { flag: 'wx' });
    if (executable) chmodSync(target, 0o755);
  }
}
