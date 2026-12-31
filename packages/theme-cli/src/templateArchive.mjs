import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { Parser } from 'tar';
import {
  archiveFolder,
  archiveUrl,
  isCommit,
  LIMITS,
  LIST_URL,
  openTemplate,
  parseList,
} from './siteTemplates.mjs';

// Reads the published site templates from GitHub with nothing but `fetch`, for
// `eldra-theme init --template`. The two addresses and the sizes are pinned, no redirect is followed,
// and nothing is written before the whole archive has been checked.

/** The list of published templates, or `null` when there is none yet. */
export async function fetchList(request = fetch) {
  const raw = await get(LIST_URL, LIMITS.listBytes, 30_000, request);
  return raw === null ? null : parseList(raw);
}

/** One published version, from the archive of its commit. */
export async function fetchTemplate(id, { version, commit }, request = fetch) {
  if (!isCommit(commit)) throw new Error(`${id}@${version} names no commit`);
  const raw = await get(archiveUrl(commit), LIMITS.archiveBytes, 120_000, request);
  if (raw === null) throw new Error(`${id}@${version} is not on GitHub`);
  const folder = archiveFolder(commit);
  const files = new Map(
    [...readArchive(raw, LIMITS.unpacked)].map(([path, file]) => {
      if (!path.startsWith(folder))
        throw new Error(`${id}@${version}: the archive is another one's`);
      return [path.slice(folder.length), file];
    })
  );
  return openTemplate(files, id, version);
}

/** One address of GitHub whole, at most `limit` bytes; `null` when it is not there. */
async function get(url, limit, timeout, request) {
  let response;
  const chunks = [];
  try {
    response = await request(url, {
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
    throw new Error(`GitHub could not be read (${error.cause?.message ?? error.message})`, {
      cause: error,
    });
  }
  if (response.status !== 200) throw new Error(`GitHub answered ${response.status} for ${url}`);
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
